from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analytics, dashboard, graph, health, library, records, search
from app.core.config import settings
from app.retrieval.engine import SearchEngine


@asynccontextmanager
async def lifespan(app):
    app.state.engine = SearchEngine()
    yield


app = FastAPI(title="ThreatLens AI API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/v1")
app.include_router(search.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(records.router, prefix="/api/v1")
app.include_router(library.router, prefix="/api/v1")
app.include_router(graph.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")