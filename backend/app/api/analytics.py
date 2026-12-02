import json

from fastapi import APIRouter, Depends
from sqlalchemy import Date, cast, func, select
from sqlalchemy.orm import Session

from app.core.config import root
from app.database.models import SearchHistory
from app.database.session import get_db
from app.schemas.analytics import Analytics, DayCount, EvalSet, MethodStat, SearchActivity, TopQuery

router = APIRouter()
evaluation_dir = root / "datasets" / "evaluation"


def load_eval(name, queries_file, results_file):
    queries = evaluation_dir / queries_file
    results = evaluation_dir / results_file
    if not queries.exists() or not results.exists():
        return None
    with open(queries, encoding="utf-8") as f:
        count = sum(1 for line in f if line.strip())
    with open(results, encoding="utf-8") as f:
        data = json.load(f)
    return EvalSet(name=name, query_count=count, results=data)


@router.get("/analytics", response_model=Analytics)
def analytics(db: Session = Depends(get_db)):
    history = SearchHistory
    day = cast(history.created_at, Date)

    total = db.scalar(select(func.count()).select_from(history))
    methods = db.execute(
        select(history.method, history.rerank, func.count(), func.avg(history.latency_ms))
        .group_by(history.method, history.rerank)
        .order_by(func.count().desc())
    ).all()
    days = db.execute(select(day, func.count()).group_by(day).order_by(day.desc()).limit(14)).all()
    top = db.execute(
        select(history.query, func.count())
        .group_by(history.query)
        .order_by(func.count().desc(), history.query)
        .limit(5)
    ).all()

    sets = [
        load_eval("Data-derived questions (IDs, group software, vendor CVEs)", "queries.jsonl", "results.json"),
        load_eval("Hand-judged natural questions", "manual_queries.jsonl", "manual_queries_results.json"),
    ]

    return Analytics(
        search_activity=SearchActivity(
            total_searches=total,
            by_method=[
                MethodStat(method=m, rerank=r, searches=n, avg_latency_ms=round(float(avg), 1))
                for m, r, n, avg in methods
            ],
            by_day=[DayCount(day=str(d), searches=n) for d, n in days],
            top_queries=[TopQuery(query=q, searches=n) for q, n in top],
        ),
        evaluation=[s for s in sets if s is not None],
        note="Search activity counts only searches made in this local app. Evaluation scores come from small test sets built for this project and are not general benchmarks.",
    )