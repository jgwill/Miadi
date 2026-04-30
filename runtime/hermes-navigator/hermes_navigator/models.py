# Ref: jgwill/Miadi#265
"""Data models for Hermes Navigator."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum


class NavigatorMode(str, Enum):
    """Operating mode — controls which actions are gated."""

    OBSERVER = "observer"
    ACTIVE_CONTROLLER = "controller"


@dataclass
class UniverseRelation:
    """Directional relation between two universes (R10 — schema-compatible v1 seed)."""

    type: str  # learns_from | teaches | inherits_from | mirrors | diverges_from | synchronizes_with
    target: str
    rationale: str | None = None


@dataclass
class UniverseConfig:
    """Universe definition loaded from universes.yml."""

    name: str
    aliases: list[str] = field(default_factory=list)
    roots: list[str] = field(default_factory=list)
    remotes: list[str] = field(default_factory=list)
    env_var: str | None = None
    tmux_pattern: str | None = None
    # R10 relational graph fields (optional, schema-compatible in v1)
    direction: str | None = None  # Medicine Wheel direction: north/south/east/west
    relations: list[UniverseRelation] = field(default_factory=list)

    def matches_alias(self, candidate: str) -> bool:
        """Return True if candidate is the universe name or an alias."""
        return candidate == self.name or candidate in self.aliases


@dataclass
class UniverseMatch:
    """Result of a universe detection attempt."""

    universe_id: str
    confidence: int  # 0-100
    signal_type: str  # EXPLICIT | TMUX_NAME | GIT_REMOTE | PATH_PREFIX | HEURISTIC
    source_detail: str  # what matched (e.g., path, remote URL, env var value)

    def is_actionable(self, mode: NavigatorMode) -> bool:
        """Return True if confidence meets the threshold for the given mode."""
        if mode == NavigatorMode.OBSERVER:
            return self.confidence >= THRESHOLD_FOCUS_OBSERVER
        return self.confidence >= THRESHOLD_FOCUS_ACTIVE


# Confidence thresholds (from spec decision log Q7)
THRESHOLD_DISPLAY: int = 40       # minimum to show a result
THRESHOLD_FOCUS_OBSERVER: int = 50  # minimum to report in observer mode
THRESHOLD_FOCUS_ACTIVE: int = 70   # minimum to allow focus in active-controller
THRESHOLD_AUTO_ACTION: int = 80    # minimum for automatic (no-approval) actions


@dataclass
class TerminalContext:
    """State of a single tmux pane."""

    pid: int
    cwd: str
    tmux_pane: str  # "%42"
    universe_id: str | None
    universe_confidence: int
    recent_commands: list[str] = field(default_factory=list)
    is_active: bool = False
    captured_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


@dataclass
class ContextSnapshot:
    """Full environment state at a point in time."""

    snapshot_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    terminals: list[TerminalContext] = field(default_factory=list)
    editor_buffers: list[str] = field(default_factory=list)  # Phase 2
    universe_summary: dict[str, int] = field(default_factory=dict)

    def for_universe(self, universe_id: str) -> "ContextSnapshot":
        """Return a copy filtered to a specific universe."""
        filtered = [t for t in self.terminals if t.universe_id == universe_id]
        return ContextSnapshot(
            snapshot_id=self.snapshot_id,
            timestamp=self.timestamp,
            terminals=filtered,
            editor_buffers=self.editor_buffers,
            universe_summary={universe_id: len(filtered)},
        )

    def to_dict(self) -> dict:
        """Serialize to a plain dict for JSON output."""
        return {
            "snapshot_id": self.snapshot_id,
            "timestamp": self.timestamp,
            "universe_summary": self.universe_summary,
            "terminals": [
                {
                    "tmux_pane": t.tmux_pane,
                    "pid": t.pid,
                    "cwd": t.cwd,
                    "universe_id": t.universe_id,
                    "universe_confidence": t.universe_confidence,
                    "is_active": t.is_active,
                    "recent_commands": t.recent_commands,
                    "captured_at": t.captured_at,
                }
                for t in self.terminals
            ],
            "editor_buffers": self.editor_buffers,
        }


@dataclass
class NamedSession:
    """Persistent named session — cross-channel continuation unit."""

    session_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    name: str = ""
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    last_active: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    channel_history: list[str] = field(default_factory=list)
    context_refs: list[str] = field(default_factory=list)  # snapshot_ids
    continuation: dict = field(default_factory=dict)
    status: str = "active"  # "active" | "archived"


@dataclass
class ProposedAction:
    """Approval queue item — action awaiting user review."""

    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    description: str = ""
    action_type: str = "focus"  # focus | send_keys | spawn_terminal | run_local_command
    target_universe: str = ""
    terminal_id: str | None = None  # tmux pane id
    command: str = ""
    requested_by: str = "local-user"  # provider/user/interface identity
    status: str = "pending"  # pending | approved | rejected | executed | failed | expired
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    resolved_at: str | None = None
    expires_at: str | None = None  # optional expiry; daemon downgrades to expired
    rejection_reason: str | None = None


@dataclass
class FocusResult:
    """Result of a focus operation."""

    universe: str
    terminals_found: list[TerminalContext]
    action_taken: str  # "listed" | "proposed" | "switched" | "no_terminals" | "switch_failed"
    approval_required: bool = False
    proposed_target_pane: str | None = None  # pane to activate once approved
