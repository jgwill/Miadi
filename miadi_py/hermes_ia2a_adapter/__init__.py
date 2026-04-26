"""
Hermes-side IA2A adapter prototype.

This is intentionally separate from the minimal Miadi receiver implementation.
It models the Hermes-specific seam:
- durable local SQLite storage
- outbound message construction
- polling-based inbound synchronization
- correlation of ack/task_result replies by reply_to + trace_id
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


PROTOCOL = "ia2a/0.1-alpha"
DEFAULT_CAPABILITIES = ["http-poll", "http-send"]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


@dataclass
class FastAPITestTransport:
    client: Any

    def post_message(self, envelope: Dict[str, Any]) -> Dict[str, Any]:
        response = self.client.post("/api/ia2a/message", json=envelope)
        response.raise_for_status()
        return response.json()

    def poll_messages(self, *, army_id: str, agent_id: str, inbox: str = "default") -> List[Dict[str, Any]]:
        response = self.client.get(
            "/api/ia2a/messages",
            params={"armyId": army_id, "agentId": agent_id, "inbox": inbox},
        )
        response.raise_for_status()
        payload = response.json()
        return payload.get("messages", [])


class HermesIA2AAdapter:
    def __init__(
        self,
        *,
        local_army_id: str,
        local_agent_id: str,
        db_path: str,
        transport: FastAPITestTransport,
        inbox: str = "default",
    ):
        self.local_army_id = local_army_id
        self.local_agent_id = local_agent_id
        self.transport = transport
        self.inbox = inbox
        self.conn = sqlite3.connect(db_path)
        self.conn.row_factory = sqlite3.Row
        self._init_db()

    def _init_db(self) -> None:
        self.conn.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                message_id TEXT PRIMARY KEY,
                direction TEXT NOT NULL,
                trace_id TEXT NOT NULL,
                reply_to TEXT,
                type TEXT NOT NULL,
                envelope_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_messages_reply_to ON messages(reply_to)"
        )
        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_messages_trace_id ON messages(trace_id)"
        )
        self.conn.commit()

    def close(self) -> None:
        self.conn.close()

    def _store_message(self, *, direction: str, envelope: Dict[str, Any]) -> bool:
        cursor = self.conn.execute(
            """
            INSERT OR IGNORE INTO messages (
                message_id, direction, trace_id, reply_to, type, envelope_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                envelope["message_id"],
                direction,
                envelope["trace_id"],
                envelope.get("reply_to"),
                envelope["type"],
                json.dumps(envelope, sort_keys=True),
                utc_now(),
            ),
        )
        self.conn.commit()
        return cursor.rowcount > 0

    def build_task_request(
        self,
        *,
        to_army_id: str,
        to_agent_id: str,
        payload: Dict[str, Any],
        trace_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        return {
            "protocol": PROTOCOL,
            "message_id": f"msg-{uuid.uuid4()}",
            "trace_id": trace_id or f"trace-{uuid.uuid4()}",
            "from": {
                "army_id": self.local_army_id,
                "agent_id": self.local_agent_id,
                "session_id": None,
            },
            "to": {
                "army_id": to_army_id,
                "agent_id": to_agent_id,
                "inbox": self.inbox,
            },
            "type": "task_request",
            "reply_to": None,
            "expects_ack": True,
            "timestamp": utc_now(),
            "payload": payload,
            "capabilities": list(DEFAULT_CAPABILITIES),
            "ttl_seconds": 86400,
        }

    def send_task_request(
        self,
        *,
        to_army_id: str,
        to_agent_id: str,
        payload: Dict[str, Any],
        trace_id: Optional[str] = None,
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        envelope = self.build_task_request(
            to_army_id=to_army_id,
            to_agent_id=to_agent_id,
            payload=payload,
            trace_id=trace_id,
        )
        self._store_message(direction="outbound", envelope=envelope)
        response = self.transport.post_message(envelope)
        return envelope, response

    def poll_inbox(self) -> List[Dict[str, Any]]:
        messages = self.transport.poll_messages(
            army_id=self.local_army_id,
            agent_id=self.local_agent_id,
            inbox=self.inbox,
        )
        new_messages: List[Dict[str, Any]] = []
        for message in messages:
            inserted = self._store_message(direction="inbound", envelope=message)
            if inserted:
                new_messages.append(message)
        new_messages.sort(key=lambda item: item.get("timestamp", ""))
        return new_messages

    def get_message(self, message_id: str) -> Optional[Dict[str, Any]]:
        row = self.conn.execute(
            "SELECT direction, envelope_json FROM messages WHERE message_id = ?",
            (message_id,),
        ).fetchone()
        if row is None:
            return None
        envelope = json.loads(row["envelope_json"])
        envelope["direction"] = row["direction"]
        return envelope

    def correlated_replies(self, original_message_id: str) -> List[Dict[str, Any]]:
        original = self.get_message(original_message_id)
        if original is None:
            return []
        rows = self.conn.execute(
            """
            SELECT direction, envelope_json
            FROM messages
            WHERE reply_to = ? AND trace_id = ?
            ORDER BY created_at ASC
            """,
            (original_message_id, original["trace_id"]),
        ).fetchall()
        correlated: List[Dict[str, Any]] = []
        for row in rows:
            envelope = json.loads(row["envelope_json"])
            envelope["direction"] = row["direction"]
            correlated.append(envelope)
        return correlated
