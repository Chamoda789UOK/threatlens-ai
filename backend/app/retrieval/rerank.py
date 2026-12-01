from sentence_transformers import CrossEncoder

from hybrid_search import hybrid_search

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")


def rerank(question, top=5, candidates=20):
    found = hybrid_search(question, top=candidates)
    pairs = [(question, (r["payload"]["external_id"] or "") + " " + r["payload"]["text"]) for r in found]
    scores = reranker.predict(pairs)
    for r, score in zip(found, scores):
        r["rerank_score"] = float(score)
    exact = question.strip().lower()
    found.sort(
        key=lambda r: ((r["payload"]["external_id"] or "").lower() == exact, r["rerank_score"]),
        reverse=True,
    )
    return found[:top]


def show(results):
    for r in results:
        p = r["payload"]
        print(round(r["rerank_score"], 2), p["external_id"], p["name"][:60])
    print()


if __name__ == "__main__":
    for q in [
        "T1566",
        "ransomware targeting hospitals using phishing",
        "CVE-2021-44228",
        "Lazarus Group",
        "stealing passwords from a browser",
    ]:
        print(q)
        show(rerank(q))