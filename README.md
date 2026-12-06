# ThreatLens AI

An AI-powered cybersecurity threat intelligence search platform. It combines semantic search, a vector database, hybrid retrieval, reranking, machine learning and a documented relationship graph to explore public threat intelligence.

This is a defensive research project. It only reads public text data. It never runs malware, scans targets or visits suspicious links.

## What it does

- **Search** threat records in plain English, or by exact ID (T1566, CVE-2021-44228). Choose keyword, semantic or hybrid search, with an optional reranker.
- **Compare** retrieval methods side by side (API endpoint `/search/compare`) and see measured quality on test questions.
- **Browse** techniques, malware, threat actors, campaigns and known exploited vulnerabilities, with detail pages.
- **Explore** an interactive knowledge graph. It draws only relationships documented by MITRE ATT&CK.
- **Dashboard and analytics** built from stored records. No typed-in statistics.
- **History and saved records** stored in PostgreSQL.

## Architecture

```
Browser (Next.js + TypeScript, port 4000)
        |  REST (JSON)
        v
FastAPI backend (Python, port 8000)
   |            |              |
PostgreSQL    Qdrant       ML engine
records,      384-number   BM25, RRF fusion,
relations,    embeddings   cross-encoder reranker,
history                    tactic classifier

Ingestion: MITRE ATT&CK + CISA KEV -> clean -> chunk -> embed -> Qdrant / PostgreSQL
```

PostgreSQL and Qdrant are linked by `record_id`. PostgreSQL is the main store for structured data. Qdrant stores vectors and a copy of each chunk's payload.

## Technology

| Part | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React, TypeScript, Tailwind CSS v4, Motion, Recharts, React Flow, Lucide |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Databases | PostgreSQL 16, Qdrant |
| ML | Sentence Transformers (BAAI/bge-small-en-v1.5), cross-encoder/ms-marco-MiniLM-L-6-v2, rank-bm25, scikit-learn, UMAP, HDBSCAN, PyTorch (CPU) |
| Tools | Docker Compose, pytest, Git |

No paid APIs. Everything runs locally on Windows.

## Data

| Source | Records |
|---|---|
| MITRE ATT&CK Enterprise (STIX) | 1,827 active records: 706 techniques, 747 malware, 95 tools, 178 groups, 57 campaigns, 44 mitigations |
| MITRE relationships | 20,957 documented links between those records |
| CISA Known Exploited Vulnerabilities | 1,810 vulnerabilities |

Revoked and deprecated MITRE items are removed. Long descriptions are split into overlapping chunks (200 words, 40 overlap) only when over 300 words. This gives 3,726 chunks.

MITRE ATT&CK is a registered trademark of The MITRE Corporation. Please follow the terms of each data source.

## Retrieval pipeline

1. Validate and clean the query.
2. Dense search: embed the query and find the nearest vectors in Qdrant (cosine similarity).
3. Keyword search: BM25 over the chunk text plus its external ID.
4. Hybrid: Reciprocal Rank Fusion (k = 60) of both lists.
5. Optional: rerank the top 20 with a cross-encoder. Its scores are relevance scores, not probabilities.
6. If the query exactly equals a record ID, that record is placed first.

## Evaluation (measured on this project)

Two small test sets. Same questions and same judgments for all methods.

- **Data-derived (35 questions):** 15 exact-ID questions, 10 "malware and tools used by a group" questions, 10 "exploited vulnerabilities of a product" questions. Correct answers come from the source data links.
- **Hand-judged (9 natural questions):** relevant results were chosen by hand from what the methods returned.

| Method | Data-derived: P@5 / MRR / nDCG@10 | Hand-judged: P@5 / MRR / nDCG@10 | Avg time |
|---|---|---|---|
| Keyword (BM25) | 0.371 / 0.817 / 0.766 | 0.311 / 0.581 / 0.421 | 2 to 6 ms |
| Semantic | 0.269 / 0.383 / 0.329 | 0.311 / 0.738 / 0.506 | 20 to 28 ms |
| Hybrid (RRF) | 0.360 / 0.631 / 0.615 | 0.378 / 0.735 / 0.674 | 24 to 36 ms |
| Hybrid + rerank | 0.343 / 0.808 / 0.758 | 0.422 / 0.901 / 0.786 | 0.6 to 1 s |

What this shows:

