import json
import re

from qdrant_client import QdrantClient
from qdrant_client.models import FieldCondition, Filter, MatchValue
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder, SentenceTransformer

from app.core.config import root, settings

query_prefix = "Represent this sentence for searching relevant passages: "


def tokenize(text):
    return re.findall(r"[a-z0-9]+(?:[.\-][a-z0-9]+)*", text.lower())


class SearchEngine:
    def __init__(self):
        with open(root / "datasets/processed/chunks.jsonl", encoding="utf-8") as f:
            self.chunks = [json.loads(line) for line in f]
        self.index = BM25Okapi([tokenize((c["external_id"] or "") + " " + c["text"]) for c in self.chunks])
        self.encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")
        self.reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")
        self.client = QdrantClient(url=settings.qdrant_url)

    def allowed(self, chunk, filters):
        return all(chunk.get(key) == value for key, value in filters.items() if value)

    def keyword(self, question, depth, filters):
        scores = self.index.get_scores(tokenize(question))
        results = []
        seen = set()
        for i in scores.argsort()[::-1]:
            if scores[i] <= 0:
                break
            chunk = self.chunks[int(i)]
            if chunk["record_id"] in seen or not self.allowed(chunk, filters):
                continue
            seen.add(chunk["record_id"])
            results.append({"payload": chunk, "score": float(scores[i]), "score_type": "bm25", "found_by": ["bm25"]})
            if len(results) == depth:
                break
        return results

    def semantic(self, question, depth, filters):
        conditions = [FieldCondition(key=k, match=MatchValue(value=v)) for k, v in filters.items() if v]
        vector = self.encoder.encode(query_prefix + question, normalize_embeddings=True).tolist()
        points = self.client.query_points(
            collection_name=settings.qdrant_collection,
            query=vector,
            query_filter=Filter(must=conditions) if conditions else None,
            limit=depth * 3,
            with_payload=True,
        ).points
        results = []
        seen = set()
        for point in points:
            if point.payload["record_id"] in seen:
                continue
            seen.add(point.payload["record_id"])
            results.append({"payload": point.payload, "score": float(point.score), "score_type": "cosine", "found_by": ["dense"]})
            if len(results) == depth:
                break
        return results

    def hybrid(self, question, depth, filters, k=60):
        fused = {}
        for lane, found in (("dense", self.semantic(question, 30, filters)), ("bm25", self.keyword(question, 30, filters))):
            for rank, item in enumerate(found, 1):
                key = item["payload"]["record_id"]
                entry = fused.setdefault(key, {"payload": item["payload"], "score": 0.0, "score_type": "rrf", "found_by": []})
                entry["score"] += 1 / (k + rank)
                entry["found_by"].append(lane)
        ranked = sorted(fused.values(), key=lambda x: x["score"], reverse=True)
        return ranked[:depth]

    def search(self, question, method, top_k, rerank, filters):
        wanted = max(top_k, 20) if rerank else top_k
        if method == "keyword":
            found = self.keyword(question, wanted, filters)
        elif method == "semantic":
            found = self.semantic(question, wanted, filters)
        else:
            found = self.hybrid(question, wanted, filters)

        if rerank and found:
            pairs = [(question, (r["payload"]["external_id"] or "") + " " + r["payload"]["text"]) for r in found]
            for item, score in zip(found, self.reranker.predict(pairs)):
                item["score"] = float(score)
                item["score_type"] = "cross_encoder"
            found.sort(key=lambda r: r["score"], reverse=True)

        if rerank or method == "hybrid":
            exact = question.strip().lower()
            found.sort(key=lambda r: (r["payload"]["external_id"] or "").lower() == exact, reverse=True)
        return found[:top_k]