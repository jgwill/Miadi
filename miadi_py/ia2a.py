"""
Minimal Inter-Army A2A runtime helpers for alpha receiver readiness.

This module keeps the contract narrow:
- accept IA2A messages with message_id idempotency
- expose queued messages by army/agent/inbox
- build explicit ack and handoff_error messages
- provide a tiny task_result helper for local runtime bootstrapping
"""

from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from threading import RLock
from typing import Any, Dict, List, Optional
import uuid


SUPPORTED_TYPES = {
    "greeting",
    "capability_declaration",
    "task_request",
    "task_result",
    "ack",
    "handoff_error",
}


class IA2AInboxStore:
    def __init__(self, local_army_id: str):
        self.local_army_id = local_army_id
        self._messages: Dict[str, Dict[str, Any]] = {}
        self._lock = RLock()

    def accept_message(self, envelope: Dict[str, Any]) -> Dict[str, Any]:
        message_id = envelope["message_id"]
        with self._lock:
            if message_id in self._messages:
                existing = deepcopy(self._messages[message_id])
                return {
                    "ok": True,
                    "accepted": True,
                    "duplicate": True,
                    "message_id": message_id,
                    "receiver_message_id": existing["message_id"],
                    "status": existing["state"],
                    "message": existing,
                }

            stored = deepcopy(envelope)
            stored.setdefault("protocol", "ia2a/0.1-alpha")
            stored.setdefault("payload", {})
            stored.setdefault("capabilities", [])
            stored.setdefault("reply_to", None)
            stored.setdefault("expects_ack", False)
            stored.setdefault("ttl_seconds", 86400)
            stored.setdefault("timestamp", utc_now())
            stored["state"] = "queued"
            self._messages[message_id] = stored
            return {
                "ok": True,
                "accepted": True,
                "duplicate": False,
                "message_id": message_id,
                "receiver_message_id": message_id,
                "status": "queued",
                "message": deepcopy(stored),
            }

    def get_messages(
        self,
        army_id: str,
        agent_id: Optional[str] = None,
        inbox: str = "default",
        states: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        wanted_states = set(states or ["queued"])
        matches: List[Dict[str, Any]] = []
        with self._lock:
            for message in self._messages.values():
                recipient = message.get("to", {})
                if recipient.get("army_id") != army_id:
                    continue
                if recipient.get("inbox", "default") != inbox:
                    continue
                if agent_id and recipient.get("agent_id") != agent_id:
                    continue
                if message.get("state") not in wanted_states:
                    continue
                matches.append(deepcopy(message))
        matches.sort(key=lambda item: item.get("timestamp", ""))
        return matches

    def get_message(self, message_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            message = self._messages.get(message_id)
            return deepcopy(message) if message else None

    def mark_state(self, message_id: str, state: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            if message_id not in self._messages:
                return None
            self._messages[message_id]["state"] = state
            return deepcopy(self._messages[message_id])

    def transition_state(
        self,
        message_id: str,
        *,
        allowed_from: List[str],
        new_state: str,
    ) -> Optional[Dict[str, Any]]:
        with self._lock:
            current = self._messages.get(message_id)
            if not current:
                return None
            previous_state = current.get("state")
            if previous_state in set(allowed_from):
                current["state"] = new_state
            snapshot = deepcopy(current)
            snapshot["previous_state"] = previous_state
            return snapshot


DEFAULT_ARMY_ID = "iris-army-alpha"
store = IA2AInboxStore(local_army_id=DEFAULT_ARMY_ID)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def validate_envelope(envelope: Dict[str, Any], *, local_army_id: Optional[str] = None) -> None:
    required = ["protocol", "message_id", "trace_id", "from", "to", "type"]
    missing = [field for field in required if field not in envelope or envelope[field] in (None, "")]
    if missing:
        raise ValueError(f"Missing required fields: {', '.join(missing)}")

    if envelope["protocol"] != "ia2a/0.1-alpha":
        raise ValueError("Unsupported protocol")

    sender = envelope.get("from") or {}
    recipient = envelope.get("to") or {}
    if not sender.get("army_id") or not sender.get("agent_id"):
        raise ValueError("Envelope.from must include army_id and agent_id")
    if not recipient.get("army_id"):
        raise ValueError("Envelope.to must include army_id")

    if local_army_id and recipient.get("army_id") != local_army_id:
        raise ValueError("unknown_army")


def message_reply_target(original: Dict[str, Any], *, from_army_id: str, from_agent_id: str) -> Dict[str, Any]:
    original_sender = original["from"]
    original_recipient = original.get("to", {})
    return {
        "protocol": original.get("protocol", "ia2a/0.1-alpha"),
        "trace_id": original["trace_id"],
        "from": {
            "army_id": from_army_id,
            "agent_id": from_agent_id,
            "session_id": None,
        },
        "to": {
            "army_id": original_sender["army_id"],
            "agent_id": original_sender.get("agent_id"),
            "role": original_sender.get("role"),
            "inbox": original_sender.get("inbox", "default"),
        },
        "reply_to": original["message_id"],
        "expects_ack": False,
        "timestamp": utc_now(),
        "capabilities": ["http-poll", "http-send"],
        "ttl_seconds": original.get("ttl_seconds", 86400),
        "context": {
            "original_to": original_recipient,
        },
    }


def build_ack_message(original: Dict[str, Any], *, from_army_id: str, from_agent_id: str) -> Dict[str, Any]:
    base = message_reply_target(original, from_army_id=from_army_id, from_agent_id=from_agent_id)
    base.update(
        {
            "message_id": f"ack-{uuid.uuid4()}",
            "type": "ack",
            "payload": {
                "acked_message_id": original["message_id"],
                "status": "claimed",
            },
        }
    )
    return base


def build_handoff_error_message(
    original: Dict[str, Any],
    *,
    from_army_id: str,
    from_agent_id: str,
    code: str,
    message: str,
    retryable: bool,
) -> Dict[str, Any]:
    base = message_reply_target(original, from_army_id=from_army_id, from_agent_id=from_agent_id)
    base.update(
        {
            "message_id": f"handoff-error-{uuid.uuid4()}",
            "type": "handoff_error",
            "payload": {
                "code": code,
                "message": message,
                "retryable": retryable,
            },
        }
    )
    return base


def build_task_result_message(
    original: Dict[str, Any],
    *,
    from_army_id: str,
    from_agent_id: str,
    result_payload: Dict[str, Any],
) -> Dict[str, Any]:
    base = message_reply_target(original, from_army_id=from_army_id, from_agent_id=from_agent_id)
    base.update(
        {
            "message_id": f"task-result-{uuid.uuid4()}",
            "type": "task_result",
            "payload": result_payload,
        }
    )
    return base


def bootstrap_process_message(
    original: Dict[str, Any], *, from_army_id: str, from_agent_id: str
) -> List[Dict[str, Any]]:
    """
    Minimal local processing used to prove the receiver is alive.
    - greeting / capability_declaration => ack
    - task_request => ack + task_result
    - unsupported type => handoff_error
    """
    msg_type = original["type"]
    if msg_type in {"greeting", "capability_declaration"}:
        return [build_ack_message(original, from_army_id=from_army_id, from_agent_id=from_agent_id)]
    if msg_type == "task_request":
        return [
            build_ack_message(original, from_army_id=from_army_id, from_agent_id=from_agent_id),
            build_task_result_message(
                original,
                from_army_id=from_army_id,
                from_agent_id=from_agent_id,
                result_payload={
                    "status": "accepted_for_local_runtime",
                    "handled_by": {
                        "army_id": from_army_id,
                        "agent_id": from_agent_id,
                    },
                    "received_payload": deepcopy(original.get("payload", {})),
                },
            ),
        ]
    if msg_type in {"ack", "task_result", "handoff_error"}:
        return []
    return [
        build_handoff_error_message(
            original,
            from_army_id=from_army_id,
            from_agent_id=from_agent_id,
            code="unsupported_message_type",
            message=f"Receiver does not implement {msg_type}",
            retryable=False,
        )
    ]
