# R2 — Always-On Context Engine RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 1.0
**Status:** Draft
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Parent:** `rispecs/hermes-navigator/00-hermes-navigator-master.spec.md`
**Date:** 2026-04-29

---

## Core Creative Intent

The Context Engine enables William to **create a living memory of his environment** — a continuously updated, queryable record of what is happening in each universe, so he can ask "what was I doing in Miadi 20 minutes ago?" and receive a structured, honest answer instead of reconstructing from memory.

The engine transforms terminal activity from ephemeral noise into **persistent, universe-scoped context**.

---

## RISE Analysis

### R — Reverse-engineer Current Reality

- Terminal history lives in shell session memory — lost on close, inaccessible remotely
- tmux scrollback exists but is unstructured and pane-scoped (no universe aggregation)
- Editor state is known to the editor only; no external observer
- Browser state is fully opaque to any local agent
- Context reconstruction requires: `tmux ls`, reading pane titles, recalling what each session was doing

### I — Intent-extract

William wants to **create continuous environmental awareness** — not to be notified of events, but to have a queryable record available when he needs it. The engine is a background observer, not an event system. It answers "what is the current state" and "what changed recently".

### S — Specify

See sections below.

---

## Collector Architecture

```
ContextEngine
├── TerminalCollector   (Phase 1 — tmux pane polling)
├── EditorCollector     (Phase 2 — LSP file watch / editor plugin)
└── BrowserCollector    (Deferred — too fragile for v1)
```

### TerminalCollector (Phase 1)

Polls tmux panes on a configurable interval (default: 5 seconds).

**v1 substrate statement:** tmux is the only implemented pane collector. Bare
terminal windows, iTerm tabs, Kitty windows, WezTerm workspaces, and Zellij
layouts are out of scope until they can be represented through the same
`TerminalContext` model.

**For each pane, collects:**
- `pane_id`: tmux pane identifier (`%42`)
- `cwd`: current working directory (`tmux display-message -p "#{pane_current_path}"`)
- `pid`: foreground process PID (`tmux display-message -p "#{pane_pid}"`)
- `universe_id`: from `UniverseDetector.detect(cwd=cwd, tmux_pane=pane_id)`
- `recent_commands`: last N lines from pane scrollback (via `tmux capture-pane -p -S -20`)
- `is_active`: whether this is the currently selected pane

**Scrollback parsing:**
- Capture pane content as plain text
- Strip ANSI escape sequences
- Extract command lines (lines starting with shell prompt patterns)
- Heuristic: lines matching `$`, `❯`, `%`, `#` prompt prefixes
- Treat command extraction as best-effort. Starship, p10k, multiline prompts,
  and custom shell themes can reduce accuracy. Shell history integration is a
  future improvement and should not block context snapshots.
- Ignore candidate command lines longer than the configured capture limit and
  prefer lines that contain a prompt delimiter plus non-whitespace command text.
  This reduces false positives from output lines that begin with `$HOME`,
  `%PATH%`, or other prompt-like strings.

### EditorCollector (Phase 2 scope, API defined now)

Watches filesystem events on configured editor working directories.

```python
class EditorCollector:
    def get_open_buffers(self, universe_id: str | None = None) -> list[str]:
        """Return list of recently modified file paths, optionally filtered by universe."""
```

Deferred implementation. API defined to prevent breaking interface changes.

### BrowserCollector

**Deferred to post-v1.** Browser automation (CDP, browser extensions) is fragile and OS-specific. API is reserved but unimplemented.

---

## Data Models

### TerminalContext

```python
@dataclass
class TerminalContext:
    pid: int
    cwd: str
    tmux_pane: str               # "%42"
    universe_id: str | None
    universe_confidence: int
    recent_commands: list[str]   # last 20 commands extracted from scrollback
    is_active: bool
    captured_at: str             # ISO-8601 timestamp
```

### ContextSnapshot

```python
@dataclass
class ContextSnapshot:
    snapshot_id: str             # UUID
    timestamp: str               # ISO-8601
    terminals: list[TerminalContext]
    editor_buffers: list[str]    # file paths (Phase 2)
    universe_summary: dict[str, int]  # {"miadi": 12, "aureon": 4, "unknown": 6}
```

### ContextDelta

Represents change between two consecutive snapshots:

```python
@dataclass
class ContextDelta:
    from_snapshot_id: str
    to_snapshot_id: str
    timestamp: str
    new_panes: list[str]         # pane_ids added
    removed_panes: list[str]     # pane_ids removed
    universe_changes: dict[str, str]  # pane_id → new universe_id
    cwd_changes: dict[str, str]  # pane_id → new cwd
```

