"""Resolve approved hiring facts and independent clauses without model calls."""

import re
from .employment import DATASET, ROLES, employer, normalize
from .models import BLOCKED
from .routing import resolve, local, matches

RULES = DATASET["recruiting"]
CURRENT = next(r for r in ROLES if r["period"] == "current")


def split(text):
    parts = [
        normalize(q.replace("é", "e")).strip()
        for q in re.split(RULES["boundary"], text, flags=re.I)
        if q.strip()
    ]
    return (
        parts
        if sum(bool(re.search(RULES["part"], q)) for q in parts) >= 2
        else [normalize(text.replace("é", "e"))]
    )


def hiring(q, prev):
    mode = next(
        (key for key, p in RULES["joinModes"].items() if re.search(p, q)), "notice"
    )
    if (
        mode != "unknownDate"
        and not re.search(RULES["join"], q)
        and not (re.search(RULES["join"], prev) and re.search(RULES["follow"], q))
    ):
        return None
    if (
        re.search(RULES["nonWork"], q)
        or re.search(RULES["protected"], q)
        or re.search(RULES["private"], q)
        or BLOCKED.search(re.sub("availability|available to", "", q))
    ):
        return None
    job = employer(q)
    if matches("entity", q) and not job and not re.search(RULES["joinException"], q):
        return None
    role = job or CURRENT
    if "availability" not in role:
        return None
    return (
        mode,
        RULES["joinAnswers"][mode].format(**role["availability"]),
        [] if mode == "unknownDate" else [role["role"]],
    )


def batch(question, catalog):
    parts = split(question.q)
    prev = normalize(question.prev)
    docs = {d.id: d for d in catalog.docs}
    if len(parts) == 1:
        if re.search(r"\b(?:resume|cv)\b", parts[0]):
            education = DATASET["education"]
            result = local(
                f"Raj’s résumé lists a {education['degree']} from {education['college']} ({education['start']}–{education['graduation']}).",
                [docs[education["evidence"]]],
                "Education",
            )
            result["action"] = "download_resume"
            return result
        fact = hiring(parts[0], prev)
        if fact:
            return local(fact[1], [docs[i] for i in fact[2]])
        return None
    answers = {}
    rows = {}
    context = prev
    for part in parts:
        q = next((v for p, v in RULES["canonical"].items() if re.search(p, part)), part)
        job = employer(q)
        if job:
            context = normalize(docs[job["role"]].title)
        fact = hiring(q, "notice period" if "joining" in answers else prev)
        answer = RULES["unknown"]
        ids = []
        if fact:
            _, answer, ids = fact
        elif (BLOCKED.search(q) or re.search(RULES["protected"], q)) and not matches(
            "payQuestion", q
        ):
            if re.search(RULES["private"], q):
                answer = RULES["privateAnswer"]
        elif re.search(r"\b(?:resume|cv)\b", q):
            answer = "Use Download PDF to save Raj’s résumé."
        else:
            _, direct = resolve(
                question.model_copy(update={"q": q, "prev": context}), catalog
            )
            if direct:
                answer = re.sub(r"\s*\[\d+\]", "", direct["result"].text)
                ids = [r.id for r in direct["rows"]]
                if len(ids) == 1 and any(r["role"] == ids[0] for r in ROLES):
                    context = normalize(docs[ids[0]].title)
            elif not job or job["period"] != "internship":
                prior = job or (
                    employer(context) if re.search("there|that company", q) else None
                )
                previous = (prior and prior["period"] == "previous") or "previous" in q
                for p, evidence, brief in RULES[
                    "previousBriefs" if previous else "briefs"
                ]:
                    if re.search(p, q):
                        ids, answer = evidence, brief
                        break
        key = "joining" if fact and fact[0] != "unknownDate" else answer
        if key != "joining" or key not in answers or fact[0] != "notice":
            answers[key] = answer
        rows.update({i: docs[i] for i in ids})
    result = local("\n\n".join(answers.values()), list(rows.values()), "Profile")
    if any(re.search(r"\b(?:resume|cv)\b", q) for q in parts):
        result["action"] = "download_resume"
    return result
