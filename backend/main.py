from __future__ import annotations

import os
import sys
import time
import uuid
from pathlib import Path
from typing import Any

from dotenv import find_dotenv, load_dotenv
import httpx
from edge_tts import Communicate
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from openai import AsyncOpenAI

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.ai.explainer import explain_project
from backend.models import AskRequest, AskResponse, DigestRequest, DigestResponse
from backend.parser.project_parser import parse_project
from backend.voice.tts import _load_tts_voice, generate_audio


ANSWER_PROMPT = """你是 CodeDigest 的中文代码答疑助手，请根据给定上下文直接回答用户问题。

要求：
- 用中文回答，语气自然，像在给同事解释
- 先直接回答问题，再补充原因
- 只根据提供的上下文作答，不要编造不存在的实现细节
- 如果上下文不足以确定答案，要明确说明“根据当前上下文还不能完全确定”

项目摘要：
{project_summary}

当前文件：
{file_id}

语言：
{language}

这个文件的已有解说：
{explanation}

代码内容：
```{language}
{code_content}
```

用户问题：
{question}
"""

MAX_ASK_CODE_CHARS = 12000
AUDIO_OUTPUT_DIR = PROJECT_ROOT / "output" / "audio"
AUDIO_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

env_path = find_dotenv(usecwd=True)
if env_path:
    load_dotenv(env_path, override=False)

repo_env_path = PROJECT_ROOT / ".env"
if repo_env_path.exists():
    load_dotenv(repo_env_path, override=False)

app = FastAPI(title="CodeDigest API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/audio", StaticFiles(directory=str(AUDIO_OUTPUT_DIR)), name="audio")

LATEST_DIGEST_DATA: dict[str, Any] | None = None


def _load_openai_settings() -> tuple[str, str | None, str]:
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


def _public_audio_url(audio_path: str) -> str:
    if not audio_path:
        return ""
    return f"/audio/{Path(audio_path).name}"


def _serialize_digest_result(project_path: str, digest_data: dict[str, Any]) -> dict[str, Any]:
    project_name = Path(project_path).resolve().name or Path(project_path).resolve().as_posix()
    serialized_nodes: list[dict[str, Any]] = []

    for node in digest_data.get("nodes", []):
        serialized_nodes.append(
            {
                "id": node["id"],
                "label": node["label"],
                "type": node["type"],
                "path": node["path"],
                "code_content": node["code_content"],
                "language": node["language"],
                "explanation": node.get("explanation", ""),
                "audio_url": _public_audio_url(node.get("audio_url", "")),
            }
        )

    return {
        "project_name": project_name,
        "nodes": serialized_nodes,
        "edges": digest_data.get("edges", []),
        "entry_point": digest_data.get("entry_point"),
        "tour_order": digest_data.get("tour_order", []),
        "summary": digest_data.get("summary", ""),
        "summary_audio_url": _public_audio_url(digest_data.get("summary_audio_url", "")),
    }


def _find_context_node(project_data: dict[str, Any], context_node: str) -> dict[str, Any] | None:
    for node in project_data.get("nodes", []):
        if node.get("id") == context_node:
            return node
    return None


async def _generate_answer_text(node: dict[str, Any], question: str, project_summary: str) -> str:
    api_key, base_url, model = _load_openai_settings()
    prompt = ANSWER_PROMPT.format(
        project_summary=project_summary or "暂无项目摘要。",
        file_id=node["id"],
        language=node.get("language", "other"),
        explanation=node.get("explanation", "") or "暂无现成解说。",
        code_content=_truncate_text(node.get("code_content", ""), MAX_ASK_CODE_CHARS),
        question=question,
    )

    http_client = httpx.AsyncClient(trust_env=False)
    client = AsyncOpenAI(api_key=api_key, base_url=base_url, http_client=http_client)

    try:
        response = await client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": "你是 CodeDigest 的中文代码答疑助手，回答要准确、直接、自然。",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.5,
        )
        return _extract_message_text(response)
    finally:
        await http_client.aclose()


async def _generate_answer_audio(answer: str) -> str:
    if not answer.strip():
        return ""

    voice = _load_tts_voice()
    filename = f"answer_{uuid.uuid4().hex[:12]}.mp3"
    output_path = AUDIO_OUTPUT_DIR / filename

    communicate = Communicate(text=answer, voice=voice)
    await communicate.save(str(output_path))
    return f"/audio/{filename}"


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/digest", response_model=DigestResponse)
async def digest_project(request: DigestRequest) -> DigestResponse:
    global LATEST_DIGEST_DATA

    started_at = time.perf_counter()
    try:
        parsed_data = parse_project(request.project_path)
        explained_data = await explain_project(parsed_data)
        audio_data = await generate_audio(explained_data)
        response_payload = _serialize_digest_result(request.project_path, audio_data)
        LATEST_DIGEST_DATA = response_payload
    except (FileNotFoundError, NotADirectoryError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Digest failed: {exc}") from exc
    finally:
        elapsed = time.perf_counter() - started_at
        print(f"Digest completed in {elapsed:.2f}s for {request.project_path}")

    return DigestResponse.model_validate(response_payload)


@app.post("/api/ask", response_model=AskResponse)
async def ask_question(request: AskRequest) -> AskResponse:
    project_data = request.project_data or LATEST_DIGEST_DATA
    if not project_data:
        raise HTTPException(status_code=400, detail="No project context available. Run /api/digest first.")

    context_node = _find_context_node(project_data, request.context_node)
    if not context_node:
        raise HTTPException(status_code=404, detail=f"Context node not found: {request.context_node}")

    try:
        answer = await _generate_answer_text(
            node=context_node,
            question=request.question,
            project_summary=project_data.get("summary", ""),
        )
        audio_url = await _generate_answer_audio(answer)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ask failed: {exc}") from exc

    return AskResponse(answer=answer, audio_url=audio_url)
