import json
from collections import Counter
from pathlib import Path

import requests

url = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
out_dir = Path("datasets/raw/cisa")
out_dir.mkdir(parents=True, exist_ok=True)
out_file = out_dir / "kev.json"

response = requests.get(url, timeout=120)
response.raise_for_status()
out_file.write_bytes(response.content)

data = json.loads(response.content)
items = data["vulnerabilities"]

print("catalog version:", data.get("catalogVersion"))
print("total:", len(items))
print(Counter(i["knownRansomwareCampaignUse"] for i in items))
print()
for key, value in items[0].items():
    print(key, "->", str(value)[:150])