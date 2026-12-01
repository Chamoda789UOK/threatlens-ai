from bm25_search import bm25_search
from dense_search import dense_search


def hybrid_search(question, top=5, depth=30, k=60):
    fused = {}
    for rank, (score, p) in enumerate(dense_search(question, top=depth), 1):
        item = fused.setdefault(p["record_id"], {"payload": p, "score": 0, "found_by": []})
        item["score"] += 1 / (k + rank)
        item["found_by"].append("dense")
    for rank, (score, p) in enumerate(bm25_search(question, top=depth), 1):
        item = fused.setdefault(p["record_id"], {"payload": p, "score": 0, "found_by": []})
        item["score"] += 1 / (k + rank)
        item["found_by"].append("bm25")
    ranked = sorted(fused.values(), key=lambda x: x["score"], reverse=True)
    return ranked[:top]


def show(results):
    for r in results:
        p = r["payload"]
        print(round(r["score"], 4), "+".join(r["found_by"]), p["external_id"], p["name"][:60])
    print()


if __name__ == "__main__":
    for q in ["T1566", "ransomware targeting hospitals using phishing", "CVE-2021-44228", "Lazarus Group"]:
        print(q)
        show(hybrid_search(q))