import json
import random
import sys
from pathlib import Path

sys.path.insert(0, "backend/app/retrieval")

from bm25_search import bm25_search
from dense_search import dense_search
from hybrid_search import hybrid_search
from rerank import rerank

questions = [
    "ransomware attacks targeting hospitals using phishing",
    "phishing techniques used by advanced persistent threat groups",
    "malware associated with credential theft",
    "attacks exploiting remote access services",
    "techniques used for lateral movement in enterprise networks",
    "vulnerabilities in web servers that are known to be exploited",
    "malware that encrypts files and demands payment",
    "how attackers steal passwords from web browsers",
    "techniques to hide malicious activity from defenders",
    "exploited vulnerabilities in VPN and firewall products",
]

out_file = Path("datasets/evaluation/manual_queries.jsonl")
done = set()
if out_file.exists():
    with open(out_file, encoding="utf-8") as f:
        done = {json.loads(line)["query"] for line in f}


def candidates(question):
    pool = {}
    for score, c in bm25_search(question, top=5):
        pool[c["external_id"]] = c
    for score, p in dense_search(question, top=5):
        pool[p["external_id"]] = p
    for r in hybrid_search(question, top=5):
        pool[r["payload"]["external_id"]] = r["payload"]
    for r in rerank(question, top=5):
        pool[r["payload"]["external_id"]] = r["payload"]
    items = list(pool.values())
    random.Random(question).shuffle(items)
    return items


for question in questions:
    if question in done:
        continue
    items = candidates(question)
    print()
    print("QUESTION:", question)
    print()
    for number, item in enumerate(items, 1):
        print(number, item["external_id"], "|", item["name"][:70])
        print("    ", item["text"][:220])
    answer = input("\nRelevant numbers separated by spaces (Enter = none): ")
    chosen = [
        items[int(n) - 1]["external_id"]
        for n in answer.split()
        if n.isdigit() and 1 <= int(n) <= len(items)
    ]
    if not chosen:
        print("Nothing chosen, question skipped.")
        continue
    with open(out_file, "a", encoding="utf-8") as f:
        f.write(json.dumps({
            "type": "manual",
            "query": question,
            "relevant": chosen,
            "candidates": [i["external_id"] for i in items],
        }) + "\n")

with open(out_file, encoding="utf-8") as f:
    for line in f:
        row = json.loads(line)
        print(len(row["relevant"]), "of", len(row["candidates"]), "|", row["query"])