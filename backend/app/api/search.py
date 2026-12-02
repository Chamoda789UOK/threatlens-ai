import logging
import time

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.database.models import SearchHistory
from app.database.session import get_db
from app.schemas.search import SearchRequest, SearchResponse, SearchResult

router = APIRouter()
logger = logging.getLogger("threatlens")


@router.post("/search", response_model=SearchResponse)
def search(body: SearchRequest, request: Request, db: Session = Depends(get_db)):
    start = time.perf_counter()
    filters = body.filters.model_dump()
    found = request.app.state.engine.search(body.query, body.method, body.top_k, body.rerank, filters)
    results = [
        SearchResult(
            external_id=item["payload"]["external_id"],
            name=item["payload"]["name"],
            kind=item["payload"]["kind"],
            source=item["payload"]["source"],
            description=item["payload"]["text"][:400],
            url=item["payload"].get("url"),
            score=item["score"],
            score_type=item["score_type"],
            found_by=item["found_by"],
            tactics=item["payload"].get("tactics", []),
            ransomware_use=item["payload"].get("ransomware_use"),
        )
        for item in found
    ]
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