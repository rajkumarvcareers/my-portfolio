"""Shared routing vocabulary and stable evidence IDs. No supplied evidence from clients."""

import json
import re
import unicodedata

from .config import DATA

DATASET = json.loads((DATA / "employment.json").read_text())
PAT = {k: re.compile(v) for k, v in DATASET["patterns"].items()}
ROLES = DATASET["roles"]


def normalize(text):
    return re.sub(
        r"[^a-z0-9]+", " ", unicodedata.normalize("NFKC", text).lower()
    ).strip()


def employer(text):
    return next(
        (r for r in ROLES if re.search(r"\b(" + r["alias"] + r")\b", text)), None
    )


def employment(question):
    q, prior = (
        re.sub(r"\b(hcl|wipro) technologies\b", r"\1", normalize(question.q)),
        normalize(question.prev),
    )

    def has(key, text=q):
        return PAT[key].search(text)

    if has("scope"):
        return []
    explicit = employer(q)
    follow = has("follow") or has("duty") or has("stack")
    anchor = (
        prior
        if not explicit and not has("current") and not has("previous") and follow
        else ""
    )
    period = (
        "internship" if has("intern") else "previous" if has("previous") else "current"
    )
    role = (
        explicit or employer(anchor) or next(r for r in ROLES if r["period"] == period)
    )
    if (
        not explicit
        and not has("named")
        and not has("current")
        and not has("previous")
        and (has("ambiguous") or has("follow"))
        and has("named", prior)
    ):
        return None
    if (
        explicit
        or has("intern")
        or has("duty")
        or has("previous")
        or (has("current") and has("work"))
        or (anchor and (employer(anchor) or has("duty", anchor)))
    ):
        kind = "projects" if has("project") else "stack" if has("stack") else "duties"
        return [role["role"], *role[kind]]
    if has("ambiguous") and not has("named") and not re.search(r"\bprojects\b", q):
        return []
    return None
