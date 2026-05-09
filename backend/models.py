from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class DigestRequest(BaseModel):
    project_path: str = Field(..., description="Absolute path to the target project")


class AskRequest(BaseModel):
    question: str = Field(..., description="User question about the project")
    context_node: str = Field(..., description="File id used as the main context node")
    project_data: dict[str, Any] | None = Field(
        default=None,
        description="Optional project context payload from the latest digest",
    )


class NodeResponse(BaseModel):
    id: str
    label: str
    type: Literal["entry", "module", "util", "config", "test"]
    path: str
    code_content: str
    language: Literal["python", "javascript", "typescript", "other"]
    explanation: str = ""
    audio_url: str = ""


class DigestResponse(BaseModel):
    project_name: str
    nodes: list[NodeResponse]
    edges: list[dict[str, str]]
    entry_point: str | None = None
    tour_order: list[str]
    summary: str = ""
    summary_audio_url: str = ""


class AskResponse(BaseModel):
    answer: str
    audio_url: str
