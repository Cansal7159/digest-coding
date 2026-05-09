from __future__ import annotations

import ast
import json
import os
import re
from collections import Counter, deque
from pathlib import Path
from typing import Any


EXCLUDED_DIRS = {
    ".git",
    ".venv",
    "__pycache__",
    "build",
    "dist",
    "exports",
    "node_modules",
}

CODE_EXTENSIONS = {
    ".c",
    ".cpp",
    ".go",
    ".h",
    ".java",
    ".js",
    ".jsx",
    ".py",
    ".rs",
    ".ts",
    ".tsx",
    ".vue",
}

LANGUAGE_BY_EXTENSION = {
    ".py": "python",
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
}

ENTRY_NAME_PRIORITY = ("main.py", "index.js", "app.py", "index.ts")

IMPORT_FROM_RE = re.compile(
    r"""import\s+(?:type\s+)?[\w*\s{},$]+\s+from\s+['"]([^'"]+)['"]""",
    re.MULTILINE,
)
SIDE_EFFECT_IMPORT_RE = re.compile(
    r"""^\s*import\s+['"]([^'"]+)['"]""",
    re.MULTILINE,
)
REQUIRE_RE = re.compile(r"""require\(\s*['"]([^'"]+)['"]\s*\)""")
DYNAMIC_IMPORT_RE = re.compile(r"""import\(\s*['"]([^'"]+)['"]\s*\)""")


def _normalize_rel_path(path: Path, root: Path) -> str:
    return path.relative_to(root).as_posix()


def _detect_language(path: Path) -> str:
    return LANGUAGE_BY_EXTENSION.get(path.suffix.lower(), "other")


def _initial_node_type(rel_path: str) -> str:
    parts = rel_path.split("/")
    filename = parts[-1].lower()
    stem = Path(filename).stem.lower()

    if (
        "test" in parts
        or filename.startswith("test_")
        or stem.endswith("_test")
        or filename.endswith(".test.js")
        or filename.endswith(".test.ts")
        or filename.endswith(".spec.js")
        or filename.endswith(".spec.ts")
    ):
        return "test"

    if any(token in stem for token in ("config", "settings")) or filename in {
        "vite.config.ts",
        "vite.config.js",
    }:
        return "config"

    if any(segment in {"util", "utils", "helper", "helpers", "common", "lib"} for segment in parts):
        return "util"

    return "module"


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="ignore")


def _iter_code_files(project_root: Path) -> list[Path]:
    code_files: list[Path] = []

    for root, dirs, files in os.walk(project_root):
        dirs[:] = [directory for directory in dirs if directory not in EXCLUDED_DIRS]
        root_path = Path(root)

        for filename in files:
            file_path = root_path / filename
            if file_path.suffix.lower() in CODE_EXTENSIONS:
                code_files.append(file_path)

    return sorted(code_files)


def _build_python_module_map(file_ids: list[str]) -> dict[str, str]:
    module_map: dict[str, str] = {}

    for file_id in file_ids:
        path = Path(file_id)
        if path.suffix != ".py":
            continue

        parts = list(path.parts)
        if path.name == "__init__.py":
            module_name = ".".join(parts[:-1])
        else:
            module_name = ".".join(parts).removesuffix(".py")

        if module_name:
            module_map[module_name] = file_id

    return module_map


def _python_package_parts(file_id: str) -> list[str]:
    path = Path(file_id)
    if path.name == "__init__.py":
        return list(path.parts[:-1])
    return list(path.with_suffix("").parts[:-1])


def _resolve_python_module(module_name: str, module_map: dict[str, str]) -> str | None:
    if module_name in module_map:
        return module_map[module_name]

    candidate = f"{module_name}.__init__"
    return module_map.get(candidate)


