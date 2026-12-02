from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.models import IntelligenceRecord, SavedIntelligence, SearchHistory
from app.database.session import get_db
from app.schemas.library import HistoryItem, SavedItem, SaveRequest

router = APIRouter()
Record = IntelligenceRecord
Saved = SavedIntelligence


def to_item(record, saved):
    return SavedItem(
        external_id=record.external_id,
        name=record.name,
        kind=record.kind,
        note=saved.note,
        saved_at=saved.created_at,
    )


def find_record(db, external_id):
    return db.scalars(select(Record).where(Record.external_id == external_id)).first()


@router.get("/search/history", response_model=list[HistoryItem])
def history(limit: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(SearchHistory).order_by(SearchHistory.created_at.desc(), SearchHistory.id.desc()).limit(limit)
    ).all()
    return [HistoryItem.model_validate(r) for r in rows]


@router.post("/search/saved", response_model=SavedItem, status_code=201)
def save(body: SaveRequest, db: Session = Depends(get_db)):
    record = find_record(db, body.external_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Record not found")
    saved = db.scalars(select(Saved).where(Saved.record_id == record.record_id)).first()
    if saved is None:
        saved = Saved(record_id=record.record_id, note=body.note)
        db.add(saved)
    else:
        saved.note = body.note
    db.commit()
    db.refresh(saved)
    return to_item(record, saved)


@router.get("/search/saved", response_model=list[SavedItem])
def list_saved(db: Session = Depends(get_db)):
    rows = db.execute(
        select(Record, Saved).join(Saved, Saved.record_id == Record.record_id).order_by(Saved.created_at.desc())
    ).all()
    return [to_item(record, saved) for record, saved in rows]


@router.delete("/search/saved/{external_id}", status_code=204)
def unsave(external_id: str = Path(max_length=50), db: Session = Depends(get_db)):
    record = find_record(db, external_id)
    saved = None
    if record is not None:
        saved = db.scalars(select(Saved).where(Saved.record_id == record.record_id)).first()
    if saved is None:
        raise HTTPException(status_code=404, detail="Saved record not found")
    db.delete(saved)
    db.commit()
    return Response(status_code=204)