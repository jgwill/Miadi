# Ref: jgwill/Miadi#265
"""
Session Store — R7 of Hermes Navigator.

Named, persistent sessions with SQLite backend.
Compatible with launch-contract continuation_payload format.
"""

from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import AsyncGenerator

import aiosqlite

from hermes_navigator.models import NamedSession
from hermes_navigator.paths import get_config_dir

_SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    created_at      TEXT NOT NULL,
    last_active     TEXT NOT NULL,
    channel_history TEXT NOT NULL DEFAULT '[]',
    context_refs    TEXT NOT NULL DEFAULT '[]',
    continuation    TEXT NOT NULL DEFAULT '{}',
    status          TEXT NOT NULL DEFAULT 'active'
);
CREATE INDEX IF NOT EXISTS idx_sessions_name ON sessions(name);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_name_active
    ON sessions(name) WHERE status = 'active';
"""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_session(row: aiosqlite.Row) -> NamedSession:
    return NamedSession(
        session_id=row["id"],
        name=row["name"],
        created_at=row["created_at"],
        last_active=row["last_active"],
        channel_history=json.loads(row["channel_history"]),
        context_refs=json.loads(row["context_refs"]),
        continuation=json.loads(row["continuation"]),
        status=row["status"],
    )


class SessionStore:
    """
    SQLite-backed session store for named cross-channel sessions.
    All methods are async.
    """

    def __init__(self, db_path: Path | None = None) -> None:
        self._db_path = db_path or (get_config_dir() / "sessions.db")
        self._db_path.parent.mkdir(parents=True, exist_ok=True)

    @asynccontextmanager
    async def _get_conn(self) -> AsyncGenerator[aiosqlite.Connection, None]:
        """Open, configure, and yield a connection; auto-close on exit."""
        async with aiosqlite.connect(self._db_path) as conn:
            conn.row_factory = aiosqlite.Row
            await conn.executescript(_SCHEMA)
            await conn.commit()
            yield conn

    async def create_session(self, name: str) -> NamedSession:
        """
        Create a new named session.
        Raises ValueError if an active session with this name already exists.
        """
        now = _now()
        session = NamedSession(
            session_id=str(uuid.uuid4()),
            name=name,
            created_at=now,
            last_active=now,
            channel_history=[],
            context_refs=[],
            continuation={},
            status="active",
        )

        async with self._get_conn() as conn:
            # Check for existing active session
            async with conn.execute(
                "SELECT id FROM sessions WHERE name = ? AND status = 'active'", (name,)
            ) as cur:
                existing = await cur.fetchone()
            if existing:
                raise ValueError(f"Active session named {name!r} already exists.")

            await conn.execute(
                """
                INSERT INTO sessions (id, name, created_at, last_active,
                    channel_history, context_refs, continuation, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    session.session_id,
                    session.name,
                    session.created_at,
                    session.last_active,
                    json.dumps(session.channel_history),
                    json.dumps(session.context_refs),
                    json.dumps(session.continuation),
                    session.status,
                ),
            )
            await conn.commit()

        return session

    async def resume_session(
        self, name: str, channel: str = "desktop"
    ) -> NamedSession | None:
        """
        Load a named session. Updates last_active and appends channel to history.
        Returns None if not found.
        """
        async with self._get_conn() as conn:
            async with conn.execute(
                "SELECT * FROM sessions WHERE name = ? AND status = 'active'", (name,)
            ) as cur:
                row = await cur.fetchone()

            if not row:
                return None

            session = _row_to_session(row)
            session.last_active = _now()
            session.channel_history.append(channel)

            await conn.execute(
                "UPDATE sessions SET last_active = ?, channel_history = ? WHERE id = ?",
                (
                    session.last_active,
                    json.dumps(session.channel_history),
                    session.session_id,
                ),
            )
            await conn.commit()

        return session

    async def update_session(
        self,
        session_id: str,
        context_refs: list[str],
        continuation: dict,
    ) -> None:
        """Update session with new context refs and continuation payload."""
        async with self._get_conn() as conn:
            await conn.execute(
                """
                UPDATE sessions
                SET context_refs = ?, continuation = ?, last_active = ?
                WHERE id = ?
                """,
                (
                    json.dumps(context_refs),
                    json.dumps(continuation),
                    _now(),
                    session_id,
                ),
            )
            await conn.commit()

    async def list_sessions(
        self, include_archived: bool = False
    ) -> list[NamedSession]:
        """List sessions ordered by last_active descending."""
        async with self._get_conn() as conn:
            if include_archived:
                query = "SELECT * FROM sessions ORDER BY last_active DESC"
                params: tuple = ()
            else:
                query = "SELECT * FROM sessions WHERE status = 'active' ORDER BY last_active DESC"
                params = ()

            async with conn.execute(query, params) as cur:
                rows = await cur.fetchall()

        return [_row_to_session(r) for r in rows]

    async def get_session(self, name: str) -> NamedSession | None:
        """
        Return session data without updating last_active or channel_history.
        Use for read-only inspection (e.g. `hnavig session show`).
        Returns None if no active session with this name exists.
        """
        async with self._get_conn() as conn:
            async with conn.execute(
                "SELECT * FROM sessions WHERE name = ? AND status = 'active'", (name,)
            ) as cur:
                row = await cur.fetchone()

        if not row:
            return None
        return _row_to_session(row)

    async def archive_session(self, session_id: str) -> None:
        """Mark session as archived. Data is preserved."""
        async with self._get_conn() as conn:
            await conn.execute(
                "UPDATE sessions SET status = 'archived' WHERE id = ?",
                (session_id,),
            )
            await conn.commit()
