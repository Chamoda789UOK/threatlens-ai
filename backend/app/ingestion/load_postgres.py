import json

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert

from app.core.config import root
from app.database.models import IntelligenceRecord, IntelligenceRelationship
from app.database.session import engine

processed = root / "datasets" / "processed"


def read(name):
    with open(processed / name, encoding="utf-8") as f:
        return [json.loads(line) for line in f]


rows = []
for r in read("mitre_records.jsonl"):
    rows.append({
        "record_id": r["stix_id"],
        "external_id": r["attack_id"],
        "source": "mitre",
        "kind": r["kind"],
        "name": r["name"],
        "description": r["description"],
        "url": r["url"],
        "tactics": r["tactics"],
        "platforms": r["platforms"],
        "aliases": r["aliases"],
        "extra": {"is_subtechnique": r["is_subtechnique"]},
        "source_modified": r["modified"],
    })

for r in read("kev_records.jsonl"):
    rows.append({
        "record_id": r["cve_id"],
        "external_id": r["cve_id"],
        "source": "cisa_kev",
        "kind": "vulnerability",
        "name": r["name"],
        "description": r["description"],
        "url": r["url"],
        "tactics": [],
        "platforms": [],
        "aliases": [],
        "extra": {
            "vendor": r["vendor"],
            "product": r["product"],
            "ransomware_use": r["ransomware_use"],
            "required_action": r["required_action"],
            "cwes": r["cwes"],
            "in_kev": True,
        },
        "source_modified": r["date_added"],
    })

links = [
    {
        "source_record_id": l["source"],
        "target_record_id": l["target"],
        "relation_type": l["type"],
        "description": l["description"],
    }
    for l in read("mitre_relationships.jsonl")
]

columns = ["external_id", "source", "kind", "name", "description", "url", "tactics", "platforms", "aliases", "extra", "source_modified"]

with engine.begin() as connection:
    for start in range(0, len(rows), 500):
        statement = insert(IntelligenceRecord).values(rows[start:start + 500])
        update = {c: statement.excluded[c] for c in columns}
        connection.execute(statement.on_conflict_do_update(index_elements=["record_id"], set_=update))

    connection.execute(delete(IntelligenceRelationship))
    for start in range(0, len(links), 1000):
        connection.execute(insert(IntelligenceRelationship), links[start:start + 1000])

with engine.connect() as connection:
    print("records:", connection.scalar(select(func.count()).select_from(IntelligenceRecord)))
    counts = connection.execute(
        select(IntelligenceRecord.source, IntelligenceRecord.kind, func.count())
        .group_by(IntelligenceRecord.source, IntelligenceRecord.kind)
        .order_by(IntelligenceRecord.source, IntelligenceRecord.kind)
    ).all()
    for source, kind, number in counts:
        print(" ", source, kind, number)
    print("relationships:", connection.scalar(select(func.count()).select_from(IntelligenceRelationship)))