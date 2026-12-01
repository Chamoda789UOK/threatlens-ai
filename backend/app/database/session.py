from sqlalchemy import create_engine
from sqlalchemy.engine import URL

from app.core.config import settings

url = URL.create(
    "postgresql+psycopg",
    username=settings.postgres_user,
    password=settings.postgres_password,
    host=settings.postgres_host,
    port=settings.postgres_port,
    database=settings.postgres_db,
)

engine = create_engine(url, pool_pre_ping=True)