import json
from pathlib import Path

import requests

url = "https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack.json"
out_dir = Path("datasets/raw/mitre")
out_dir.mkdir(parents=True, exist_ok=True)
out_file = out_dir / "enterprise-attack.json"

response = requests.get(url, timeout=120)
response.raise_for_status()
out_file.write_bytes(response.content)

data = json.loads(response.content)
print("saved to", out_file)
print("size MB:", round(len(response.content) / 1_000_000, 1))
print("objects:", len(data["objects"]))