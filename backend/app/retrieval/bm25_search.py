import json
import re
from pathlib import Path

from rank_bm25 import BM25Okapi

with open(Path("datasets/processed/chunks.jsonl"), encoding="utf-8") as f:
    chunks = [json.loads(line) for line in f]


def tokenize(text):
    return re.findall(r"[a-z0-9]+(?:[.\-][a-z0-9]+)*", text.lower())


corpus = [tokenize((c["external_id"] or "") + " " + c["text"]) for c in chunks]
index = BM25Okapi(corpus)


def bm25_search(question, top=5):
    scores = index.get_scores(tokenize(question))
    order = scores.argsort()[::-1]
    results = []
    seen = set()
    for i in order:
        if scores[i] <= 0:
            break
        c = chunks[int(i)]
        if c["record_id"] in seen:
            continue
        seen.add(c["record_id"])
        results.append((float(scores[i]), c))
        if len(results) == top:
            break
    return results


def show(results):
    for score, c in results:
        print(round(score, 2), c["source"], c["external_id"], c["name"][:70])
    print()


if __name__ == "__main__":
    show(bm25_search("T1566"))
    show(bm25_search("CVE-2021-44228"))
    show(bm25_search("Lazarus Group"))
    show(bm25_search("ransomware targeting hospitals using phishing"))