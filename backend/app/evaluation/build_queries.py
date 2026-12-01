import json
import random
from collections import defaultdict
from pathlib import Path

random.seed(42)
processed = Path("datasets/processed")


def read(name):
    with open(processed / name, encoding="utf-8") as f:
        return [json.loads(line) for line in f]


records = read("mitre_records.jsonl")
kev = read("kev_records.jsonl")
relations = read("mitre_relationships.jsonl")
by_stix = {r["stix_id"]: r for r in records}

queries = []

techniques = [r for r in records if r["kind"] == "technique"]
for r in random.sample(techniques, 10):
    queries.append({"type": "id", "query": r["attack_id"], "relevant": [r["attack_id"]]})
for r in random.sample(kev, 5):
    queries.append({"type": "id", "query": r["cve_id"], "relevant": [r["cve_id"]]})

group_software = defaultdict(set)
for link in relations:
    if link["type"] != "uses":
        continue
    source = by_stix.get(link["source"])
    target = by_stix.get(link["target"])
    if source and target and source["kind"] == "group" and target["kind"] in ("malware", "tool"):
        group_software[link["source"]].add(target["attack_id"])

groups = sorted(k for k, v in group_software.items() if 5 <= len(v) <= 30)
for key in random.sample(groups, 10):
    queries.append({
        "type": "group_software",
        "query": "malware and tools used by " + by_stix[key]["name"],
        "relevant": sorted(group_software[key]),
    })

products = defaultdict(list)
for r in kev:
    products[(r["vendor"], r["product"])].append(r["cve_id"])

picked = sorted(k for k, v in products.items() if 3 <= len(v) <= 15)
for key in random.sample(picked, 10):
    queries.append({
        "type": "vendor_cves",
        "query": "known exploited vulnerabilities in " + key[0] + " " + key[1],
        "relevant": sorted(products[key]),
    })

out_dir = Path("datasets/evaluation")
out_dir.mkdir(parents=True, exist_ok=True)
with open(out_dir / "queries.jsonl", "w", encoding="utf-8") as f:
    for q in queries:
        f.write(json.dumps(q) + "\n")

print("queries:", len(queries))
for kind in ["id", "group_software", "vendor_cves"]:
    group = [q for q in queries if q["type"] == kind]
    print(kind, len(group))
    for q in group[:2]:
        print("  ", q["query"], "->", len(q["relevant"]), "relevant", q["relevant"][:4])