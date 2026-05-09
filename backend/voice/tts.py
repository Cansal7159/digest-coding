from __future__ import annotations

import asyncio
import copy
import os
import re
import sys
from pathlib import Path
from typing import Any

from dotenv import find_dotenv, load_dotenv
from edge_tts import Communicate

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


MAX_CONCURRENCY = 3
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"


def _load_tts_voice() -> str:
    env_path = find_dotenv(usecwd=True)
    if env_path:
        load_dotenv(env_path, override=False)

    repo_env_path = PROJECT_ROOT / ".env"
    if repo_env_path.exists():
        load_dotenv(repo_env_path, override=False)

    return os.getenv("TTS_VOICE", DEFAULT_VOICE).strip() or DEFAULT_VOICE


def _audio_filename(file_id: str) -> str:
    normalized = re.sub(r"[/.\\]+", "_", file_id).strip("_")
    return f"{normalized}.mp3"


async def _synthesize_to_file(text: str, voice: str, output_path: Path) -> None:
    communicate = Communicate(text=text, voice=voice)
    await communicate.save(str(output_path))


async def generate_audio(enriched_data: dict, output_dir: str = "output/audio") -> dict:
    updated_data = copy.deepcopy(enriched_data)
    nodes = updated_data.get("nodes", [])
    voice = _load_tts_voice()
    output_path = (PROJECT_ROOT / output_dir).resolve()
    output_path.mkdir(parents=True, exist_ok=True)

    semaphore = asyncio.Semaphore(MAX_CONCURRENCY)
    progress_lock = asyncio.Lock()

    nodes_to_generate = [
        node for node in nodes if node.get("explanation", "").strip()
    ]
    total = len(nodes_to_generate)
    progress = {"current": 0}

    async def generate_node_audio(node: dict[str, Any]) -> str:
        explanation = node.get("explanation", "").strip()
        if not explanation:
            return ""

        async with semaphore:
            async with progress_lock:
                progress["current"] += 1
                current = progress["current"]
                print(f"[{current}/{total}] Generating audio for {node['id']}...")

            filename = _audio_filename(node["id"])
            target_path = output_path / filename

            try:
                await _synthesize_to_file(explanation, voice, target_path)
                return str(Path(output_dir) / filename)
            except Exception as exc:
                print(f"Warning: failed to generate audio for {node['id']}: {exc}")
                return ""

    audio_urls = await asyncio.gather(*(generate_node_audio(node) for node in nodes))

    for node, audio_url in zip(nodes, audio_urls, strict=False):
        node["audio_url"] = audio_url

    summary_text = updated_data.get("summary", "").strip()
    summary_audio_url = ""

    if summary_text:
        summary_filename = "_summary.mp3"
        summary_target_path = output_path / summary_filename
        print("Generating audio for project summary...")
        try:
            await _synthesize_to_file(summary_text, voice, summary_target_path)
            summary_audio_url = str(Path(output_dir) / summary_filename)
        except Exception as exc:
            print(f"Warning: failed to generate summary audio: {exc}")

    updated_data["summary_audio_url"] = summary_audio_url

    for node in nodes:
        node.setdefault("audio_url", "")

    return updated_data


if __name__ == "__main__":
    from backend.ai.explainer import explain_project
    from backend.parser.project_parser import parse_project

    parsed_result = parse_project(str(PROJECT_ROOT))

    try:
        explained_result = asyncio.run(explain_project(parsed_result))
        audio_result = asyncio.run(generate_audio(explained_result))
    except Exception as exc:
        print(f"Self-test failed: {exc}")
        raise SystemExit(1)

    generated_count = sum(1 for node in audio_result["nodes"] if node.get("audio_url"))
    if audio_result.get("summary_audio_url"):
        generated_count += 1

    first_node_audio_url = ""
    if audio_result.get("nodes"):
        first_node_audio_url = audio_result["nodes"][0].get("audio_url", "")

    print(f"Generated {generated_count} mp3 files.")
    print(f"First node audio_url: {first_node_audio_url}")
