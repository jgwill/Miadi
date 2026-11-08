# Ref: jgwill/Miadi#265
"""
Audit Logger — append-only event trail for mode transitions and approval lifecycle.

Events are written to <state root>/audit/actions.ndjson (MIADI_HOME, else ~/.miadi/navigator) as newline-delimited JSON.
Each record contains: event type, timestamp, and event-specific payload.

Covered events (from 07-mode-and-safety.spec.md):
  mode.enabled           — controller mode enabled by human
  mode.disabled          — controller mode returned to observer
  mode.expired           — controller TTL elapsed; auto-downgraded
  proposal.created       — action proposed
  proposal.approved      — action approved by human
  proposal.rejected      — action rejected
  proposal.expired       — action TTL elapsed without decision
  proposal.executed      — action executed successfully
  proposal.failed        — action execution raised an error
"""

from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path

from tide_runtime.paths import get_config_dir
_AUDIT_FILE = "actions.ndjson"
_DAEMON_AUDIT_FILE = "daemon.ndjson"

# Commands containing these substrings are hashed rather than logged verbatim.
_SENSITIVE_PATTERNS = (
    "password", "secret", "token", "key", "auth", "credential",
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _should_redact(command: str) -> bool:
    lower = command.lower()
    return any(p in lower for p in _SENSITIVE_PATTERNS)


def _command_repr(command: str) -> str:
    """Return the command as-is unless it matches a redaction pattern."""
    if _should_redact(command):
        sha = hashlib.sha256(command.encode()).hexdigest()[:16]
        return f"<redacted sha256:{sha}>"
    return command


class AuditLogger:
    """
    Append-only event log for the Tide Runtime audit trail.

    Thread-safe for single-process use (appends under the GIL).
    """

    def __init__(self, audit_dir: Path | None = None) -> None:
        self._audit_dir = audit_dir or (get_config_dir() / "audit")
        self._audit_dir.mkdir(parents=True, exist_ok=True)
        # Protect audit directory (user-only read/write)
        try:
            os.chmod(self._audit_dir, 0o700)
        except OSError:
            pass

    def _append(self, filename: str, record: dict) -> None:
        """Append a JSON record to the named log file."""
        record.setdefault("timestamp", _now())
        path = self._audit_dir / filename
        try:
            with path.open("a") as fh:
                fh.write(json.dumps(record) + "\n")
        except OSError:
            pass  # Audit failures must not break primary flow

    def log_mode_enabled(self, *, via: str = "cli", ttl_minutes: int | None = None) -> None:
        """Log that controller mode was enabled by a human."""
        self._append(_AUDIT_FILE, {
            "event": "mode.enabled",
            "mode": "controller",
            "enabled_by": "local-user",
            "enabled_via": via,
            "ttl_minutes": ttl_minutes,
        })

    def log_mode_disabled(self, *, via: str = "cli", reason: str = "explicit") -> None:
        """Log that controller mode was disabled (returned to observer)."""
        self._append(_AUDIT_FILE, {
            "event": "mode.disabled",
            "mode": "observer",
            "disabled_via": via,
            "reason": reason,
        })

    def log_mode_expired(self) -> None:
        """Log that controller TTL elapsed and mode was auto-downgraded."""
        self._append(_AUDIT_FILE, {
            "event": "mode.expired",
            "mode": "observer",
        })

    def log_proposal_created(
        self,
        action_id: str,
        action_type: str,
        target_domain: str,
        terminal_id: str | None,
        command: str,
        requested_by: str = "local-user",
    ) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.created",
            "action_id": action_id,
            "action_type": action_type,
            "target_domain": target_domain,
            "terminal_id": terminal_id,
            "command": _command_repr(command),
        })

    def log_proposal_approved(
        self,
        action_id: str,
        target_domain: str,
        terminal_id: str | None,
        command: str,
        approved_via: str = "cli",
    ) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.approved",
            "action_id": action_id,
            "target_domain": target_domain,
            "terminal_id": terminal_id,
            "command_sha256": hashlib.sha256(command.encode()).hexdigest(),
            "approved_by": "local-user",
            "approved_via": approved_via,
        })

    def log_proposal_rejected(
        self,
        action_id: str,
        reason: str | None = None,
        rejected_via: str = "cli",
    ) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.rejected",
            "action_id": action_id,
            "reason": reason or "",
            "rejected_via": rejected_via,
        })

    def log_proposal_expired(self, action_id: str) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.expired",
            "action_id": action_id,
        })

    def log_proposal_executed(
        self,
        action_id: str,
        target_domain: str,
        terminal_id: str | None,
        command: str,
    ) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.executed",
            "action_id": action_id,
            "target_domain": target_domain,
            "terminal_id": terminal_id,
            "command_sha256": hashlib.sha256(command.encode()).hexdigest(),
        })

    def log_proposal_failed(
        self,
        action_id: str,
        error: str,
    ) -> None:
        self._append(_AUDIT_FILE, {
            "event": "proposal.failed",
            "action_id": action_id,
            "error": error,
        })

    def log_daemon_event(self, event: str, **kwargs: object) -> None:
        """Log a daemon lifecycle event (startup, stale-pid-cleanup, shutdown)."""
        self._append(_DAEMON_AUDIT_FILE, {"event": event, **kwargs})
