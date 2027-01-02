"""Resolve compact topic anchors before retrieval. Never trust client-supplied IDs."""

import re

from .employment import DATASET, PAT, ROLES, correct, employer, normalize
from .openai_api import Completion, check_citations
from .tenure import calculation

RULES = DATASET["routing"]


def matches(key, text):
    return re.search(RULES[key], text)


def local(text, rows, kind="Employment"):
    if rows:
        text += " " + " ".join(f"[{r.id}]" for r in rows)
        check_citations(text, rows)
    return {
        "result": Completion(text, None, None),
        "rows": rows,
        "ranking": kind,
        "retrieval_ms": None,
    }


def attribute(q):
    return next(
        (
            field
            for field, pattern in RULES["attributes"].items()
            if re.search(pattern, q)
        ),
        None,
    )


def resolve(question, catalog):
    raw = normalize(question.q)
    for pattern, answer in RULES["social"]:
        if re.fullmatch(pattern, raw):
            return question, local(answer, [], "Conversation")
    q = re.sub(RULES["prefix"], "", normalize(correct(question.q)[0]))
    prev = normalize(correct(question.prev)[0])
    jobs = {r.id: r for r in catalog.docs if any(j["role"] == r.id for j in ROLES)}
    job = employer(q)
    prior = employer(prev) or next(
        (
            r
            for r in ROLES
            if (r["period"] == "previous" and PAT["previous"].search(prev))
            or (
                r["period"] == "internship"
                and PAT["intern"].search(prev)
                and not PAT["tenure"].search(prev)
            )
        ),
        None,
    )
    if re.search(r"\b(?:mobile|phone|email|linkedin|contact|resume|cv)\b", q):
        return question, None
    if matches("academic", q) or attribute(q) == "education":
        row = next(d for d in catalog.docs if d.section == "education")
        _, subject, college, years, _ = row.text.split(" · ")
        answer = f"Raj earned a B.Tech in {subject} at {college} ({years})."
        return question, local(answer, [row], "Education")
    entity = matches("entity", q)
    if entity and (matches("job", q) or matches("notice", q)):
        name = entity[1]
        if not any(
            re.match(r"(?:" + r["alias"] + r")\b", name) for r in ROLES
        ) and not matches("excludeEntity", name):
            name = re.split(
                r" (?:as|in|from|during|before|after|for|and|or|last|since|on|with|using)\b",
                name,
            )[0][:60].title()
            names = ", ".join(d.title for d in jobs.values())
            return question, local(
                f"Raj’s profile does not list employment at {name}. His documented employers are {names}.",
                list(jobs.values()),
            )
    if matches("notice", q):
        role = job or next(r for r in ROLES if r["period"] == "current")
        row = jobs[role["role"]]
        period = matches("noticeField", row.text)
        answer = (
            f"Raj’s official notice period is {period[1]}."
            if period
            else "The notice period for that role is not documented."
        )
        return question, local(answer, [row])
    field = attribute(q)
    short = re.sub(r"\b(?:" + job["alias"] + r")\b", "employer", q) if job else q
    if (
        not field
        and matches("attributeFollow", short)
        and attribute(prev) in ("location", "city", "designation")
    ):
        field = attribute(prev)
    if field in RULES["unspecified"]:
        return question, local(RULES["unspecified"][field], [])
    if field == "skills":
        return question.model_copy(
            update={
                "q": "technical skills",
                "prev": "",
            }
        ), None
    if (
        field
        and not matches("payroll", q)
        and not matches("duration", q)
        and not PAT["tenure"].search(q)
    ):
        period = (
            "internship"
            if PAT["intern"].search(q)
            else "previous"
            if PAT["previous"].search(q)
            else "current"
            if matches("nowPlace", q)
            else "previous"
            if matches("pastPlace", q) and not prior
            else None
        )
        role = (
            job
            or next((r for r in ROLES if r["period"] == period), None)
            or prior
            or next(r for r in ROLES if r["period"] == "current")
        )
        row = jobs[role["role"]]
        title = row.text.split(" · ", 1)[0]
        location = DATASET["workplaces"][role["workplaceKey"]]
        city = location["city"]
        place = ", ".join([city, location["state"], location["country"]])
        answer = {
            "city": city + ".",
            "location": RULES["locationTemplates"][role["period"]].format(
                employer=row.title, place=place
            ),
            "designation": title + (" at " + row.title if job else "") + ".",
            "employer": row.title + ".",
        }
        return question, local(answer[field], [row])
    if matches("payQuestion", q) or (
        matches("payroll", q) and not PAT["tenure"].search(q)
    ):
        role = (
            job
            or (prior if re.search("there|that company", q) else None)
            or next(r for r in ROLES if r["period"] == "current")
        )
        row = jobs[role["role"]]
        payroll = matches("payrollField", row.text)
        if payroll and matches("payName", q):
            return question, local(payroll[1] + ".", [row])
        text = (
            f"Raj works at {row.title} and is on the payroll of {payroll[1]}."
            if payroll
            else f"Raj’s profile does not identify a separate payroll employer for {row.title}."
        )
        if re.search("role|designation", q):
            text += " His role is " + row.text.split(" · ")[0] + "."
        return question, local(text, [row])
    calc = (
        PAT["tenure"].search(prev)
        or matches("duration", prev)
        or ("intern" in prev and (matches("omit", prev) or matches("add", prev)))
    )
    short = (
        re.sub(r"\b(?:" + job["alias"] + r")\b", "employer", q).replace(
            " technologies", ""
        )
        if job
        else q
    )
    omit, add = matches("omit", q), matches("add", q)
    if (
        (
            PAT["tenure"].search(q)
            or matches("duration", q)
            or calc
            and matches("follow", short)
            or (omit or add)
            and (
                "intern" in q
                or calc
                and re.search(r"\b(it|that|internship|full time)\b", q)
            )
        )
        and not matches("tech", q)
        and not re.search(r"\d\s*%", question.q)
    ):
        single = (
            job
            or (prior if re.search("there|that company", q) else None)
            or next(
                (
                    r
                    for r in ROLES
                    if r["period"] in ("current", "previous") and r["period"] in q
                ),
                None,
            )
        )
        mode = (
            "full_time"
            if omit
            else "internship"
            if not add and "intern" in q and not re.search("overall|total", q)
            else "all"
        )
        rows = [jobs[single["role"]]] if single else list(jobs.values())
        return question, calculation(rows, mode)
    if matches("role", q) and (job or prior or "there" in q):
        role = job or prior
        if not role:
            return question, local(
                "Which employer do you mean — "
                + ", ".join(d.title for d in jobs.values())
                + "?",
                [],
            )
        row = jobs[role["role"]]
        return question, local(
            f"At {row.title}, Raj {'works' if role['period'] == 'current' else 'worked'} as {row.text.split(' · ')[0]}.",
            [row],
        )
    if matches("prefix", raw):
        question = question.model_copy(update={"q": q})
    return question, None
