# R7 — Session Store / Cross-Channel Continuity RISE Spec
<!-- Ref: jgwill/Miadi#265 -->

**Version:** 1.0  
**Status:** Draft  
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)  
**Parent:** `rispecs/hermes-navigator/00-hermes-navigator-master.spec.md`  
**Date:** 2025-01-16  

---

## Core Creative Intent

The Session Store enables William to **create persistent, named thinking spaces** — named contexts that survive channel switches, device changes, and temporal gaps. A session is a named thread of intent: once named, it can be picked up from any channel at any time.

The key creative act is `/resume <name>` — a single command that rehydrates the full context of a named work thread, wherever William is.

---

## RISE Analysis

### R — Reverse-engineer Current Reality

- Desktop tmux sessions are lost when terminal closes or machine reboots
- Telegram conversations are separate from desktop state; no shared context
- "Where was I?" requires manual reconstruction from git log, tmux history, editor recents
- Named sessions do not exist; only implicit mental bookmarks

### I — Intent-extract

William wants to **create continuity as a first-class primitive** — named sessions that are explicitly created, explicitly resumed, and implicitly maintained by the context engine. The session is the unit of persistent intent.

### S — Specify

See sections below.

---

## Named Session Model

```python
@dataclass
class NamedSession:
    session_id: str          # UUID
    name: str                # human-readable: "aureon-refactor-2025"
    created_at: str          # ISO-8601
    last_active: str         # ISO-8601
    channel_history: list[str]  # ["desktop", "telegram", "desktop"]
    context_refs: list[str]  # snapshot_ids from context log
    continuation: dict       # continuation_payload (launch-contract compatible)
    status: str              # "active" | "archived"
```

The `continuation` field is compatible with `01-launch-contract.spec.md` `continuation_payload` format, enabling a Hermes agent to resume exactly where it left off.

---

## Storage Backend

**v1:** SQLite at `~/.hermes/sessions.db` — zero infrastructure, human-inspectable.  
**v2 path:** Redis for multi-host shared sessions (additive upgrade, same API).

### DB Schema

```sql
CREATE TABLE sessions (
    id              TEXT PRIMARY KEY,      -- UUID
    name            TEXT NOT NULL UNIQUE,
    created_at      TEXT NOT NULL,         -- ISO-8601
    last_active     TEXT NOT NULL,         -- ISO-8601
    channel_history TEXT NOT NULL,         -- JSON array
    context_refs    TEXT NOT NULL,         -- JSON array of snapshot_ids
    continuation    TEXT NOT NULL,         -- JSON object
    status          TEXT NOT NULL DEFAULT 'active'
);

CREATE INDEX idx_sessions_name ON sessions(name);
CREATE INDEX idx_sessions_status ON sessions(status);
```

---

## Session Operations

```python
class SessionStore:
    async def create_session(self, name: str) -> NamedSession:
        """
        Create a new named session. Captures current context snapshot as first ref.
        Raises ValueError if name already exists (active).
        """

    async def resume_session(self, name: str) -> NamedSession | None:
        """
        Load named session. Updates last_active. Returns None if not found.
        Appends calling channel to channel_history.
        """

    async def update_session(
        self,
        session_id: str,
        context_refs: list[str],
        continuation: dict,
    ) -> None:
        """Update session with new context refs and continuation payload."""

    async def list_sessions(self, include_archived: bool = False) -> list[NamedSession]:
        """List all sessions, ordered by last_active descending."""

    async def archive_session(self, session_id: str) -> None:
        """Mark session as archived. Does not delete data."""
```

---

## `/resume <name>` Semantics

When `hnavig session resume <name>` (or Telegram `/resume <name>`) is called:

1. Load session by name from SQLite
2. Load the most recent `context_ref` snapshot from `~/.hermes/context/log.ndjson`
3. Build response:
   - Session metadata (created, last active, channels used)
   - Last 5 context refs summary (universe, terminal count, last cwd)
   - `continuation` payload (for agent rehydration)
4. Update `last_active` and `channel_history`
5. Return structured response to calling channel

**Cross-channel identity:** The `session_id` is the same regardless of channel. Desktop and Telegram share the same SQLite DB (same filesystem). For remote Telegram access, the daemon exposes the session API over its Unix socket, and a Telegram bridge process queries it.

---

## Continuation Payload Format

Compatible with `01-launch-contract.spec.md`:

```json
{
  "session_name": "aureon-refactor-2025",
  "universe_id": "aureon",
  "last_snapshot_id": "uuid-...",
  "last_active_cwd": "~/src/aureon/lib/",
  "last_recent_commands": ["git status", "vim models.py", "pytest"],
  "agent_context": {
    "last_message": "...",
    "conversation_history_ref": "..."
  }
}
```

---

## Creative Advancement Scenarios

### Scenario A — Named Session Creation

William is deep in Aureon architecture work. He types `hnavig session create aureon-arch-deep-dive`. The store captures current context: 8 Aureon terminals, last cwd, last 10 commands. Later that day, he can return with `hnavig session resume aureon-arch-deep-dive` and see exactly where he was.

### Scenario B — Cross-Channel Resume

William creates a session on desktop, walks to another room, opens Telegram. He sends `/resume aureon-arch-deep-dive`. The Telegram bridge queries the daemon, which queries the session store, and returns the continuation context. He continues the Hermes conversation from his phone with full context.

### Scenario C — Session Archaeology

William runs `hnavig session list`. He sees 12 sessions spanning 3 months. He archives 8 old ones with `hnavig session archive <name>`. The 4 active ones remain. Each session's `created_at` and `last_active` tell the story of his work streams over time.
