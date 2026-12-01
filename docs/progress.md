# ThreatLens AI Progress

## Done
- Phase 1: concepts
- Phase 2: environment (Python venv, Docker, Qdrant, PostgreSQL)
- Phase 3: data (MITRE ATT&CK 1827 records, 20957 relationships; CISA KEV 1810 records)
- Phase 4: embedding experiments (chose bge-small-en-v1.5; bge-base was slower with no clear gain)
- Phase 5: Qdrant collection threat_chunks_bge_small (3726 chunks), dense search with filters
- Phase 6: BM25, hybrid search (RRF), cross-encoder reranking (exact ID match rule added)

## Known issues
- Reranker (ms-marco MiniLM) is not trained on cybersecurity text; needs proper evaluation
- Exact ID search returns noise after the first result

## Next
- Evaluation query set and metrics (compare BM25, dense, hybrid, hybrid + rerank)
- Phase 7: classification and clustering
- Phase 8: FastAPI backend
- Phase 9-10: frontend and integration
- Phase 11-12: final evaluation and documentation