import time

from fastapi import APIRouter, Request

from app.schemas.search import SearchRequest, SearchResponse, SearchResult

router = APIRouter()


@router.post("/search", response_model=SearchResponse)
def search(body: SearchRequest, request: Request):
    start = time.perf_counter()
    found = request.app.state.engine.search(
        body.query, body.method, body.top_k, body.rerank, body.filters.model_dump()
    )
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
    return SearchResponse(
        query=body.query,
        method=body.method,
        rerank=body.rerank,
        total=len(results),
        latency_ms=round((time.perf_counter() - start) * 1000, 1),
        results=results,
    )