def _parse_python_imports(file_id: str, code: str, module_map: dict[str, str]) -> set[str]:
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return set()

    targets: set[str] = set()
    current_package = _python_package_parts(file_id)

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                target = _resolve_python_module(alias.name, module_map)
                if target:
                    targets.add(target)

        if isinstance(node, ast.ImportFrom):
            if node.level > 0:
                trim_count = max(node.level - 1, 0)
                if trim_count >= len(current_package):
                    base_parts = []
                else:
                    base_parts = current_package[: len(current_package) - trim_count]
            else:
                base_parts = []

            if node.module:
                base_parts = [*base_parts, *node.module.split(".")]

            base_module = ".".join(part for part in base_parts if part)
            if base_module:
                base_target = _resolve_python_module(base_module, module_map)
                if base_target and any(alias.name == "*" for alias in node.names):
                    targets.add(base_target)

            for alias in node.names:
                if alias.name == "*":
                    continue

                if base_module:
                    child_module = f"{base_module}.{alias.name}"
                    child_target = _resolve_python_module(child_module, module_map)
                    if child_target:
                        targets.add(child_target)
                        continue

                    base_target = _resolve_python_module(base_module, module_map)
                    if base_target:
                        targets.add(base_target)
                else:
                    direct_target = _resolve_python_module(alias.name, module_map)
                    if direct_target:
                        targets.add(direct_target)

    targets.discard(file_id)
    return targets


def _resolve_relative_script_import(
    source_file: str,
    specifier: str,
    file_lookup: dict[str, Path],
) -> str | None:
    if not specifier.startswith("."):
        return None

    source_path = Path(source_file)
    source_dir = source_path.parent
    normalized_base = Path(os.path.normpath((source_dir / specifier).as_posix()))
    base_path = normalized_base.as_posix()
    candidate_path = normalized_base
    candidates: list[Path] = []

    if candidate_path.suffix:
        candidates.append(candidate_path)
    else:
        for extension in CODE_EXTENSIONS:
            candidates.append(Path(f"{base_path}{extension}"))
        for extension in CODE_EXTENSIONS:
            candidates.append(candidate_path / f"index{extension}")

    for candidate in candidates:
        candidate_id = candidate.as_posix()
        if candidate_id in file_lookup:
            return candidate_id

    return None


def _parse_script_imports(
    file_id: str,
    code: str,
    file_lookup: dict[str, Path],
) -> set[str]:
    targets: set[str] = set()
    specifiers = set()
    specifiers.update(IMPORT_FROM_RE.findall(code))
    specifiers.update(SIDE_EFFECT_IMPORT_RE.findall(code))
    specifiers.update(REQUIRE_RE.findall(code))
    specifiers.update(DYNAMIC_IMPORT_RE.findall(code))

    for specifier in specifiers:
        target = _resolve_relative_script_import(file_id, specifier, file_lookup)
        if target and target != file_id:
            targets.add(target)

    return targets


def _load_package_main_targets(project_root: Path, file_lookup: dict[str, Path]) -> list[str]:
    package_json_paths: list[Path] = []
    for root, dirs, files in os.walk(project_root):
        dirs[:] = [directory for directory in dirs if directory not in EXCLUDED_DIRS]
        if "package.json" in files:
            package_json_paths.append(Path(root) / "package.json")
    package_json_paths.sort()
    targets: list[str] = []

    for package_json_path in package_json_paths:
        try:
            data = json.loads(_read_text(package_json_path))
        except json.JSONDecodeError:
            continue

        main_field = data.get("main")
        if not isinstance(main_field, str) or not main_field.strip():
            continue

        package_dir = package_json_path.parent
        raw_target = (package_dir / main_field).resolve()
        try:
            rel_target = raw_target.relative_to(project_root).as_posix()
        except ValueError:
            continue

        candidates = [rel_target]
        if Path(rel_target).suffix == "":
            for extension in CODE_EXTENSIONS:
                candidates.append(f"{rel_target}{extension}")
            for extension in CODE_EXTENSIONS:
                candidates.append(f"{rel_target}/index{extension}")

        for candidate in candidates:
            if candidate in file_lookup:
                targets.append(candidate)
                break

    return targets