`ContextDelta` is reserved for overlay updates and relation/event exports. If
no consumer exists by the end of Phase 2, implementations may omit delta
materialization while preserving the data shape in the spec.

---

## Storage Format

Context snapshots are serialized as **NDJSON** (Newline-Delimited JSON):

```
~/.hermes/context/log.ndjson    # append-only rolling log
~/.hermes/context/latest.json   # overwritten each cycle (last snapshot)
```

**Rotation policy:** Log rotated when it exceeds 10 MB or 1000 entries. Rotated files: `log.ndjson.1`, `log.ndjson.2` (keep last 3).

### Write Integrity

- `latest.json` should be written atomically before Phase 2 exit: write a temp
  file in the same directory, flush, then rename.
- `log.ndjson` is append-only. On read, malformed or truncated final lines are
  skipped and reported through daemon audit logs.
- A 5-second polling interval creates roughly 17,000 snapshot opportunities per
  day. This is acceptable for v1 if rotation is working, but long-term UI work
  should measure disk churn and consider coalescing identical snapshots.
- Retention target: keep at least 6 hours of snapshots at the 120-pane baseline.
  If `log.ndjson` rotation cannot satisfy that target, add either a SQLite
  `context_snapshots` index keyed by `snapshot_id` or a daemon-maintained
  UUID-to-offset index for active/rotated log files.

---

## Context Event Model

To support the R10 relational graph and optional NCP exports, each snapshot can
produce normalized events:

```python
class ContextEvent:
    event_id: str
    event_type: str  # pane_seen | cwd_changed | command_seen | universe_changed
    snapshot_id: str
    universe_id: str | None
    pane_id: str | None
    occurred_at: str
    payload: dict
```

Events are derived from snapshots; they are not required to be captured in real
time. This keeps the v1 daemon simple while giving later graph/NCP work a stable
export vocabulary.

---

## Query API

```python
class ContextEngine:
    def get_context(
        self,
        universe_id: str | None = None,
        since: str | None = None,        # ISO-8601 timestamp
    ) -> ContextSnapshot:
        """
        Return latest snapshot, optionally filtered to a specific universe.
        If since is provided, returns the most recent snapshot after that time.
        """

    def get_recent_commands(
        self,
        pane_id: str,
        limit: int = 20,
    ) -> list[str]:
        """Return recent commands for a specific tmux pane."""

    def collect_terminal_snapshot(self) -> list[TerminalContext]:
        """Collect current state of all tmux panes. Called by polling loop."""

    def take_snapshot(self) -> ContextSnapshot:
        """Full environment snapshot: collect terminals + build snapshot object."""

    async def start_continuous(self, interval: float = 5.0) -> None:
        """Start background polling loop. Runs until cancelled."""
```

---

## Phase 1 Scope

Phase 1 implements `TerminalCollector` only. The engine:

1. Polls tmux panes every 5 seconds
2. Calls `UniverseDetector.detect()` for each pane
3. Writes `ContextSnapshot` to `~/.hermes/context/latest.json`
4. Appends to `~/.hermes/context/log.ndjson`
5. Responds to `get_context()` queries from CLI or daemon socket

EditorCollector and BrowserCollector are not implemented in Phase 1. Their APIs are defined to avoid interface-breaking changes in Phase 2.

---

## Creative Advancement Scenarios

### Scenario A — Instant Universe Summary

William runs `hnavig context`. The engine reads `~/.hermes/context/latest.json` (written 3 seconds ago by the daemon). Output: "miadi: 14 terminals, last cwd: `~/src/Miadi/runtime/hermes-navigator/`, aureon: 5 terminals, 3 unknown." Context reconstruction: 0 seconds.

### Scenario B — Historical Lookup

William asks: "what was happening in Miadi 30 minutes ago?" The engine reads `log.ndjson`, filters snapshots with `since=now-30m`, and returns the closest snapshot. He sees that 8 panes were open in Miadi and the last commands included `git commit` in `rispecs/`.

### Scenario C — Universe-Filtered Context for Agent

A Hermes agent call arrives with `universe_id=aureon`. The engine returns only the `TerminalContext` objects with `universe_id=aureon`. The agent doesn't see Miadi terminals. Cross-universe noise is eliminated.

### Scenario D — Relation Export Seed

William defines `fourth-universe` as learning from Miadi, Aureon, and Medicine
Wheel. The context engine emits `pane_seen` and `command_seen` events tagged by
universe. Later, R10 can query those events as evidence without changing R2
storage.
