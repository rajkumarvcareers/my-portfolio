import asyncio
import hmac
import os
import time
from contextvars import ContextVar
from datetime import UTC, datetime
from functools import lru_cache
from ipaddress import ip_address
from threading import Lock

from .models import Rejected

# Bound only for a request. Never include the address in graph state or logs.
gateway_address = ContextVar("gateway_address", default=None)


class Limited(Rejected):
    def __init__(self, delay, code):
        self.code = code
        super().__init__(429)
        self.delay = delay


@lru_cache(maxsize=2)
def _visitor_key(name, day):
    import boto3
    from botocore.config import Config

    client = boto3.client(
        "secretsmanager",
        config=Config(connect_timeout=2, read_timeout=3, retries={"max_attempts": 0}),
    )
    key = client.get_secret_value(SecretId=name)["SecretString"].strip().encode()
    if len(key) < 32:
        raise ValueError("Invalid quota configuration")
    return hmac.digest(key, day.encode(), "sha256")


class Budget:
    """Single-process preview or shared AWS atomic counters. Never store user identifiers."""

    def __init__(self, table: str = "", visitor_secret: str = ""):
        self.table = table
        self.visitor_secret = visitor_secret
        self.counts = {}
        self.lock = Lock()

    async def reserve(self, now: int | None = None, *, classify=False) -> bool:
        stamp = int(time.time()) if now is None else now
        day = datetime.fromtimestamp(stamp, UTC).date().isoformat()
        slots = [(day + ":m" + str(stamp // 60), 8), (day, 50)]
        if self.table:
            try:
                async with asyncio.timeout(9):
                    return await asyncio.to_thread(self._transaction, slots, stamp)
            except Limited:
                raise
            except Exception:  # noqa: BLE001 - keep infrastructure errors private
                # Never spend provider quota if storage or identity is unavailable.
                raise Rejected(503) from None
        if self.visitor_secret or os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
            raise Rejected(503)
        with self.lock:
            if any(self.counts.get(slot, 0) >= limit for slot, limit in slots):
                if classify:
                    daily = self.counts.get(day, 0) >= slots[1][1]
                    window = 86400 if daily else 60
                    raise Limited(
                        window - stamp % window,
                        "global_day" if daily else "global_minute",
                    )
                return False
            self.counts = {slot: self.counts.get(slot, 0) + 1 for slot, _ in slots}
        return True

    def _transaction(self, slots, stamp):
        import boto3
        from botocore.config import Config

        if self.visitor_secret:
            address = ip_address(gateway_address.get())
            day = slots[1][0]
            digest = hmac.digest(
                _visitor_key(self.visitor_secret, day), address.packed, "sha256"
            ).hex()
            slots += [
                ("v:" + digest + ":" + slot, limit)
                for (slot, _), limit in zip(slots, (3, 15), strict=True)
            ]
        elif os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
            raise Rejected(503)
        client = boto3.client(
            "dynamodb",
            config=Config(
                connect_timeout=2, read_timeout=3, retries={"max_attempts": 0}
            ),
        )
        writes = [
            {
                "Update": {
                    "TableName": self.table,
                    "Key": {"slot": {"S": slot}},
                    "UpdateExpression": "SET expires_at = :expiry ADD #n :one",
                    "ConditionExpression": "attribute_not_exists(#n) OR #n < :limit",
                    "ExpressionAttributeNames": {"#n": "requests"},
                    "ExpressionAttributeValues": {
                        ":expiry": {
                            "N": str(
                                stamp + 172800
                                if not slot.startswith("v:")
                                else (stamp // 86400 + 1) * 86400
                            )
                        },
                        ":one": {"N": "1"},
                        ":limit": {"N": str(limit)},
                    },
                }
            }
            for slot, limit in slots
        ]
        try:
            client.transact_write_items(TransactItems=writes)
        except client.exceptions.TransactionCanceledException as error:
            reasons = error.response.get("CancellationReasons", [])
            codes = [reason.get("Code") for reason in reasons]
            if len(codes) != len(slots) or any(
                code not in ("None", "ConditionalCheckFailed") for code in codes
            ):
                raise
            waits = [
                (window - stamp % window, window, i)
                for i, code in enumerate(codes)
                if code == "ConditionalCheckFailed"
                for window in (60 if i % 2 == 0 else 86400,)
            ]
            if not waits:
                raise
            delay, _, index = max(waits)
            raise Limited(
                delay,
                ("global_minute", "global_day", "visitor_minute", "visitor_day")[index],
            ) from None
        return True
