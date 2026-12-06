# ML explanation (interview notes)

## 1. What is an embedding?
A model turns text into a vector of 384 numbers. Texts with similar meaning get nearby vectors. I measure closeness with cosine similarity. The same model must embed both the documents and the query.

## 2. Why Qdrant?
Comparing a query with thousands of vectors one by one is slow. Qdrant keeps an index and returns the nearest vectors fast. It also filters on payload fields (source, kind, ransomware use).

## 3. Why is dense search not enough?
Embeddings capture meaning but are weak on exact technical strings. My test showed semantic search scored 0 on exact-ID questions such as T1566, while BM25 was almost perfect.

## 4. What is BM25?
Keyword scoring. Rare words count more, and long documents are normalised. It cannot match different words with the same meaning.

## 5. What is Reciprocal Rank Fusion?
Dense scores (cosine) and BM25 scores are on different scales, so I combine ranks, not scores. Each result gets 1 / (60 + rank) from each list, and the values are added. A record found by both methods rises.

## 6. What does the cross-encoder do?
A bi-encoder (the embedding model) reads the query and the document separately. A cross-encoder reads them together, so it is more accurate but slower. I only use it on the top 20 candidates. Its output is a relevance score. It can be negative and it is not a probability.

## 7. Chunking
Models read a limited length. Records over 300 words are split into 200-word chunks with 40 words of overlap, and every chunk starts with the record name. Only 58 records needed splitting. Overlap stops a sentence from being cut in half.

## 8. How did I evaluate?
Two test sets with the same questions and judgments for every method: 35 questions whose answers come from source data links, and 9 natural questions judged by hand. Metrics: Precision@5/10, Recall@5/10, MRR, nDCG@10 and latency. Limits: small sets, hand-judged answers came only from what the methods returned, and I helped label some of them.

## 9. Results in one sentence
BM25 wins on exact IDs, dense and hybrid win on vendor questions, and hybrid + rerank wins on natural questions but is about 25 times slower than hybrid.

## 10. Classifier
Goal: predict the MITRE tactic from a technique description. TF-IDF + Logistic Regression (accuracy 0.71, macro F1 0.64) beat a frozen-embedding model (0.66, 0.58) on 561 examples. I used grouped cross-validation so sub-techniques of the same technique never sit in both train and test. Weak classes: initial-access, lateral-movement, privilege-escalation.

## 11. Clustering
K-Means silhouette was only 0.03 to 0.05. HDBSCAN on UMAP-reduced vectors found 20 clusters and left 19% as noise. The clusters follow vendor and record type more than attack theme. A 2D map cannot show true distances.

## 12. How do PostgreSQL and Qdrant work together?
Both use the same `record_id`. Search finds chunks in Qdrant, and the detail pages load the full record and relationships from PostgreSQL.

## 13. What would I improve?
Add NVD (severity), more judged questions with independent reviewers, a fine-tuned or domain-trained reranker, incremental indexing, and rate limiting.