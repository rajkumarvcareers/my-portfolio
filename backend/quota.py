import asyncio
import time
from datetime import datetime, timezone
from threading import Lock


class Budget:
    """Single-process preview or shared AWS atomic counters. Never store user identifiers."""

    def __init__(self, table: str = ""):
        self.table = table
        self.counts = {}
        self.lock = Lock()

    async def reserve(self, now: int | None = None) -> bool:
        stamp = int(time.time()) if now is None else now
        day = datetime.fromtimestamp(stamp, timezone.utc).date().isoformat()
        slots = [(day + ":m" + str(stamp // 60), 8), (day, 50)]
        if self.table:
            return await asyncio.to_thread(self._transaction, slots, stamp)
        with self.lock:
            if any(self.counts.get(slot, 0) >= limit for slot, limit in slots):
                return False
            self.counts = {slot: self.counts.get(slot, 0) + 1 for slot, _ in slots}
        return True

    def _transaction(self, slots, stamp):
        import boto3
        from botocore.config import Config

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
                        ":expiry": {"N": str(stamp + 172800)},
                        ":one": {"N": "1"},
                        ":limit": {"N": str(limit)},
                    },
                }
            }
            for slot, limit in slots
        ]
        try:
            client.transact_write_items(TransactItems=writes)
        except client.exceptions.TransactionCanceledException:
            return False
        return True
