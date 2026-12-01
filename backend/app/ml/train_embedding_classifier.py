import json

import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict

with open("datasets/processed/classification.jsonl", encoding="utf-8") as f:
    rows = [json.loads(line) for line in f]

texts = [r["text"] for r in rows]
labels = np.array([r["label"] for r in rows])
groups = [r["attack_id"].split(".")[0] for r in rows]

encoder = SentenceTransformer("BAAI/bge-small-en-v1.5")
vectors = encoder.encode(texts, batch_size=32, normalize_embeddings=True, show_progress_bar=True)

model = LogisticRegression(max_iter=3000, class_weight="balanced", C=10)
cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
predicted = cross_val_predict(model, vectors, labels, cv=cv, groups=groups)

print("accuracy:", round(accuracy_score(labels, predicted), 3))
print("macro f1:", round(f1_score(labels, predicted, average="macro"), 3))
print()
print(classification_report(labels, predicted, zero_division=0))