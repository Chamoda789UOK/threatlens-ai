from qdrant_client import QdrantClient
from qdrant_client.models import FieldCondition, Filter, MatchValue
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")
client = QdrantClient(url="http://localhost:6333")
collection = "threat_chunks_bge_small"
prefix = "Represent this sentence for searching relevant passages: "


def dense_search(question, top=5, source=None, kind=None, ransomware=None):
    conditions = []
    if source:
        conditions.append(FieldCondition(key="source", match=MatchValue(value=source)))
    if kind:
        conditions.append(FieldCondition(key="kind", match=MatchValue(value=kind)))
    if ransomware:
        conditions.append(FieldCondition(key="ransomware_use", match=MatchValue(value=ransomware)))
    query_filter = Filter(must=conditions) if conditions else None

    vector = model.encode(prefix + question, normalize_embeddings=True).tolist()
    found = client.query_points(
        collection_name=collection,
        query=vector,
        query_filter=query_filter,
        limit=top * 3,
        with_payload=True,
    ).points

    results = []
    seen = set()
    for point in found:
        payload = point.payload
        if payload["record_id"] in seen:
            continue
        seen.add(payload["record_id"])
        results.append((point.score, payload))
        if len(results) == top:
            break
    return results


def show(results):
    for score, p in results:
        print(round(score, 3), p["source"], p["external_id"], p["name"][:70])
    print()


if __name__ == "__main__":
    show(dense_search("ransomware targeting hospitals using phishing"))
    show(dense_search("remote code execution in web servers", source="cisa_kev"))
    show(dense_search("remote code execution in web servers", source="cisa_kev", ransomware="Known"))
    show(dense_search("credential theft", kind="malware"))