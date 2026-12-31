"""Route canonical topics to server-owned evidence. The client never supplies IDs."""

import json
import re
import unicodedata

from .config import DATA

DATASET = json.loads((DATA / "employment.json").read_text())
PAT = {k: re.compile(v) for k, v in DATASET["patterns"].items()}
ROLES = DATASET["roles"]
PROJECTS = DATASET["projects"]
WORDS = set(DATASET["lexicon"] + DATASET["short"] + DATASET["preserve"])


def near(a, b):
    if len(a) < len(b):
        return near(b, a)
    if len(a) > len(b) + 1:
        return False
    i = next((i for i, c in enumerate(b) if a[i] != c), len(b))
    if len(a) != len(b):
        return a[i + 1 :] == b[i:]
    return (
        a[i + 1 :] == b[i + 1 :]
        or a[i : i + 2] == b[i : i + 2][::-1]
        and a[i + 2 :] == b[i + 2 :]
    )


def correct(text):
    ambiguous = False

    def fix(m):
        nonlocal ambiguous
        word = m[0]
        if word in WORDS:
            return word
        pool = (
            DATASET["lexicon"]
            if len(word) >= 5
            else [t for t in DATASET["short"] if sorted(t) == sorted(word)]
            if len(word) == 3
            else []
        )
        options = [t for t in pool if near(word, t)]
        if len(options) > 1:
            ambiguous = True
        return options[0] if len(options) == 1 else word

    s = re.sub(r"\b[a-z]+\b", fix, unicodedata.normalize("NFKC", text).lower())
    return s, ambiguous


def normalize(text):
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def employer(text):
    return next(
        (r for r in ROLES if re.search(r"\b(" + r["alias"] + r")\b", text)), None
    )


def project(text):
    return next((p for p in PROJECTS if re.search(p["mention"], text)), None)


def technology(text):
    return next((t for t in DATASET["topics"] if re.search(t[1], text)), None)


def employment(question):
    q, ambiguous = correct(question.q)
    q = re.sub(r"\b(hcl|wipro) technologies\b", r"\1", normalize(q))
    prior = normalize(question.prev)

    def has(k):
        return PAT[k].search(q)

    if re.search(r"\d\s*%", question.q):
        return []
    if ambiguous or any(has(k) for k in ("scope", "unknown", "outside", "private")):
        return []
    explicit = employer(q.replace("before hcl", ""))
    if has("tenure") and technology(q):
        return []
    if has("tenure"):
        return [explicit["role"]] if explicit else [r["role"] for r in ROLES]
    period = next(
        (
            i
            for k, i in (
                ("intern", "internship"),
                ("previous", "previous"),
                ("current", "current"),
            )
            if has(k)
        ),
        None,
    )
    tech = technology(q)
    carry = (
        not period
        and not explicit
        and has("projectFollow")
        and not re.search(r"\b(switch|instead|different|another|new topic)\b", q)
    )
    p = project(q) or (
        project(prior)
        if carry and (not tech or re.search(r"\b(it|its|this|that|there)\b", q))
        else None
    )
    if p:
        owner = next(r for r in ROLES if p["overview"] in r["projects"])
        if (explicit and explicit != owner) or (period and owner["period"] != period):
            return []
        if explicit and has("ownership"):
            return [explicit["role"], p["overview"]]
        if has("impact"):
            return [p["impact"], p["overview"]]
        if re.search("challenge|problem|difficult", q):
            return [p["challenge"], p["technical"][0], p["impact"]]
        if re.search("stack|technologies|frameworks", q):
            return [p["stack"], *p["technical"]]
        if has("simple"):
            return [p["overview"], p["impact"]]
        return next(
            (ids for pattern, ids in p["facets"].items() if re.search(pattern, q)),
            p["technical"]
            if has("technical") or has("follow")
            else [p["overview"], *p["technical"]],
        )
    if has("intro") and not tech and not period and not explicit:
        return [1]
    ref = project(prior)
    active = employer(prior) or next(
        (r for r in ROLES if ref and ref["overview"] in r["projects"]), None
    )
    role = (
        explicit
        or next((r for r in ROLES if r["period"] == period), None)
        or (active if has("follow") or has("duty") or has("stack") else None)
    )
    if has("impact"):
        return [
            p["impact"]
            for p in PROJECTS
            if not role or p["overview"] in role["projects"]
        ] or role["duties"]
    if has("job") and not role and not tech and not has("duty"):
        return [r["role"] for r in ROLES]
    if not role and has("duty") and re.search(r"\b(there|that company)\b", q):
        return []
    if role or has("duty") or (has("current") and has("work")):
        role = role or ROLES[0]
        if has("project"):
            return [role["role"], *role["projects"]]
        if tech and not has("duty"):
            allowed = set(role["duties"])
            for proj in PROJECTS:
                if proj["overview"] in role["projects"]:
                    allowed.update(proj["records"])
            return [i for i in tech[2] if i in allowed]
        return [role["role"], *role["stack" if has("stack") else "duties"]]
    if re.search(r"\bprojects\b", q) and not tech:
        return [p["overview"] for p in PROJECTS]
    if tech and not re.search("skills|toolkit", q):
        return tech[2]
    if has("follow") and technology(prior) and not has("named"):
        return technology(prior)[2]
    if has("ambiguous") and not has("named") and not has("job"):
        return []
