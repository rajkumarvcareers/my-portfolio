import asyncio

import httpx

from backend.config import ROOT, Settings
from backend.main import create_app


def test_static_and_fallback():
    config = Settings(_env_file=None).model_copy(
        update={"api_key": None, "secret_arn": "", "retrieval": "lexical"}
    )

    async def check():
        app = create_app(config)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8787"
        ) as client:
            for path in (
                "/",
                "/lab/",
                "/assets/main.js",
                "/assets/main.css",
                "/assets/lab.js",
                "/assets/Raj_Kumar_V_Resume.pdf",
            ):
                response = await client.get(path)
                assert response.status_code == 200
                filename = path.lstrip("/") + (
                    "index.html" if path.endswith("/") else ""
                )
                assert response.content == (ROOT / "dist" / filename).read_bytes()
            for path in (
                "/.dev.vars",
                "/backend/config.py",
                "/knowledge_base/portfolio.json",
            ):
                assert (await client.get(path)).status_code == 404
            response = await client.post(
                "/api/chat",
                headers={"Origin": "http://127.0.0.1:8787"},
                json={"q": "Tell me about Raj"},
            )
            assert response.status_code == 503

    asyncio.run(check())
