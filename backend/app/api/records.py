from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database.models import IntelligenceRecord, IntelligenceRelationship
from app.database.session import get_db
from app.schemas.records import RecordDetail, RecordList, RecordSummary, RelatedRecord

router = APIRouter()
Record = IntelligenceRecord
Rel = IntelligenceRelationship

Kind = Literal["technique", "malware", "tool", "group", "campaign", "mitigation", "vulnerability"]
Source = Literal["mitre", "cisa_kev"]


@router.get("/records", response_model=RecordList)
def list_records(
    kind: Kind | None = None,
    source: Source | None = None,
    tactic: str | None = Query(default=None, max_length=50),
    q: str | None = Query(default=None, min_length=2, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    conditions = []
    if kind:
        conditions.append(Record.kind == kind)
    if source:
        conditions.append(Record.source == source)
    if tactic:
        conditions.append(Record.tactics.contains([tactic]))
    if q:
        conditions.append(or_(Record.name.icontains(q, autoescape=True), Record.external_id.icontains(q, autoescape=True)))

    total = db.scalar(select(func.count()).select_from(Record).where(*conditions))
    rows = db.scalars(
        select(Record).where(*conditions).order_by(Record.name, Record.id).offset((page - 1) * page_size).limit(page_size)
    ).all()
    items = [
        RecordSummary(
            external_id=r.external_id,
            name=r.name,
            kind=r.kind,
            source=r.source,
            description=r.description[:300],
            url=r.url,
            tactics=r.tactics,
        )
        for r in rows
    ]
    return RecordList(total=total, page=page, page_size=page_size, items=items)


@router.get("/records/{external_id}", response_model=RecordDetail)
def get_record(
    external_id: str = Path(max_length=50),
    related_limit: int = Query(default=10, ge=0, le=100),
    db: Session = Depends(get_db),
):
    record = db.scalars(select(Record).where(Record.external_id == external_id)).first()
    if record is None:
        raise HTTPException(status_code=404, detail="Record not found")

    outgoing = db.execute(
        select(Rel.relation_type, Rel.description, Record.external_id, Record.name, Record.kind)
        .join(Record, Record.record_id == Rel.target_record_id)
        .where(Rel.source_record_id == record.record_id)
        .order_by(Record.name)
        .limit(related_limit)
    ).all()
    incoming = db.execute(
        select(Rel.relation_type, Rel.description, Record.external_id, Record.name, Record.kind)
        .join(Record, Record.record_id == Rel.source_record_id)
        .where(Rel.target_record_id == record.record_id)
        .order_by(Record.name)
        .limit(related_limit)
    ).all()
    related_total = db.scalar(
        select(func.count()).select_from(Rel).where(
            or_(Rel.source_record_id == record.record_id, Rel.target_record_id == record.record_id)
        )
    )

    related = [
        RelatedRecord(external_id=ext, name=name, kind=kind, relation_type=rel, direction=direction, evidence=text)
        for direction, rows in (("outgoing", outgoing), ("incoming", incoming))
        for rel, text, ext, name, kind in rows
    ]
    return RecordDetail(
        external_id=record.external_id,
        name=record.name,
        kind=record.kind,
        source=record.source,
        description=record.description,
        url=record.url,
        tactics=record.tactics,
        platforms=record.platforms,
        aliases=record.aliases,
        extra=record.extra,
        source_modified=record.source_modified,
        related_total=related_total,
        related=related,
    )