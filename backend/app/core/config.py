from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

root = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    postgres_user: str
    postgres_password: str
    postgres_db: str
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "threat_chunks_bge_small"
    allowed_origins: list[str] = [
        "http://localhost:4000",
        "http://127.0.0.1:4000",
    ]

    model_config = SettingsConfigDict(env_file=root / ".env", extra="ignore")


settings = Settings()