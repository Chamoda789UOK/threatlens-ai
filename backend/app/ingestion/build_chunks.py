import json
from collections import Counter
from pathlib import Path

from chunking import split_text

processed = Path("datasets/processed")
chunks = []


def read(name):
    with open(processed / name, encoding="utf-8") as f:
        return [json.loads(line) for line in f]


def add(record_id, source, external_id, record, extra):
    pieces = split_text(record["description"])
    for number, piece in enumerate(pieces):
        chunks.append({
            "chunk_id": f"{record_id}#{number}",
            "record_id": record_id,
            "source": source,
            "external_id": external_id,
            "kind": record["kind"],
            "name": record["name"],
            "text": record["name"] + ". " + piece,
            "chunk_index": number,
            "chunk_count": len(pieces),
            "url": record["url"],
            **extra,
        })


for r in read("mitre_records.jsonl"):
    add(r["stix_id"], "mitre", r["attack_id"], r, {"tactics": r["tactics"]})

for r in read("kev_records.jsonl"):
    add(r["cve_id"], "cisa_kev", r["cve_id"], r, {"ransomware_use": r["ransomware_use"]})

with open(processed / "chunks.jsonl", "w", encoding="utf-8") as f:
    for c in chunks:
        f.write(json.dumps(c) + "\n")

print("chunks:", len(chunks))
print(Counter(c["source"] for c in chunks))
print("records split into pieces:", len({c["record_id"] for c in chunks if c["chunk_count"] > 1}))
print("longest chunk (words):", max(len(c["text"].split()) for c in chunks))
print(chunks[0]["chunk_id"], "|", chunks[0]["text"][:120])