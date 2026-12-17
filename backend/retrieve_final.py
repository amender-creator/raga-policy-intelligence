from pathlib import Path
from dataclasses import dataclass
import re
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder
from vector_store import embed, collection, Chunk

reranker = CrossEncoder('BAAI/bge-reranker-base')


def simple_tokenize(text: str) -> list[str]:
    return re.findall(r"\w+", text.lower())


def get_all_chunks():
    """Pull every chunk currently in ChromaDB, for BM25 indexing."""
    data = collection.get(include=["documents", "metadatas"])
    metadatas = data.get("metadatas") or []
    documents = data.get("documents") or []
    return documents, [m.get("source", "Unknown document") for m in metadatas], data.get("ids") or []


def bm25_top_n(query: str, docs: list[str], ids: list[str], n: int = 20):
    tokenized_docs = [simple_tokenize(d) for d in docs]
    bm25 = BM25Okapi(tokenized_docs)
    scores = bm25.get_scores(simple_tokenize(query))
    ranked = sorted(zip(ids, docs, scores), key=lambda x: x[2], reverse=True)
    return ranked[:n]


def dense_top_n(query: str, n: int = 20):
    query_vec = embed([query])[0]
    results = collection.query(query_embeddings=[query_vec], n_results=n)
    ids = results["ids"][0]
    docs = results["documents"][0]
    metas = results["metadatas"][0]
    dists = results["distances"][0]
    return list(zip(ids, docs, metas, dists))


def reciprocal_rank_fusion(bm25_ranked, dense_ranked, k: int = 60):
    scores = {}
    id_to_data = {}

    for rank, (id_, doc, _) in enumerate(bm25_ranked):
        scores[id_] = scores.get(id_, 0) + 1 / (k + rank + 1)
        id_to_data[id_] = doc

    for rank, (id_, doc, meta, _) in enumerate(dense_ranked):
        scores[id_] = scores.get(id_, 0) + 1 / (k + rank + 1)
        id_to_data[id_] = (doc, meta)

    fused = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return fused, id_to_data


def retrieve(query: str, n_results: int = 5) -> list[Chunk]:
    """
    THE CONTRACT — hybrid (BM25 + dense) search fused with RRF, then reranked.
    This replaces the old dense-only retrieve() in vector_store.py.
    Signature unchanged: retrieve(query: str, n_results: int = 5) -> List[Chunk]
    """
    all_docs, all_sources, all_ids = get_all_chunks()
    if not all_docs:
        return []

    # Get top 20 from each method (wider net before fusion+rerank narrows it down)
    bm25_results = bm25_top_n(query, all_docs, all_ids, n=20)
    dense_results = dense_top_n(query, n=20)

    # Build lookup: id -> (text, source)
    id_lookup = {}
    for id_, doc, source in zip(all_ids, all_docs, all_sources):
        id_lookup[id_] = (doc, source)

    fused, _ = reciprocal_rank_fusion(
        [(id_, doc, score) for id_, doc, score in bm25_results],
        [(id_, doc, meta, dist) for id_, doc, meta, dist in dense_results],
    )

    # Take top 10 fused candidates, then rerank down to n_results
    top_candidate_ids = [id_ for id_, _ in fused[:10]]
    candidates = [
        Chunk(text=id_lookup[id_][0], source=id_lookup[id_][1], score=0.0)
        for id_ in top_candidate_ids if id_ in id_lookup
    ]

    if not candidates:
        return []

    pairs = [(query, c.text) for c in candidates]
    rerank_scores = reranker.predict(pairs)

    reranked = sorted(zip(candidates, rerank_scores), key=lambda x: x[1], reverse=True)
    final_chunks = [
        Chunk(text=c.text, source=c.source, score=float(score))
        for c, score in reranked[:n_results]
    ]
    return final_chunks


if __name__ == "__main__":
    test_queries = [
        "surrender value under Jeevan Labh",
        "New Endowment riders",
    ]
    for q in test_queries:
        print(f"\nQuery: '{q}'")
        results = retrieve(q, n_results=3)
        for r in results:
            print(f"  [{r.source}] rerank_score={r.score:.4f}")
            print(f"    {r.text[:150]}...")
