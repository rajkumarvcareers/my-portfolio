import asyncio
import json
import logging
import re
import time

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from .config import DATA, ROOT, Settings
from .employment import normalize
from .models import BLOCKED, Question, Rejected
from .openai_api import Provider
from .pipeline import compile_graph
from .quota import Budget, Limited, gateway_address
from .retrieval import Catalog, read_passages
from .routing import matches, resolve
from .recruiting import RULES, split, hiring, batch

HEADERS = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
}
log = logging.getLogger("raj.chat")
log.setLevel(logging.INFO)


async def parse(request: Request, settings: Settings) -> Question:
    origin = request.headers.get("origin")
    if (
        not origin
        or origin == "null"
        or origin not in settings.origins
        and origin != str(request.base_url).rstrip("/")
    ):
        raise Rejected(403)
    if (
        request.headers.get("content-type", "").split(";")[0].strip().lower()
        != "application/json"
    ):
        raise Rejected(415)
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 4096:
            raise Rejected(413)
        body.extend(chunk)
    try:
        question = Question.model_validate_json(body)
    except ValidationError:
        raise Rejected(400) from None
    if re.search(RULES["unsafe"], question.q, re.I | re.S) or BLOCKED.search(
        question.prev.strip()
    ):
        raise Rejected(422)
    if (
        BLOCKED.search(question.q)
        or re.search(RULES["protected"], normalize(question.q))
    ) and len(split(question.q)) == 1:
        q = normalize(question.q)
        if not matches("payQuestion", q) and not hiring(q, normalize(question.prev)):
            raise Rejected(422)
    return question


def create_app(settings: Settings, transport=None):
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    site.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["POST"],
        allow_headers=["Content-Type"],
        expose_headers=["Retry-After"],
    )
    catalog = Catalog(read_passages())
    if settings.retrieval == "hybrid":
        try:
            catalog.load_dense(DATA / "embeddings.json", settings.embedding_model)
        except (
            OSError,
            ValueError,
            KeyError,
            TypeError,
            RuntimeError,
            OverflowError,
            AttributeError,
        ):
            log.warning('{"event":"invalid_dense_index","fallback":"lexical"}')
    graph = compile_graph(
        catalog,
        Provider(settings, transport),
        Budget(settings.quota_table, settings.visitor_secret_id),
    )

    @site.get("/api/health")
    async def health():
        return {"ok": True}

    @site.post("/api/chat")
    async def chat(request: Request):
        start = time.monotonic()
        try:
            question = await parse(request, settings)
            event = request.scope.get("aws.event") or {}
            source = event.get("requestContext", {}).get("http", {}).get("sourceIp")
            token = gateway_address.set(source)
            try:
                async with asyncio.timeout(settings.timeout_ms / 1000):
                    direct = batch(question, catalog)
                    if not direct:
                        question, direct = resolve(question, catalog)
                    state = direct or await graph.ainvoke({"question": question})
            finally:
                gateway_address.reset(token)
            answer = state["result"]
            metrics = {
                "done": True,
                "model": answer.model,
                "ranking": state["ranking"],
                "retrieval_ms": state["retrieval_ms"],
                "ms": round((time.monotonic() - start) * 1000),
                "tokens": answer.tokens,
            }
            if state.get("action") == "download_resume":
                metrics["action"] = "download_resume"
            log.info(
                json.dumps(
                    {
                        "event": "chat",
                        "ranking": state["ranking"],
                        "retrieval_ms": state["retrieval_ms"],
                        "ms": metrics["ms"],
                        "tokens": answer.tokens,
                    }
                )
            )
            events = [
                {"ids": [row.id for row in state["rows"]]},
                {"delta": answer.text},
                metrics,
            ]
            return Response(
                "".join(json.dumps(item) + "\n" for item in events),
                headers=HEADERS,
                media_type="application/x-ndjson",
            )
        except Limited as error:
            headers = dict(HEADERS)
            if error.delay is not None:
                headers["Retry-After"] = str(error.delay)
            log.warning(json.dumps({"event": "chat_limited", "source": error.code}))
            return JSONResponse(
                {"error": {"code": error.code, "retry_after": error.delay}},
                status_code=429,
                headers=headers,
            )
        except Rejected as error:
            status = error.status
        except Exception:  # noqa: BLE001 - provider errors must never leak across this boundary
            status = 502
        if status >= 500:
            log.warning(json.dumps({"event": "chat_unavailable", "status": status}))
        return Response(status_code=status, headers=HEADERS)

    if (ROOT / "dist").is_dir():
        site.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
    return site


app = create_app(Settings())
