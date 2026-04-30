# Ref: jgwill/Miadi#265
"""
Approval Queue — R5 of Hermes Navigator.

Proposed terminal actions are queued, reviewed, and approved before execution.
Backed by SQLite for persistence across daemon restarts.
"""

from __future__ import annotations

import json
import shlex
import subprocess
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import AsyncGenerator

import aiosqlite

from hermes_navigator.audit import AuditLogger
from hermes_navigator.models import ProposedAction

_DEFAULT_DB = Path.home() / ".hermes" / "sessions.db"

_SCHEMA = """
CREATE TABLE IF NOT EXISTS approval_queue (
    id               TEXT PRIMARY KEY,
    description      TEXT NOT NULL,
    action_type      TEXT NOT NULL DEFAULT 'focus',
    target_universe  TEXT NOT NULL DEFAULT '',
    terminal_id      TEXT,
    command          TEXT NOT NULL,
    requested_by     TEXT NOT NULL DEFAULT 'local-user',
    status           TEXT NOT NULL DEFAULT 'pending',
    created_at       TEXT NOT NULL,
    resolved_at      TEXT,
    expires_at       TEXT,
    rejection_reason TEXT
);
"""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_action(row: aiosqlite.Row) -> ProposedAction:
    return ProposedAction(
        id=row["id"],
        description=row["description"],
        action_type=row["action_type"] if "action_type" in row.keys() else "focus",
        target_universe=row["target_universe"],
        terminal_id=row["terminal_id"],
        command=row["command"],
        requested_by=row["requested_by"] if "requested_by" in row.keys() else "local-user",
        status=row["status"],
        created_at=row["created_at"],
        resolved_at=row["resolved_at"],
        expires_at=row["expires_at"] if "expires_at" in row.keys() else None,
        rejection_reason=row["rejection_reason"],
    )


class ApprovalQueue:
    """
    Manages proposed actions awaiting user review before terminal execution.
    """

    def __init__(self, db_path: Path | None = None, audit_logger: AuditLogger | None = None) -> None:
        self._db_path = db_path or _DEFAULT_DB
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._audit = audit_logger or AuditLogger()

    @asynccontextmanager
    async def _get_conn(self) -> AsyncGenerator[aiosqlite.Connection, None]:
        """Open, configure, and yield a connection; auto-close on exit."""
        async with aiosqlite.connect(self._db_path) as conn:
            conn.row_factory = aiosqlite.Row
            await conn.executescript(_SCHEMA)
            await conn.commit()
            yield conn

    async def propose(self, action: ProposedAction) -> str:
        """Add an action to the approval queue. Returns the action_id."""
        if not action.id:
            action.id = str(uuid.uuid4())

        async with self._get_conn() as conn:
            await conn.execute(
                """
                INSERT INTO approval_queue
                    (id, description, action_type, target_universe, terminal_id, command,
                     requested_by, status, created_at, resolved_at, expires_at, rejection_reason)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL, ?, NULL)
                """,
                (
                    action.id,
                    action.description,
                    action.action_type,
                    action.target_universe,
                    action.terminal_id,
                    action.command,
                    action.requested_by,
                    action.created_at or _now(),
                    action.expires_at,
                ),
            )
            await conn.commit()

        self._audit.log_proposal_created(
            action_id=action.id,
            action_type=action.action_type,
            target_universe=action.target_universe,
            terminal_id=action.terminal_id,
            command=action.command,
            requested_by=action.requested_by,
        )
        return action.id

    async def approve(self, action_id: str) -> None:
        """Approve a pending action and execute it. Records failure if execution raises."""
        async with self._get_conn() as conn:
            async with conn.execute(
                "SELECT * FROM approval_queue WHERE id = ? AND status = 'pending'",
                (action_id,),
            ) as cur:
                row = await cur.fetchone()

            if not row:
                raise ValueError(f"No pending action found with id={action_id!r}")

            action = _row_to_action(row)
            self._audit.log_proposal_approved(
                action_id=action_id,
                target_universe=action.target_universe,
                terminal_id=action.terminal_id,
                command=action.command,
            )
            try:
                self.execute_approved(action)
            except Exception as exc:
                await conn.execute(
                    """UPDATE approval_queue
                       SET status = 'failed', resolved_at = ?, rejection_reason = ?
                       WHERE id = ?""",
                    (_now(), str(exc), action_id),
                )
                await conn.commit()
                self._audit.log_proposal_failed(action_id=action_id, error=str(exc))
                raise

            await conn.execute(
                "UPDATE approval_queue SET status = 'executed', resolved_at = ? WHERE id = ?",
                (_now(), action_id),
            )
            await conn.commit()
            self._audit.log_proposal_executed(
                action_id=action_id,
                target_universe=action.target_universe,
                terminal_id=action.terminal_id,
                command=action.command,
            )

    async def reject(self, action_id: str, reason: str | None = None) -> None:
        """Reject a pending action."""
        async with self._get_conn() as conn:
            await conn.execute(
                """
                UPDATE approval_queue
                SET status = 'rejected', resolved_at = ?, rejection_reason = ?
                WHERE id = ? AND status = 'pending'
                """,
                (_now(), reason or "", action_id),
            )
            await conn.commit()

        self._audit.log_proposal_rejected(action_id=action_id, reason=reason)

    async def list_pending(self) -> list[ProposedAction]:
        """Return all pending actions, ordered by created_at."""
        async with self._get_conn() as conn:
            async with conn.execute(
                "SELECT * FROM approval_queue WHERE status = 'pending' ORDER BY created_at"
            ) as cur:
                rows = await cur.fetchall()
        return [_row_to_action(r) for r in rows]

    def execute_approved(self, action: ProposedAction) -> None:
        """
        Execute an approved action in the target terminal.

        Commands reach this method only after explicit user approval via the
        `approve` coroutine. The approval UI (CLI or Telegram) always displays
        the full command string before the user confirms, so the user has
        reviewed the exact bytes that will be executed.

        If terminal_id is set, sends the command to that tmux pane via
        `tmux send-keys` (no shell expansion — the string is sent verbatim as
        keystrokes). Otherwise runs via shlex.split (no shell=True).
        """
        if action.terminal_id:
            try:
                # Send command text verbatim (no shell expansion) then Enter as a
                # separate key press. Two-call approach is required because tmux
                # send-keys treats each CLI argument as a key name, not literal text.
                subprocess.run(
                    ["tmux", "send-keys", "-l", "-t", action.terminal_id,
                     action.command],
                    check=True,
                    capture_output=True,
                    timeout=10,
                )
                subprocess.run(
                    ["tmux", "send-keys", "-t", action.terminal_id, "C-m"],
                    check=True,
                    capture_output=True,
                    timeout=10,
                )
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired,
                    FileNotFoundError, OSError) as exc:
                raise RuntimeError(f"Failed to send command to pane {action.terminal_id}: {exc}") from exc
        else:
            subprocess.run(
                shlex.split(action.command),
                check=True,
                timeout=30,
            )
