"""Month-level calendar arithmetic for callers that access FastAPI directly."""

from datetime import UTC, date, datetime

from .employment import PAT, ROLES, correct, normalize
from .models import Rejected
from .openai_api import Completion, check_citations

MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
]


def ordinal(value):
    month, year = value.split()
    return int(year) * 12 + MONTHS.index(month)


def spans(rows, today: date):
    limit = today.year * 12 + today.month - 1
    full, intern = set(), set()
    for row in rows:
        title, dates, *_ = row.text.split(" · ")
        start, end = dates.split(" — ")
        stop = limit if end == "Present" else min(limit, ordinal(end))
        target = intern if "intern" in title.lower() else full
        target.update(range(ordinal(start), stop + 1))
    return full, intern


def duration(months):
    y, m = divmod(months, 12)
    return (
        " and ".join(
            f"{n} {u}{'s' if n != 1 else ''}"
            for n, u in ((y, "year"), (m, "month"))
            if n
        )
        or "0 months"
    )


def calculation(question, catalog):
    q = normalize(correct(question.q)[0])
    if not PAT["tenure"].search(q):
        return None
    rows = catalog.candidates(question)
    if not rows or any(r.id not in {x["role"] for x in ROLES} for r in rows):
        raise Rejected(422)
    full, intern = spans(rows, datetime.now(UTC).date())
    total = full | intern
    if not total:
        raise Rejected(422)
    since = datetime(min(total) // 12, min(total) % 12 + 1, 1).strftime("%B %Y")
    if len(rows) == 1:
        text = f"Raj’s time at {rows[0].title} spans about {duration(len(total))} from {since}."
    elif any(term in q for term in ("full time", "without", "exclud")):
        text = f"Raj has about {duration(len(full))} of full-time experience, excluding his internship."
    elif "intern" in q and "includ" not in q and "total" not in q:
        text = f"Raj’s internship spanned {duration(len(intern))}."
    else:
        scale = (
            f"{len(total) // 12}+ years"
            if len(total) >= 24 and len(total) % 12
            else duration(len(total))
        )
        text = f"Raj has {scale} of hands-on experience since {since}, including {duration(len(intern))} as an intern and about {duration(len(full))} of full-time work."
    text += " " + " ".join(f"[{r.id}]" for r in rows)
    check_citations(text, rows)
    return {
        "result": Completion(text, None, None),
        "rows": rows,
        "ranking": "Calendar",
        "retrieval_ms": None,
    }
