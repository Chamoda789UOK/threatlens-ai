import json
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

with open("datasets/processed/classification.jsonl", encoding="utf-8") as f:
    rows = [json.loads(line) for line in f]

model = make_pipeline(
    TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words="english"),
    LogisticRegression(max_iter=2000, class_weight="balanced"),
)
model.fit([r["text"] for r in rows], [r["label"] for r in rows])

out_dir = Path("backend/models")
out_dir.mkdir(parents=True, exist_ok=True)
joblib.dump(model, out_dir / "tactic_classifier.joblib")


def predict(text, top=3):
    scores = model.predict_proba([text])[0]
    order = scores.argsort()[::-1][:top]
    return [(str(model.classes_[i]), round(float(scores[i]), 2)) for i in order]


tests = [
    "The malware scans the network to list running services and open ports.",
    "The attacker encrypts all files on the server and leaves a ransom note.",
    "The group sends emails with a malicious attachment to employees.",
]
for text in tests:
    print(text)
    print("  ", predict(text))