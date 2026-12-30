import asyncio
import logging
from typing import TypedDict
from time import perf_counter

from langgraph.graph import END, START, StateGraph

from .models import Passage, Question, Rejected
from .openai_api import Completion, Provider, check_citations
from .quota import Budget
from .retrieval import Catalog, Ranked, topic


class State(TypedDict, total=False):
    question: Question
    rows: list[Passage]
    ranking: str
    retrieval_ms: float
    result: Completion


def compile_graph(catalog: Catalog, provider: Provider, budget: Budget):
    async def retrieve(state: State):
        question = state["question"]
        start = perf_counter()
        rows = catalog.candidates(question)
        elapsed = perf_counter() - start
        if not rows:
            raise Rejected(422)
        settings = provider.settings
        if not settings.api_key and not settings.secret_arn:
            raise Rejected(503)
        if not await budget.reserve():
            raise Rejected(429)
        start = perf_counter()
        ranking = "FAISS lexical" if isinstance(rows, Ranked) else "Metadata"
        if (
            catalog.dense
            and isinstance(rows, Ranked)
            and len(rows.allowed) > 1
            and len(rows) > 1
        ):
            try:
                async with asyncio.timeout(4):
                    vector = (await provider.embed([topic(question)]))[0]
                    rows = catalog.fuse(rows, vector)
                    ranking = "FAISS hybrid"
            except Exception:
                logging.warning('{"event":"semantic_ranking_unavailable"}')
        return {
            "rows": rows[: 4 if question.technical else 3],
            "ranking": ranking,
            "retrieval_ms": round(1000 * (elapsed + perf_counter() - start), 3),
        }

    async def generate(state: State):
        return {"result": await provider.answer(state["question"], state["rows"])}

    def validate(state: State):
        check_citations(state["result"].text, state["rows"])
        return {}

    graph = StateGraph(State)
    graph.add_node("retrieve", retrieve)
    graph.add_node("generate", generate)
    graph.add_node("validate", validate)
    graph.add_edge(START, "retrieve")
    graph.add_edge("retrieve", "generate")
    graph.add_edge("generate", "validate")
    graph.add_edge("validate", END)
    return graph.compile()
