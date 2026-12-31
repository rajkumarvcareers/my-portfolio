"""Offline retrieval benchmark. No network, key, or generated embedding file required."""

import json
import statistics
from time import perf_counter_ns

import faiss
import numpy as np

from backend.config import ROOT
from backend.employment import correct
from backend.models import Question
from backend.retrieval import Catalog, Ranked, Vectors, read_passages, terms, topic


def run():
    c = Catalog(read_passages())
    matrix = c.lexical.index.reconstruct_n(0, len(c.docs))
    projection = np.linalg.svd(matrix, full_matrices=False)[2][:16].T.copy()
    c.dense = Vectors(matrix @ projection)
    mem = lambda v: faiss.serialize_index(v.index).nbytes
    lex, dense = mem(c.lexical), mem(c.dense)
    size = {
        "lexical": lex,
        "semantic": lex + dense + projection.nbytes,
        "hybrid": lex + dense + projection.nbytes,
    }
    results = []
    for q, labels, *history in json.loads((ROOT / "tests/queries.json").read_text()):
        query = Question(q=q, prev=history[0] if history else "")
        pair = {"question": q, "labels": labels}

        def retrieve(mode, query=query):
            rows = c.candidates(query)
            if not isinstance(rows, Ranked) or len(rows) < 2 or len(rows.allowed) < 2:
                return rows, "fixed"
            if mode == "lexical":
                return rows, mode
            vec = c.encode(terms(correct(topic(query))[0])) @ projection
            if np.linalg.norm(vec):
                if mode == "semantic":
                    ranked = [
                        c.docs[i]
                        for i, s in c.dense.rank(vec)
                        if c.docs[i].id in rows.allowed and s > 0
                    ]
                    if ranked:
                        return ranked, mode
                else:
                    try:
                        return c.fuse(rows, vec), mode
                    except ValueError:
                        pass
            return rows, "fallback"

        for mode, footprint in size.items():
            times = []
            for _ in range(31):
                t = perf_counter_ns()
                rows, route = retrieve(mode)
                times.append((perf_counter_ns() - t) / 1e6)
            ids = [r.id for r in rows[:3]]
            hits = [n for n, x in enumerate(ids, 1) if x in labels]
            pair[mode] = {
                "ids": ids,
                "route": route,
                "recall": len(hits) / len(labels),
                "precision": len(hits) / 3,
                "rr": 1 / hits[0] if hits else 0,
                "ms": statistics.median(times[1:]),
                "bytes": footprint,
            }
        results.append(pair)
    return results


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
