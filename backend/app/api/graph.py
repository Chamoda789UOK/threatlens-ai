from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database.models import IntelligenceRecord, IntelligenceRelationship
from app.database.session import get_db
from app.schemas.graph import Graph, GraphEdge, GraphNode

router = APIRouter()
Record = IntelligenceRecord
Rel = IntelligenceRelationship

Relation = Literal["uses", "mitigates", "subtechnique-of", "attributed-to"]


@router.get("/graph", response_model=Graph)
def graph(
    center: str = Query(min_length=1, max_length=50),
    relation: Relation | None = None,
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
):
    record = db.scalars(select(Record).where(Record.external_id == center)).first()
    if record is None:
        raise HTTPException(status_code=404, detail="Record not found")

    conditions = [or_(Rel.source_record_id == record.record_id, Rel.target_record_id == record.record_id)]
    if relation:
        conditions.append(Rel.relation_type == relation)

    total = db.scalar(select(func.count()).select_from(Rel).where(*conditions))
    links = db.scalars(select(Rel).where(*conditions).order_by(Rel.id).limit(limit)).all()

    ids = {record.record_id}
    for link in links:
        ids.add(link.source_record_id)
        ids.add(link.target_record_id)
    records = db.scalars(select(Record).where(Record.record_id.in_(ids))).all()

    nodes = [
        GraphNode(
            id=r.record_id,
            external_id=r.external_id,
            label=r.name,
            kind=r.kind,
            is_center=r.record_id == record.record_id,
        )
        for r in records
    ]
    edges = [
        GraphEdge(
            id=link.id,
            source=link.source_record_id,
            target=link.target_record_id,
            relation_type=link.relation_type,
            evidence=link.description,
        )
        for link in links
    ]
    return Graph(
        center=record.record_id,
        nodes=nodes,
        edges=edges,
        total_edges=total,
        shown_edges=len(edges),
        note="All edges are documented relationships from MITRE ATT&CK. No suggested links are included.",
    )