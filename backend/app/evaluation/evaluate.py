import json
import math
import sys
import time
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, "backend/app/retrieval")

from bm25_search import bm25_search
from dense_search import dense_search
from hybrid_search import hybrid_search
from rerank import rerank

query_file = sys.argv[1] if len(sys.argv) > 1 else "datasets/evaluation/queries.jsonl"
with open(query_file, encoding="utf-8") as f:
    queries = [json.loads(line) for line in f]

methods = {
    "bm25": lambda q: [c["external_id"] for s, c in bm25_search(q, top=10)],
    "dense": lambda q: [p["external_id"] for s, p in dense_search(q, top=10)],
    "hybrid": lambda q: [r["payload"]["external_id"] for r in hybrid_search(q, top=10)],
    "hybrid_rerank": lambda q: [r["payload"]["external_id"] for r in rerank(q, top=10, candidates=20)],
}


def score(found, relevant):
    relevant = set(relevant)
    hits = [1 if x in relevant else 0 for x in found]
    first = next((i for i, h in enumerate(hits) if h), None)
    dcg = sum(h / math.log2(i + 2) for i, h in enumerate(hits))
    ideal = sum(1 / math.log2(i + 2) for i in range(min(len(relevant), 10)))
    return {
        "p5": sum(hits[:5]) / 5,
        "p10": sum(hits[:10]) / 10,
        "r5": sum(hits[:5]) / len(relevant),
        "r10": sum(hits[:10]) / len(relevant),
        "mrr": 1 / (first + 1) if first is not None else 0,
        "ndcg": dcg / ideal,
    }


rows = defaultdict(list)
for name, run in methods.items():
    run("warm up")
    for q in queries:
        start = time.perf_counter()
        found = run(q["query"])
        ms = (time.perf_counter() - start) * 1000
        result = score(found, q["relevant"])
        result["ms"] = ms
        rows[(name, q["type"])].append(result)
        rows[(name, "all")].append(result)

keys = ["p5", "p10", "r5", "r10", "mrr", "ndcg", "ms"]
summary = {}
for kind in ["all"] + sorted({q["type"] for q in queries}):
    print(kind)
    print("method".ljust(15) + "".join(k.rjust(8) for k in keys))
    for name in methods:
        items = rows[(name, kind)]
        values = [sum(i[k] for i in items) / len(items) for k in keys]
        summary[kind + "/" + name] = dict(zip(keys, values))
        line = "".join(f"{v:8.0f}" if k == "ms" else f"{v:8.3f}" for k, v in zip(keys, values))
        print(name.ljust(15) + line)
    print()

with open(Path(query_file).with_name(Path(query_file).stem + "_results.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2)