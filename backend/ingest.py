"""Opt-in batch indexing. Only public, non-contact records go to the embeddings endpoint."""

import asyncio
import json

from .config import DATA, Settings
from .openai_api import Provider
from .retrieval import Vectors, fingerprint, read_passages


async def build():
    settings = Settings()
    rows = read_passages()
    vectors = await Provider(settings).embed(
        [row.title + "\n" + row.text for row in rows]
    )
    Vectors(vectors)
    target = DATA / "embeddings.json"
    temp = target.with_suffix(".tmp")
    temp.write_text(
        json.dumps(
            {
                "model": settings.embedding_model,
                "corpus": fingerprint(rows),
                "vectors": vectors,
                "dimensions": len(vectors[0]),
            }
        )
    )
    temp.replace(target)
    print(f"Indexed {len(rows)} public passages")


if __name__ == "__main__":
    asyncio.run(build())
