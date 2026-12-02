from typing import Literal

from pydantic import BaseModel, Field, field_validator


class SearchFilters(BaseModel):
    source: Literal["mitre", "cisa_kev"] | None = None
    kind: Literal["technique", "malware", "tool", "group", "campaign", "mitigation", "vulnerability"] | None = None
    ransomware_use: Literal["Known", "Unknown"] | None = None


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=300)
    method: Literal["keyword", "semantic", "hybrid"] = "hybrid"
    top_k: int = Field(default=10, ge=1, le=20)
    rerank: bool = False
    filters: SearchFilters = SearchFilters()

    @field_validator("query")
    @classmethod
    def clean_query(cls, value):
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("query is too short")
        return value


class SearchResult(BaseModel):
    external_id: str
    name: str
    kind: str
    source: str
    description: str
    url: str | None = None
    score: float
    score_type: str
    found_by: list[str]
    tactics: list[str] = []
    ransomware_use: str | None = None


class SearchResponse(BaseModel):
    query: str
    method: str
    rerank: bool
    total: int
    latency_ms: float
    results: list[SearchResult]
    
class CompareRequest(BaseModel):
    query: str = Field(min_length=2, max_length=300)
    top_k: int = Field(default=5, ge=1, le=10)
    filters: SearchFilters = SearchFilters()

    @field_validator("query")
    @classmethod
    def clean_query(cls, value):
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("query is too short")
        return value


class CompareMethod(BaseModel):
    name: str
    latency_ms: float
    results: list[SearchResult]


class CompareResponse(BaseModel):
    query: str
    methods: list[CompareMethod]
    appearances: dict[str, list[str]]