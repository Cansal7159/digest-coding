from __future__ import annotations

import asyncio
import copy
import os
import sys
from pathlib import Path
from typing import Any

from dotenv import find_dotenv, load_dotenv
import httpx
from openai import AsyncOpenAI

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.ai.prompts import MODULE_EXPLAIN_PROMPT, PROJECT_SUMMARY_PROMPT


MAX_CONCURRENCY = 5
MAX_FILE_CONTENT_CHARS = 12000
MAX_PROJECT_STRUCTURE_LINES = 80
MAX_SUMMARY_ITEMS = 40


def _load_openai_settings() -> tuple[str, str | None, str]:
    env_path = find_dotenv(usecwd=True)
    if env_path:
        load_dotenv(env_path, override=False)

    repo_env_path = PROJECT_ROOT / ".env"
    if repo_env_path.exists():
        load_dotenv(repo_env_path, override=False)

    api_key = os.getenv("OPENAI_API_KEY")
    base_url = os.getenv("OPENAI_BASE_URL")
    model = os.getenv("OPENAI_MODEL")

    if not api_key:
        raise RuntimeError("Missing OPENAI_API_KEY in environment or .env")
    if not model:
        raise RuntimeError("Missing OPENAI_MODEL in environment or .env")

    return api_key, base_url, model


def _truncate_text(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    omitted = len(text) - limit
    return f"{text[:limit]}\n\n...（已截断 {omitted} 个字符）"


def _build_dependency_maps(parsed_data: dict[str, Any]) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
    imports_map: dict[str, list[str]] = {}
    imported_by_map: dict[str, list[str]] = {}

    for node in parsed_data.get("nodes", []):
        file_id = node["id"]
        imports_map[file_id] = []
        imported_by_map[file_id] = []

    for edge in parsed_data.get("edges", []):
        source = edge["source"]
        target = edge["target"]
        imports_map.setdefault(source, []).append(target)
        imported_by_map.setdefault(target, []).append(source)

    for mapping in (imports_map, imported_by_map):
        for file_id, related_files in mapping.items():
            mapping[file_id] = sorted(set(related_files))

    return imports_map, imported_by_map


def _build_project_structure(parsed_data: dict[str, Any]) -> str:
    nodes = parsed_data.get("nodes", [])
    edges = parsed_data.get("edges", [])
    entry_point = parsed_data.get("entry_point") or "unknown"
    tour_order = parsed_data.get("tour_order", [])

    lines = [
        f"入口文件: {entry_point}",
        f"文件数量: {len(nodes)}",
        f"依赖边数量: {len(edges)}",
        "文件列表:",
    ]

    for node in nodes[:MAX_PROJECT_STRUCTURE_LINES]:
        lines.append(
            f"- {node['id']} | type={node['type']} | language={node['language']}"
        )

    if len(nodes) > MAX_PROJECT_STRUCTURE_LINES:
        lines.append(f"- ... 其余 {len(nodes) - MAX_PROJECT_STRUCTURE_LINES} 个文件省略")

    if tour_order:
        preview = " -> ".join(tour_order[:10])
        if len(tour_order) > 10:
            preview = f"{preview} -> ..."
        lines.append(f"讲解顺序预览: {preview}")

    return "\n".join(lines)


def _format_related_files(file_ids: list[str]) -> str:
    return "、".join(file_ids) if file_ids else "无"


def _extract_message_text(response: Any) -> str:
    choices = getattr(response, "choices", None) or []
    if not choices:
        return ""

    message = getattr(choices[0], "message", None)
    if message is None:
        return ""

    content = getattr(message, "content", "")
    if isinstance(content, str):
        return content.strip()

    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            text = getattr(item, "text", None)
            if text:
                parts.append(text)
        return "\n".join(parts).strip()

    return str(content).strip()


async def _generate_text(
    client: AsyncOpenAI,
    model: str,
    prompt: str,
) -> str:
    response = await client.chat.completions.create(
        model=model,
        messages=[
            {
                "role": "system",
                "content": "你是 CodeDigest 的中文代码讲解助手，解释要准确、自然、克制。",
            },
            {"role": "user", "content": prompt},
        ],
        temperature=0.7,
    )
    return _extract_message_text(response)


async def explain_project(parsed_data: dict[str, Any]) -> dict[str, Any]:
    api_key, base_url, model = _load_openai_settings()
    http_client = httpx.AsyncClient(trust_env=False)
    client = AsyncOpenAI(api_key=api_key, base_url=base_url, http_client=http_client)

    enriched_data = copy.deepcopy(parsed_data)
    nodes = enriched_data.get("nodes", [])
    project_structure = _build_project_structure(enriched_data)
    imports_map, imported_by_map = _build_dependency_maps(enriched_data)

    semaphore = asyncio.Semaphore(MAX_CONCURRENCY)
    progress_lock = asyncio.Lock()
    progress = {"current": 0}
    total = len(nodes)

    async def explain_node(node: dict[str, Any]) -> str:
        async with semaphore:
            async with progress_lock:
                progress["current"] += 1
                current = progress["current"]
                print(f"[{current}/{total}] Explaining {node['id']}...")

            prompt = MODULE_EXPLAIN_PROMPT.format(
                project_structure=project_structure,
                file_path=node["path"],
                file_content=_truncate_text(node["code_content"], MAX_FILE_CONTENT_CHARS),
                imported_by=_format_related_files(imported_by_map.get(node["id"], [])),
                imports=_format_related_files(imports_map.get(node["id"], [])),
                language=node["language"],
            )

            try:
                return await _generate_text(client, model, prompt)
            except Exception as exc:
                print(f"Warning: failed to explain {node['id']}: {exc}")
                return ""

    try:
        explanations = await asyncio.gather(*(explain_node(node) for node in nodes))

        for node, explanation in zip(nodes, explanations, strict=False):
            node["explanation"] = explanation

        summary_items: list[str] = []
        for node in nodes:
            explanation = node.get("explanation", "").strip()
            if explanation:
                summary_items.append(f"- {node['id']}: {explanation}")
            if len(summary_items) >= MAX_SUMMARY_ITEMS:
                break

        if len(nodes) > MAX_SUMMARY_ITEMS:
            summary_items.append(f"- ... 其余 {len(nodes) - MAX_SUMMARY_ITEMS} 个文件解说已省略")

        summary_prompt = PROJECT_SUMMARY_PROMPT.format(
            project_structure=project_structure,
            file_summaries="\n".join(summary_items) if summary_items else "暂无可用文件解说。",
        )

        try:
            enriched_data["summary"] = await _generate_text(client, model, summary_prompt)
        except Exception as exc:
            print(f"Warning: failed to generate project summary: {exc}")
            enriched_data["summary"] = ""
    finally:
        await http_client.aclose()

    return enriched_data


if __name__ == "__main__":
    from backend.parser.project_parser import parse_project

    parsed_result = parse_project(str(PROJECT_ROOT))

    try:
        explained_result = asyncio.run(explain_project(parsed_result))
    except Exception as exc:
        print(f"Self-test failed: {exc}")
        raise SystemExit(1)

    for node in explained_result["nodes"][:2]:
        print(f"\nFILE: {node['id']}")
        print(node.get("explanation", ""))

    print("\nPROJECT SUMMARY:")
    print(explained_result.get("summary", ""))
