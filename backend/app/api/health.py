import logging

from fastapi import APIRouter
from qdrant_client import QdrantClient
from sqlalchemy import text

from app.core.config import settings
from app.database.session import engine

router = APIRouter()
logger = logging.getLogger("threatlens")


@router.get("/health")
def health():
    result = {"api": "ok", "postgres": "down", "qdrant": "down", "indexed_chunks": None}
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        result["postgres"] = "ok"
    except Exception:
        logger.exception("postgres check failed")
    try:
        client = QdrantClient(url=settings.qdrant_url)
        result["indexed_chunks"] = client.count(collection_name=settings.qdrant_collection).count
        result["qdrant"] = "ok"
    except Exception:
        logger.exception("qdrant check failed")
    return result