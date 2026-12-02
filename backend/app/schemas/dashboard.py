from pydantic import BaseModel


class Overview(BaseModel):
    total_records: int
    by_kind: dict[str, int]
    by_source: dict[str, int]
    relationships_total: int
    relationships_by_type: dict[str, int]
    kev_total: int
    kev_ransomware_known: int
    techniques_by_tactic: dict[str, int]
    indexed_chunks: int | None
    note: str