def _choose_entry_point(
    file_ids: list[str],
    file_lookup: dict[str, Path],
    indegree: Counter[str],
    project_root: Path,
) -> str | None:
    if not file_ids:
        return None

    sorted_ids = sorted(file_ids, key=lambda item: (item.count("/"), item))

    for preferred_name in ENTRY_NAME_PRIORITY:
        for file_id in sorted_ids:
            if Path(file_id).name == preferred_name:
                return file_id

    for candidate in _load_package_main_targets(project_root, file_lookup):
        return candidate

    return min(sorted_ids, key=lambda item: (indegree[item], item.count("/"), item))


def _build_tour_order(entry_point: str | None, adjacency: dict[str, set[str]], file_ids: list[str]) -> list[str]:
    if not entry_point:
        return []

    visited: set[str] = set()
    tour_order: list[str] = []

    def bfs(start: str) -> None:
        queue = deque([start])
        while queue:
            current = queue.popleft()
            if current in visited:
                continue

            visited.add(current)
            tour_order.append(current)

            for neighbor in sorted(adjacency.get(current, set())):
                if neighbor not in visited:
                    queue.append(neighbor)

    bfs(entry_point)

    for file_id in sorted(file_ids, key=lambda item: (item.count("/"), item)):
        if file_id not in visited:
            bfs(file_id)

    return tour_order


def parse_project(project_path: str) -> dict[str, Any]:
    project_root = Path(project_path).expanduser().resolve()
    if not project_root.exists():
        raise FileNotFoundError(f"Project path does not exist: {project_root}")
    if not project_root.is_dir():
        raise NotADirectoryError(f"Project path is not a directory: {project_root}")

    code_files = _iter_code_files(project_root)
    file_lookup = {_normalize_rel_path(path, project_root): path for path in code_files}
    file_ids = sorted(file_lookup)
    python_module_map = _build_python_module_map(file_ids)

    nodes: list[dict[str, Any]] = []
    adjacency: dict[str, set[str]] = {file_id: set() for file_id in file_ids}
    indegree: Counter[str] = Counter()
    code_by_file_id: dict[str, str] = {}

    for file_id in file_ids:
        path = file_lookup[file_id]
        code_content = _read_text(path)
        code_by_file_id[file_id] = code_content
        nodes.append(
            {
                "id": file_id,
                "label": path.name,
                "type": _initial_node_type(file_id),
                "path": file_id,
                "code_content": code_content,
                "language": _detect_language(path),
            }
        )

    edges: list[dict[str, str]] = []
    seen_edges: set[tuple[str, str]] = set()

    for file_id in file_ids:
        path = file_lookup[file_id]
        language = _detect_language(path)
        code_content = code_by_file_id[file_id]

        if language == "python":
            targets = _parse_python_imports(file_id, code_content, python_module_map)
        elif language in {"javascript", "typescript"}:
            targets = _parse_script_imports(file_id, code_content, file_lookup)
        else:
            targets = set()

        for target in sorted(targets):
            edge_key = (file_id, target)
            if edge_key in seen_edges:
                continue

            seen_edges.add(edge_key)
            adjacency[file_id].add(target)
            indegree[target] += 1
            edges.append({"source": file_id, "target": target, "label": "imports"})

    entry_point = _choose_entry_point(file_ids, file_lookup, indegree, project_root)
    if entry_point:
        for node in nodes:
            if node["id"] == entry_point:
                node["type"] = "entry"
                break

    tour_order = _build_tour_order(entry_point, adjacency, file_ids)

    return {
        "nodes": nodes,
        "edges": edges,
        "entry_point": entry_point,
        "tour_order": tour_order,
    }


if __name__ == "__main__":
    current_project_root = Path(__file__).resolve().parents[2]
    result = parse_project(str(current_project_root))

    summary = {
        "project_root": str(current_project_root),
        "node_count": len(result["nodes"]),
        "edge_count": len(result["edges"]),
        "entry_point": result["entry_point"],
        "tour_order_preview": result["tour_order"][:10],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
