from pydantic import BaseModel


class MethodStat(BaseModel):
    method: str
    rerank: bool
    searches: int
    avg_latency_ms: float


class DayCount(BaseModel):
    day: str
    searches: int


class TopQuery(BaseModel):
    query: str
    searches: int


class SearchActivity(BaseModel):
    total_searches: int
    by_method: list[MethodStat]
    by_day: list[DayCount]
    top_queries: list[TopQuery]


class EvalSet(BaseModel):
    name: str
    query_count: int
    results: dict[str, dict[str, float]]


class Analytics(BaseModel):
    search_activity: SearchActivity
    evaluation: list[EvalSet]
    note: str