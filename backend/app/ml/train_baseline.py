import json
from collections import Counter

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline

with open("datasets/processed/classification.jsonl", encoding="utf-8") as f:
    rows = [json.loads(line) for line in f]

texts = [r["text"] for r in rows]
labels = np.array([r["label"] for r in rows])
groups = [r["attack_id"].split(".")[0] for r in rows]

model = make_pipeline(
    TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words="english"),
    LogisticRegression(max_iter=2000, class_weight="balanced"),
)

cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
predicted = cross_val_predict(model, texts, labels, cv=cv, groups=groups)

majority = Counter(labels).most_common(1)[0][1] / len(labels)
print("majority guess accuracy:", round(majority, 3))
print("model accuracy:", round(accuracy_score(labels, predicted), 3))
print()
print(classification_report(labels, predicted, zero_division=0))

names = sorted(set(labels))
print("rows = true, columns = predicted")
print("order:", names)
print(confusion_matrix(labels, predicted, labels=names))