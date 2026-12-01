import json
import re
from collections import Counter
from pathlib import Path

raw_file = Path("datasets/raw/mitre/enterprise-attack.json")
out_dir = Path("datasets/processed")
out_dir.mkdir(parents=True, exist_ok=True)

kinds = {
    "attack-pattern": "technique",
    "malware": "malware",
    "tool": "tool",
    "intrusion-set": "group",
    "campaign": "campaign",
    "course-of-action": "mitigation",
}
link_types = {"uses", "mitigates", "attributed-to", "subtechnique-of"}


def is_active(o):
    return not o.get("revoked", False) and not o.get("x_mitre_deprecated", False)


def clean(text):
    text = re.sub(r"\(Citation:[^)]*\)", "", text or "")
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("<code>", "").replace("</code>", "")
    return re.sub(r"\s+", " ", text).strip()


def attack_ref(o):
    for ref in o.get("external_references", []):
        if ref.get("source_name") == "mitre-attack":
            return ref.get("external_id"), ref.get("url")
    return None, None


with open(raw_file, encoding="utf-8") as f:
    objects = json.load(f)["objects"]

records = []
for o in objects:
    if o["type"] not in kinds or not is_active(o):
        continue
    attack_id, url = attack_ref(o)
    records.append({
        "stix_id": o["id"],
        "attack_id": attack_id,
        "kind": kinds[o["type"]],
        "name": o["name"],
        "description": clean(o.get("description")),
        "url": url,
        "tactics": [p["phase_name"] for p in o.get("kill_chain_phases", [])],
        "platforms": o.get("x_mitre_platforms", []),
        "aliases": o.get("aliases", []),
        "is_subtechnique": o.get("x_mitre_is_subtechnique", False),
        "modified": o["modified"],
    })

records = [r for r in records if len(r["description"]) > 20]
ids = {r["stix_id"] for r in records}

links = []
for o in objects:
    if o["type"] != "relationship" or not is_active(o):
        continue
    if o["relationship_type"] not in link_types:
        continue
    if o["source_ref"] in ids and o["target_ref"] in ids:
        links.append({
            "source": o["source_ref"],
            "target": o["target_ref"],
            "type": o["relationship_type"],
            "description": clean(o.get("description")),
        })

with open(out_dir / "mitre_records.jsonl", "w", encoding="utf-8") as f:
    for r in records:
        f.write(json.dumps(r) + "\n")

with open(out_dir / "mitre_relationships.jsonl", "w", encoding="utf-8") as f:
    for r in links:
        f.write(json.dumps(r) + "\n")

print("records:", len(records))
print(Counter(r["kind"] for r in records))
print("relationships:", len(links))
print(Counter(r["type"] for r in links))
print()
print(records[0]["name"], "|", records[0]["attack_id"])
print(records[0]["description"][:300])