import logging
import time

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.database.models import SearchHistory
from app.database.session import get_db
from app.schemas.search import (
    CompareMethod,
    CompareRequest,
    CompareResponse,
    SearchRequest,
    SearchResponse,
    SearchResult,
)

router = APIRouter()
logger = logging.getLogger("threatlens")

variants = [
    ("keyword", "keyword", False),
    ("semantic", "semantic", False),
    ("hybrid", "hybrid", False),
    ("hybrid_rerank", "hybrid", True),
]


def to_result(item):
    payload = item["payload"]
    return SearchResult(
        external_id=payload["external_id"],
        name=payload["name"],
        kind=payload["kind"],
        source=payload["source"],
        description=payload["text"][:400],
        url=payload.get("url"),
        score=item["score"],
        score_type=item["score_type"],
        found_by=item["found_by"],
        tactics=payload.get("tactics", []),
        ransomware_use=payload.get("ransomware_use"),
    )


@router.post("/search", response_model=SearchResponse)
def search(body: SearchRequest, request: Request, db: Session = Depends(get_db)):
    start = time.perf_counter()
    filters = body.filters.model_dump()
    found = request.app.state.engine.search(body.query, body.method, body.top_k, body.rerank, filters)
    results = [to_result(item) for item in found]
    latency = round((time.perf_counter() - start) * 1000, 1)

    try:
        db.add(
            SearchHistory(
                query=body.query,
                method=body.method,
                rerank=body.rerank,
                top_k=body.top_k,
                filters={k: v for k, v in filters.items() if v},
                result_count=len(results),
                latency_ms=latency,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("saving search history failed")

    return SearchResponse(
        query=body.query,
        method=body.method,
        rerank=body.rerank,
        total=len(results),
        latency_ms=latency,
        results=results,
    )


@router.post("/search/compare", response_model=CompareResponse)
def compare(body: CompareRequest, request: Request):
    engine = request.app.state.engine
    filters = body.filters.model_dump()
    methods = []
    appearances = {}
    for name, method, rerank in variants:
        start = time.perf_counter()
        found = engine.search(body.query, method, body.top_k, rerank, filters)
        latency = round((time.perf_counter() - start) * 1000, 1)
        results = [to_result(item) for item in found]
        for result in results:
            appearances.setdefault(result.external_id, []).append(name)
        methods.append(CompareMethod(name=name, latency_ms=latency, results=results))
    return CompareResponse(query=body.query, methods=methods, appearances=appearances)