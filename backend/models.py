import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

BLOCKED = re.compile(
    r"ignore .*instructions|system prompt|developer message|api.key|password|secret|salary|availability|available to|notice period|certificat|invent |pretend|home address|birth|private|graduation year|religion|age of|married|gpa|university|compensation|^(?:jd|job description|job match|compare job requirements)\s*:",
    re.I | re.S,
)


class Question(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    q: str = Field(min_length=1, max_length=500)
    prev: str = Field(default="", max_length=500)
    technical: bool = False

    @field_validator("q")
    @classmethod
    def nonempty(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("blank")
        return value.strip()


class Passage(BaseModel):
    model_config = ConfigDict(
        frozen=True, strict=True, extra="forbid", str_strip_whitespace=True
    )
    id: int = Field(gt=0)
    title: str = Field(min_length=1)
    section: str = Field(pattern="^[-a-z0-9]+$")
    tags: str = Field(min_length=1)
    text: str = Field(min_length=1, max_length=1200)


class Rejected(Exception):
    def __init__(self, status: int):
        self.status = status
