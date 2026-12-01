import sys
from collections import Counter

import numpy as np
from qdrant_client import QdrantClient
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import silhouette_score

client = QdrantClient(url="http://localhost:6333")
collection = "threat_chunks_bge_small"

vectors = []
payloads = []
offset = None
while True:
    points, offset = client.scroll(collection, limit=500, offset=offset, with_vectors=True, with_payload=True)
    for p in points:
        if p.payload["chunk_index"] == 0:
            vectors.append(p.vector)
            payloads.append(p.payload)
    if offset is None:
        break

vectors = np.array(vectors)
print("points:", vectors.shape)

if len(sys.argv) == 1:
    for k in [5, 8, 10, 12, 15, 20, 25]:
        labels = KMeans(n_clusters=k, n_init=10, random_state=42).fit_predict(vectors)
        print(k, round(silhouette_score(vectors, labels), 3))
else:
    k = int(sys.argv[1])
    labels = KMeans(n_clusters=k, n_init=10, random_state=42).fit_predict(vectors)
    tfidf = TfidfVectorizer(stop_words="english", max_features=5000, min_df=3)
    matrix = tfidf.fit_transform([p["text"] for p in payloads])
    words = np.array(tfidf.get_feature_names_out())
    for c in range(k):
        idx = np.where(labels == c)[0]
        top = np.asarray(matrix[idx].mean(axis=0)).ravel().argsort()[::-1][:8]
        kinds = dict(Counter(payloads[i]["kind"] for i in idx))
        print()
        print("cluster", c, "size", len(idx), kinds)
        print("  words:", ", ".join(words[top]))
        print("  examples:", " | ".join(payloads[i]["name"][:35] for i in idx[:3]))