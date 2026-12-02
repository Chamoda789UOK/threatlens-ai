from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class HistoryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    query: str
    method: str
    rerank: bool
    top_k: int
    filters: dict[str, Any]
    result_count: int
    latency_ms: float
    created_at: datetime


class SaveRequest(BaseModel):
    external_id: str = Field(min_length=1, max_length=50)
    note: str = Field(default="", max_length=1000)


class SavedItem(BaseModel):
    external_id: str | None
    name: str
    kind: str
    note: str
    saved_at: datetime