- No method wins everywhere.
- Exact IDs: semantic search scored 0, keyword search was almost perfect. This is why hybrid search is used.
- Natural questions: hybrid + rerank was best, at about 25 times the cost of hybrid.
- Vendor questions: dense and hybrid were best, and the reranker was worse.

These are small test sets, so treat differences under about 0.05 as noise. The reranker's ID-question score includes the exact-ID rule. For the hand-judged set, recall is optimistic, because judged results came only from these methods.

## Machine learning

**Tactic classifier.** Predicts the MITRE tactic of a technique description (15 classes, 561 techniques with exactly one tactic). Tested with grouped 5-fold cross-validation, where a technique and its sub-techniques stay together.

| Model | Accuracy | Macro F1 |
|---|---|---|
| Always guess the most common class | 0.169 | - |
| TF-IDF + Logistic Regression | 0.711 | 0.64 |
| bge-small embeddings + Logistic Regression | 0.661 | 0.584 |

It is weak on initial-access (F1 0.00), lateral-movement and privilege-escalation. These tactics have few examples and overlap in meaning. The transformer was used as a frozen encoder, not fine-tuned. Tactics are official MITRE labels. The classifier is only a suggestion.

**Clustering.** K-Means (silhouette 0.03 to 0.05, so no sharp structure) and HDBSCAN on UMAP-reduced vectors (20 clusters, 695 of 3,637 records left as noise). Clusters mostly follow record type and vendor, not attack themes. The 2D UMAP picture cannot show true distances.

## Installation (Windows)

Requirements: Python 3.12, Node.js 20+, Git, Docker Desktop.

```
git clone https://github.com/Chamoda789UOK/threatlens-ai.git
cd threatlens-ai
```

1. Settings: copy `.env.example` to `.env`. Use the PostgreSQL port that `docker-compose.yml` publishes.
2. Services: `docker compose up -d`
3. Python environment:

```
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
cd ..
```

4. Build the data (from the project root):

```
python backend\app\ingestion\download_mitre.py
python backend\app\ingestion\process_mitre.py
python backend\app\ingestion\download_kev.py
python backend\app\ingestion\process_kev.py
python backend\app\ingestion\build_chunks.py
python backend\app\retrieval\index_chunks.py
```

5. Database tables and records (from `backend`):

```
cd backend
alembic upgrade head
python -m app.ingestion.load_postgres
```

6. Run the API (from `backend`): `uvicorn app.main:app --reload`
7. Run the website (new terminal):

```
cd frontend
npm install
```

Create `frontend\.env.local` with `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1`, then run `npm run dev -- -p 4000` and open http://localhost:4000.

Windows may reserve ports (for example 3000 and 5433) after a restart. If a port gives an access error, run `netsh int ipv4 show excludedportrange protocol=tcp` and choose a port outside those ranges.

## Tests

From `backend`: `python -m pytest -v`. There are 13 API tests (health, validation, search, filters, exact ID, history, records, graph, dashboard, saved records, compare). Tests run inside a rolled-back database transaction.

## API

Interactive documentation: http://127.0.0.1:8000/docs

| Endpoint | Purpose |
|---|---|
| GET /api/v1/health | Status of API, PostgreSQL and Qdrant |
| GET /api/v1/dashboard/overview | Counts from stored data |
| POST /api/v1/search | Keyword, semantic or hybrid search, with optional rerank and filters |
| POST /api/v1/search/compare | Same query through four methods |
| GET /api/v1/records, /records/{id} | Browse and detail, with documented relationships |
| GET /api/v1/graph | Neighbourhood of one record |
| GET /api/v1/analytics | Search activity and evaluation results |
| GET /api/v1/search/history | Recent searches |
| GET, POST /api/v1/search/saved, DELETE /api/v1/search/saved/{id} | Saved records |

## Security and safety

Input validation with Pydantic, CORS limited to the local website, secrets only in `.env`, internal errors logged and not sent to the browser, external text rendered by React (escaped), source links opened only if they use http or https. Threat text is treated as untrusted data and is never executed.

## Not built yet

- NVD data and CVSS severity (no severity chart for this reason)
- Public threat-report sources, and the Intelligence Reports page
- Map view of locations
- Rate limiting
- Similarity-based suggested relationships (the graph only shows documented ones)
- Real notifications and user accounts (the bell and profile in the top bar are placeholders)
- Incremental indexing when the source data changes