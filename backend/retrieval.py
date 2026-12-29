import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

import faiss
import numpy as np
from pydantic import TypeAdapter

from .config import DATA
from .models import Passage, Question

SKIP = set(
    "a the of to and his he him her about who what why does is did are has explain in it have how can tell me raj for do on with i you my your this that an show which used use work more please give was project projects".split()
)
FOLLOW = re.compile(
    r"^(and |what about |how about |tell me more|expand|more|how did (he|it)|how does (it|that))|\b(its|that system|that project|there)\b"
)
TOPICS = [
    (r"ticket|agentic|langgraph", "ticket-agent"),
    (r"conversational|reporting", "conversational-search"),
    (
        r"\brag\b|knowledge discovery|embedding|retrieval|3d|chunking|rerank",
        "knowledge-discovery",
    ),
]


def read_passages(path: Path = DATA / "portfolio.json") -> list[Passage]:
    docs = TypeAdapter(list[Passage]).validate_json(path.read_bytes())
    if not docs or len({d.id for d in docs}) != len(docs):
        raise ValueError("Empty corpus or duplicate IDs")
    return [d for d in docs if d.section != "contact"]


def fingerprint(docs: list[Passage]) -> str:
    return hashlib.sha256(TypeAdapter(list[Passage]).dump_json(docs)).hexdigest()


def terms(text: str):
    return Counter(
        word.removesuffix("s")
        for word in re.findall("[a-z0-9]+", text.lower())
        if word not in SKIP
    )


def topic(question: Question) -> str:
    text = question.q.lower()
    return text + " " + question.prev.lower() if FOLLOW.search(text) else text


class Vectors:
    """FAISS inner product over unit vectors gives cosine similarity."""

    def __init__(self, values):
        matrix = np.ascontiguousarray(values, dtype="float32")
        if matrix.ndim != 2 or not matrix.shape[1] or not np.isfinite(matrix).all():
            raise ValueError("Invalid vector matrix")
        faiss.normalize_L2(matrix)
        self.index = faiss.IndexFlatIP(matrix.shape[1])
        self.index.add(matrix)

    def rank(self, vector):
        query = np.ascontiguousarray([vector], dtype="float32")
        if query.shape != (1, self.index.d) or not np.isfinite(query).all():
            raise ValueError("Invalid query vector")
        faiss.normalize_L2(query)
        scores, indices = self.index.search(query, self.index.ntotal)
        return sorted(
            zip(indices[0].tolist(), scores[0].tolist()),
            key=lambda pair: (-pair[1], pair[0]),
        )


class Catalog:
    def __init__(self, docs: list[Passage]):
        self.docs = docs
        tokens = [terms(d.text + " " + d.tags) for d in docs]
        counts = Counter(word for row in tokens for word in row)
        self.weights = {
            word: (i, 1 + math.log((1 + len(docs)) / (1 + n)))
            for i, (word, n) in enumerate(counts.items())
        }
        self.lexical = Vectors([self.encode(row) for row in tokens])
        self.dense = None

    def load_dense(self, path: Path, model: str):
        data = json.loads(path.read_text())
        if (
            data["corpus"] != fingerprint(self.docs)
            or data["model"] != model
            or len(data["vectors"]) != len(self.docs)
        ):
            raise ValueError("Regenerate embeddings for this knowledge base and model")
        self.dense = Vectors(data["vectors"])

    def encode(self, counts):
        vector = np.zeros(len(self.weights), dtype="float32")
        for word, frequency in counts.items():
            if word in self.weights:
                i, idf = self.weights[word]
                vector[i] = (1 + math.log(frequency)) * idf
        return vector

    def candidates(self, question: Question) -> list[Passage]:
        q = question.q.lower()
        context = topic(question)
        docs = self.docs
        if re.search(
            r"\b(contact|linkedin|phone|email|resume|cv|github|repository|mobile|hire|reach)\b",
            q,
        ):
            return []
        if re.search(r"education|degree|b.tech|college", q):
            return [d for d in docs if d.section == "education"]
        if re.fullmatch(
            r"(hi|hey|hello|who is raj|tell me about raj|about raj|introduce raj|summary|professional summary|summarize raj)[ .!?]*",
            q,
        ) or re.search("professional background|overview of raj", q):
            return [d for d in docs if d.section == "about"]
        company = re.search("hcl|wipro|zytcode", context)
        section = next(
            (name for pattern, name in TOPICS if re.search(pattern, context)), None
        )
        if company:
            docs = [d for d in docs if company[0] in d.title.lower()]
        elif section:
            docs = [d for d in docs if d.section == section]
            context += (
                " implementation architecture"
                if re.search("architecture|pipeline|how|work|rag|3d", q)
                else " overview"
            )
            if "embedding" in q:
                context += " embedded chunks index"
            if "embedding model" in q:
                docs = [
                    d
                    for d in self.docs
                    if "embed" in d.text.lower() and d.section != "skills"
                ]
                context = "OpenAI Bedrock embeddings"
            if section == "ticket-agent":
                context += " LangGraph workflow shared state"
        elif match := re.search("experience (?:with|using|in) (.*)", q):
            context = match[1]
        elif re.search(
            "experience|career|employers|worked at|years|work history", q
        ) and not re.search(
            "aws|python|llm|generative|cloud|fastapi|docker|sql|ai ", q
        ):
            return [d for d in docs if d.tags.startswith("career")]
        elif re.search("projects|business problems|business impact", q):
            return [
                d
                for d in docs
                if d.tags.startswith("impact" if "business" in q else "overview")
            ]
        elif re.search("skills|toolkit|technical capabilities|speciali|tech stack", q):
            docs = [d for d in docs if d.section == "skills"]
            context += " skills generative ai python aws"
        if re.search("retriev|rerank", q):
            context += " BM25 dense reranking candidates"
        for pattern, extra, required in [
            (r"deploy\w*", "deploy github actions ecs", "deploy|shipped|ecs"),
            (r"evaluat\w*|ragas", "evaluation ragas", "ragas"),
            (
                "latency|scalability",
                "asynchronous caching performance",
                "caching|performance|latency",
            ),
            ("hallucinat", "guardrails validation", "guardrails"),
            ("reliab", "retry fallback", "retry|fallback"),
        ]:
            if re.search(pattern, q):
                context = re.sub(pattern, extra, context)
                if not section and not company:
                    docs = [
                        d
                        for d in docs
                        if d.section != "skills" and re.search(required, d.text, re.I)
                    ]
                break
        allowed = {d.id for d in docs}
        return [
            self.docs[i]
            for i, score in self.lexical.rank(self.encode(terms(context)))
            if score > 0.085 and self.docs[i].id in allowed
        ][:12]

    def fuse(
        self, candidates: list[Passage], query_vector: list[float]
    ) -> list[Passage]:
        # Keep semantic matches inside the server-selected intent and evidence set.
        order = {
            self.docs[i].id: rank
            for rank, (i, _) in enumerate(self.dense.rank(query_vector))
        }
        scores = {
            d.id: 1 / (20 + i) + 1 / (20 + order[d.id])
            for i, d in enumerate(candidates)
        }
        return sorted(candidates, key=lambda d: -scores[d.id])
