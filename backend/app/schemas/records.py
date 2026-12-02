from typing import Any

from pydantic import BaseModel


class RecordSummary(BaseModel):
    external_id: str | None
    name: str
    kind: str
    source: str
    description: str
    url: str | None = None
    tactics: list[str] = []


class RecordList(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[RecordSummary]


class RelatedRecord(BaseModel):
    external_id: str | None
    name: str
    kind: str
    relation_type: str
    direction: str
    evidence: str


class RecordDetail(BaseModel):
    external_id: str | None
    name: str
    kind: str
    source: str
    description: str
    url: str | None = None
    tactics: list[str] = []
    platforms: list[str] = []
    aliases: list[str] = []
    extra: dict[str, Any] = {}
    source_modified: str | None = None
    related_total: int
    related: list[RelatedRecord]