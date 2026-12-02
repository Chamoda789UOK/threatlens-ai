import logging

from fastapi import APIRouter, Depends
from qdrant_client import QdrantClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.models import IntelligenceRecord, IntelligenceRelationship
from app.database.session import get_db
from app.schemas.dashboard import Overview

router = APIRouter()
logger = logging.getLogger("threatlens")
Record = IntelligenceRecord


@router.get("/dashboard/overview", response_model=Overview)
def overview(db: Session = Depends(get_db)):
    by_kind = dict(db.execute(select(Record.kind, func.count()).group_by(Record.kind)).all())
    by_source = dict(db.execute(select(Record.source, func.count()).group_by(Record.source)).all())
    by_relation = dict(
        db.execute(
            select(IntelligenceRelationship.relation_type, func.count()).group_by(IntelligenceRelationship.relation_type)
        ).all()
    )
    kev_ransomware = db.scalar(
        select(func.count()).select_from(Record).where(
            Record.source == "cisa_kev", Record.extra["ransomware_use"].astext == "Known"
        )
    )
    tactics = (
        select(func.unnest(Record.tactics).label("tactic")).where(Record.kind == "technique").subquery()
    )
    by_tactic = dict(db.execute(select(tactics.c.tactic, func.count()).group_by(tactics.c.tactic)).all())

    indexed = None
    try:
        indexed = QdrantClient(url=settings.qdrant_url).count(collection_name=settings.qdrant_collection).count
    except Exception:
        logger.exception("qdrant count failed")

    return Overview(
        total_records=sum(by_kind.values()),
        by_kind=by_kind,
        by_source=by_source,
        relationships_total=sum(by_relation.values()),
        relationships_by_type=by_relation,
        kev_total=by_source.get("cisa_kev", 0),
        kev_ransomware_known=kev_ransomware or 0,
        techniques_by_tactic=by_tactic,
        indexed_chunks=indexed,
        note="Counts describe the indexed dataset (MITRE ATT&CK and CISA KEV), not current real-world threat activity.",
    )