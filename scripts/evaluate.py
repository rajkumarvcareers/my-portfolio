"""Read-only, offline rank benchmark. Run python -m scripts.evaluate from the repo."""

import json
import statistics
from time import perf_counter_ns

import numpy as np

from backend.config import ROOT
from backend.models import Question
from backend.retrieval import Catalog, Ranked, Vectors, read_passages, terms, topic


def run():
    catalog = Catalog(read_passages())
    # Truncated SVD is a local latent semantic approximation, never an OpenAI result.
    matrix = catalog.lexical.index.reconstruct_n(0, len(catalog.docs))
    projection = np.linalg.svd(matrix, full_matrices=False)[2][:16].T
    catalog.dense = Vectors(matrix @ projection)
    results = []
    for q, labels, *history in json.loads((ROOT / "tests/queries.json").read_text()):
        query = Question(q=q, prev=history[0] if history else "")
        pair = {"question": q, "labels": labels}
        for mode in ("lexical", "lsa"):
            times = []
            for _ in range(31):
                start = perf_counter_ns()
                rows = catalog.candidates(query)
                fused = False
                if (
                    mode == "lsa"
                    and len(rows) > 1
                    and isinstance(rows, Ranked)
                    and len(rows.allowed) > 1
                ):
                    vector = catalog.encode(terms(topic(query))) @ projection
                    if np.linalg.norm(vector):
                        try:
                            rows = catalog.fuse(rows, vector)
                            fused = True
                        except ValueError:
                            pass
                times.append((perf_counter_ns() - start) / 1e6)
            ids = [r.id for r in rows[:3]]
            hits = [i for i, x in enumerate(ids, 1) if x in labels]
            pair[mode] = dict(
                ids=ids,
                recall=len(hits) / len(labels),
                precision=len(hits) / 3,
                rr=1 / hits[0] if hits else 0,
                ms=statistics.median(times[1:]),
                fused=fused,
            )
        results.append(pair)
    return results


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
