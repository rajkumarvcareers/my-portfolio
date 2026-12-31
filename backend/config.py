from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "knowledge_base"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", ".dev.vars"), extra="ignore", populate_by_name=True
    )
    api_key: SecretStr | None = Field(
        None, validation_alias=AliasChoices("Chat-bot-api", "OPENAI_API_KEY")
    )
    secret_arn: str = ""
    openai_model: str = "gpt-6-luna"
    embedding_model: str = "text-embedding-3-small"
    retrieval: Literal["lexical", "hybrid"] = "lexical"
    allowed_origins: str = "https://rajkumarv.in,https://www.rajkumarv.in"
    timeout_ms: int = Field(22000, ge=500, le=25000)
    max_tokens: int = Field(380, ge=16, le=1000)
    temperature: float | None = Field(None, ge=0, le=2)
    quota_table: str = ""
    visitor_secret_id: str = ""

    @property
    def origins(self):
        return [
            origin.strip()
            for origin in self.allowed_origins.split(",")
            if origin.strip() and origin.strip() not in {"*", "null"}
        ]


@lru_cache(maxsize=1)
def aws_key(arn: str) -> str:
    import boto3
    from botocore.config import Config

    client = boto3.client(
        "secretsmanager",
        config=Config(connect_timeout=2, read_timeout=3, retries={"max_attempts": 0}),
    )
    return client.get_secret_value(SecretId=arn)["SecretString"].strip()
