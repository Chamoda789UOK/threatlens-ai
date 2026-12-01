from collections import Counter
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import umap
from qdrant_client import QdrantClient
from sklearn.cluster import HDBSCAN, KMeans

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

kmeans_labels = KMeans(n_clusters=12, n_init=10, random_state=42).fit_predict(vectors)

five = umap.UMAP(n_components=5, n_neighbors=15, min_dist=0.0, metric="cosine", random_state=42).fit_transform(vectors)
hdb_labels = HDBSCAN(min_cluster_size=25).fit_predict(five)

coords = umap.UMAP(n_components=2, n_neighbors=15, min_dist=0.1, metric="cosine", random_state=42).fit_transform(vectors)

noise = int((hdb_labels == -1).sum())
print("hdbscan clusters:", len(set(hdb_labels)) - (1 if noise else 0))
print("noise points:", noise, "of", len(hdb_labels))
for c in sorted(set(hdb_labels) - {-1}):
    idx = np.where(hdb_labels == c)[0]
    kinds = dict(Counter(payloads[i]["kind"] for i in idx).most_common(2))
    names = " | ".join(payloads[i]["name"][:30] for i in idx[:3])
    print(c, len(idx), kinds, names)

kinds_all = sorted({p["kind"] for p in payloads})
kind_codes = np.array([kinds_all.index(p["kind"]) for p in payloads])

fig, axes = plt.subplots(1, 3, figsize=(21, 7))
panels = [
    ("Record kind", kind_codes, "tab10"),
    ("K-Means (k=12)", kmeans_labels, "tab20"),
    ("HDBSCAN (gray = noise)", hdb_labels, "tab20"),
]
for ax, (title, labels, cmap) in zip(axes, panels):
    mask = labels >= 0
    ax.scatter(coords[~mask, 0], coords[~mask, 1], s=3, c="lightgray")
    ax.scatter(coords[mask, 0], coords[mask, 1], s=3, c=labels[mask], cmap=cmap, vmin=0, vmax=plt.get_cmap(cmap).N)
    ax.set_title(title)
    ax.set_xticks([])
    ax.set_yticks([])
axes[0].legend(
    handles=[plt.Line2D([], [], marker="o", ls="", color=plt.cm.tab10(i / 10), label=k) for i, k in enumerate(kinds_all)],
    loc="lower left",
    fontsize=8,
)

Path("docs").mkdir(exist_ok=True)
fig.savefig("docs/clusters.png", dpi=130, bbox_inches="tight")
print("saved docs/clusters.png")