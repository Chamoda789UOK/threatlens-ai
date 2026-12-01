import json
from collections import Counter
from pathlib import Path

raw_file = Path("datasets/raw/cisa/kev.json")
out_file = Path("datasets/processed/kev_records.jsonl")

with open(raw_file, encoding="utf-8") as f:
    items = json.load(f)["vulnerabilities"]

records = []
for i in items:
    description = " ".join((i.get("shortDescription") or "").split())
    if len(description) < 20:
        continue
    records.append({
        "cve_id": i["cveID"],
        "kind": "vulnerability",
        "name": i["vulnerabilityName"],
        "vendor": i["vendorProject"],
        "product": i["product"],
        "description": description,
        "date_added": i["dateAdded"],
        "ransomware_use": i["knownRansomwareCampaignUse"],
        "required_action": i.get("requiredAction"),
        "cwes": i.get("cwes", []),
        "in_kev": True,
        "url": "https://nvd.nist.gov/vuln/detail/" + i["cveID"],
    })

ids = [r["cve_id"] for r in records]
print("duplicate ids:", len(ids) - len(set(ids)))

with open(out_file, "w", encoding="utf-8") as f:
    for r in records:
        f.write(json.dumps(r) + "\n")

print("records:", len(records))
print(Counter(r["ransomware_use"] for r in records))
print(Counter(r["vendor"] for r in records).most_common(5))
print(records[1]["cve_id"], "|", records[1]["name"])