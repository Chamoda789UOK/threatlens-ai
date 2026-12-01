import json
import uuid
from pathlib import Path

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams
from sentence_transformers import SentenceTransformer
from tqdm import tqdm

model_name = "BAAI/bge-small-en-v1.5"
collection = "threat_chunks_bge_small"

with open(Path("datasets/processed/chunks.jsonl"), encoding="utf-8") as f:
    chunks = [json.loads(line) for line in f]

model = SentenceTransformer(model_name)
size = model.get_sentence_embedding_dimension()
client = QdrantClient(url="http://localhost:6333")

if not client.collection_exists(collection):
    client.create_collection(
        collection_name=collection,
        vectors_config=VectorParams(size=size, distance=Distance.COSINE),
    )

batch = 64
for start in tqdm(range(0, len(chunks), batch)):
    part = chunks[start:start + batch]
    vectors = model.encode([c["text"] for c in part], normalize_embeddings=True)
    points = [
        PointStruct(
            id=str(uuid.uuid5(uuid.NAMESPACE_URL, c["chunk_id"])),
            vector=vector.tolist(),
            payload=c,
        )
        for c, vector in zip(part, vectors)
    ]
    client.upsert(collection_name=collection, points=points)

print("points in qdrant:", client.count(collection_name=collection).count)