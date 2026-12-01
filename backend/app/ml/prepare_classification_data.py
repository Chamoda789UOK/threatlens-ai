import json
from collections import Counter

with open("datasets/processed/mitre_records.jsonl", encoding="utf-8") as f:
    records = [json.loads(line) for line in f]

techniques = [r for r in records if r["kind"] == "technique"]
print("techniques:", len(techniques))
print("tactics per technique:", sorted(Counter(len(r["tactics"]) for r in techniques).items()))

single = [r for r in techniques if len(r["tactics"]) == 1]
rows = [
    {"attack_id": r["attack_id"], "text": r["name"] + ". " + r["description"], "label": r["tactics"][0]}
    for r in single
]

with open("datasets/processed/classification.jsonl", "w", encoding="utf-8") as f:
    for row in rows:
        f.write(json.dumps(row) + "\n")

print("single-tactic rows:", len(rows))
for label, number in Counter(r["label"] for r in rows).most_common():
    print(label.ljust(25), number)