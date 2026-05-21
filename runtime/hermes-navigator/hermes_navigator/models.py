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
class DomainRelation:
    """Directional relation between two domains (R10 schema-compatible v1 seed)."""

    type: str  # learns_from | teaches | inherits_from | mirrors | diverges_from | synchronizes_with
    target: str
    rationale: str | None = None


@dataclass
class DomainConfig:
    """Domain definition loaded from domains.yml."""

    name: str
    aliases: list[str] = field(default_factory=list)
    roots: list[str] = field(default_factory=list)
    remotes: list[str] = field(default_factory=list)
    env_var: str | None = None
    tmux_pattern: str | None = None
    # R10 relational graph fields (optional, schema-compatible in v1)
    direction: str | None = None  # Medicine Wheel direction: north/south/east/west
    relations: list[DomainRelation] = field(default_factory=list)

    def matches_alias(self, candidate: str) -> bool:
        """Return True if candidate is the domain name or an alias."""
        return candidate == self.name or candidate in self.aliases


@dataclass
class DomainMatch:
    """Result of a domain detection attempt."""

    domain_id: str
    confidence: int  # 0-100
    signal_type: str  # EXPLICIT | TMUX_NAME | GIT_REMOTE | PATH_PREFIX | HEURISTIC
    source_detail: str  # what matched (e.g., path, remote URL, env var value)

    def __init__(
        self,
        domain_id: str | None = None,
        confidence: int = 0,
        signal_type: str = "",
        source_detail: str = "",
        *,
        universe_id: str | None = None,
    ) -> None:
        resolved_domain = domain_id if domain_id is not None else universe_id
        if resolved_domain is None:
            raise TypeError("DomainMatch requires domain_id")
        self.domain_id = resolved_domain
        self.confidence = confidence
        self.signal_type = signal_type
        self.source_detail = source_detail

    @property
    def universe_id(self) -> str:
        """Deprecated alias for domain_id."""
        return self.domain_id

    @universe_id.setter
    def universe_id(self, value: str) -> None:
        self.domain_id = value

    def is_actionable(self, mode: NavigatorMode) -> bool:
        """Return True if confidence meets the threshold for the given mode."""
        if mode == NavigatorMode.OBSERVER:
            return self.confidence >= THRESHOLD_FOCUS_OBSERVER
        return self.confidence >= THRESHOLD_FOCUS_ACTIVE


# Deprecated compatibility aliases. Prefer Domain* names in new code.
UniverseRelation = DomainRelation
UniverseConfig = DomainConfig
UniverseMatch = DomainMatch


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

    @property
    def domain_id(self) -> str | None:
        """Preferred alias for universe_id."""
        return self.universe_id

    @domain_id.setter
    def domain_id(self, value: str | None) -> None:
        self.universe_id = value

    @property
    def domain_confidence(self) -> int:
        """Preferred alias for universe_confidence."""
        return self.universe_confidence

    @domain_confidence.setter
    def domain_confidence(self, value: int) -> None:
        self.universe_confidence = value


@dataclass
class ContextSnapshot:
    """Full environment state at a point in time."""

    snapshot_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    terminals: list[TerminalContext] = field(default_factory=list)
    desktop_windows: list["WindowEvent"] = field(default_factory=list)
    editor_buffers: list[str] = field(default_factory=list)  # Phase 2
    universe_summary: dict[str, int] = field(default_factory=dict)

    def for_universe(self, universe_id: str) -> "ContextSnapshot":
        """Deprecated alias for for_domain()."""
        return self.for_domain(universe_id)

    def for_domain(self, domain_id: str) -> "ContextSnapshot":
        """Return a copy filtered to a specific domain."""
        filtered = [t for t in self.terminals if t.domain_id == domain_id]
        filtered_windows = [
            w for w in self.desktop_windows if w.domain_id == domain_id
        ]
        return ContextSnapshot(
            snapshot_id=self.snapshot_id,
            timestamp=self.timestamp,
            terminals=filtered,
            desktop_windows=filtered_windows,
            editor_buffers=self.editor_buffers,
            universe_summary={
                domain_id: len(filtered) + len(filtered_windows),
            },
        )

    @property
    def domain_summary(self) -> dict[str, int]:
        """Preferred alias for universe_summary."""
        return self.universe_summary

    @domain_summary.setter
    def domain_summary(self, value: dict[str, int]) -> None:
        self.universe_summary = value

    def to_dict(self) -> dict:
        """Serialize to a plain dict for JSON output."""
        return {
            "snapshot_id": self.snapshot_id,
            "timestamp": self.timestamp,
            "domain_summary": self.universe_summary,
            "universe_summary": self.universe_summary,
            "terminals": [
                {
                    "tmux_pane": t.tmux_pane,
                    "pid": t.pid,
                    "cwd": t.cwd,
                    "domain_id": t.universe_id,
                    "domain_confidence": t.universe_confidence,
                    "universe_id": t.universe_id,
                    "universe_confidence": t.universe_confidence,
                    "is_active": t.is_active,
                    "recent_commands": t.recent_commands,
                    "captured_at": t.captured_at,
                }
                for t in self.terminals
            ],
            "desktop_windows": [w.to_dict() for w in self.desktop_windows],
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

    @property
    def target_domain(self) -> str:
        """Preferred alias for target_universe."""
        return self.target_universe

    @target_domain.setter
    def target_domain(self, value: str) -> None:
        self.target_universe = value


@dataclass
class FocusResult:
    """Result of a focus operation."""

    universe: str
    terminals_found: list[TerminalContext]
    action_taken: str  # "listed" | "proposed" | "switched" | "no_terminals" | "switch_failed"
    approval_required: bool = False
    proposed_target_pane: str | None = None  # pane to activate once approved

    @property
    def domain(self) -> str:
        """Preferred alias for universe."""
        return self.universe

    @domain.setter
    def domain(self, value: str) -> None:
        self.universe = value


# ---------------------------------------------------------------------------
# ECF — Environment Context Fabric (R-ECF / jgwill/Miadi#250)
# ---------------------------------------------------------------------------


@dataclass
class WindowEvent:
    """Normalized desktop window event emitted by the DesktopObserver."""

    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    window_id: str = ""
    app: str = ""
    title: str = ""
    pid: int = 0
    cwd: str | None = None
    repo_root: str | None = None
    universe_id: str | None = None
    universe_confidence: int = 0
    activity_id: str | None = None   # KDE Plasma activity UUID
    desktop_id: str | None = None    # virtual desktop index
    focus_state: str = "background"  # "focused" | "background" | "minimized"
    context_confidence: int = 0      # 0-100

    def to_dict(self) -> dict:
        return {
            "timestamp": self.timestamp,
            "window_id": self.window_id,
            "app": self.app,
            "title": self.title,
            "pid": self.pid,
            "cwd": self.cwd,
            "repo_root": self.repo_root,
            "domain_id": self.universe_id,
            "domain_confidence": self.universe_confidence,
            "universe_id": self.universe_id,
            "universe_confidence": self.universe_confidence,
            "activity_id": self.activity_id,
            "desktop_id": self.desktop_id,
            "focus_state": self.focus_state,
            "context_confidence": self.context_confidence,
        }

    @property
    def domain_id(self) -> str | None:
        """Preferred alias for universe_id."""
        return self.universe_id

    @domain_id.setter
    def domain_id(self, value: str | None) -> None:
        self.universe_id = value

    @property
    def domain_confidence(self) -> int:
        """Preferred alias for universe_confidence."""
        return self.universe_confidence

    @domain_confidence.setter
    def domain_confidence(self, value: int) -> None:
        self.universe_confidence = value


class SceneProfile(str, Enum):
    """Work profile for a workspace scene."""

    CODING = "coding"
    REVIEW = "review"
    INCIDENT = "incident"
    RESEARCH = "research"


@dataclass
class SceneWindow:
    """A single window/pane definition within a scene."""

    app: str        # "terminal" | "editor" | "browser"
    target: str     # path for terminal/editor, URL for browser
    role: str = "main"  # "main" | "secondary" | "reference"

    def to_dict(self) -> dict:
        return {"app": self.app, "target": self.target, "role": self.role}


@dataclass
class Scene:
    """A workspace scene — reproducible project layout."""

    scene_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    name: str = ""
    project_id: str = ""    # universe_id or project name
    project_path: str = ""  # absolute path to repo root
    profile: SceneProfile = SceneProfile.CODING
    issue_ref: str | None = None
    windows: list[SceneWindow] = field(default_factory=list)
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    last_activated: str | None = None
    status: str = "active"  # "active" | "snapshot" | "archived"
    context_snapshot_id: str | None = None

    def to_dict(self) -> dict:
        return {
            "workspace_id": self.scene_id,
            "scene_id": self.scene_id,
            "name": self.name,
            "project_id": self.project_id,
            "project_path": self.project_path,
            "profile": self.profile.value,
            "issue_ref": self.issue_ref,
            "windows": [w.to_dict() for w in self.windows],
            "created_at": self.created_at,
            "last_activated": self.last_activated,
            "status": self.status,
            "context_snapshot_id": self.context_snapshot_id,
        }

    @property
    def workspace_id(self) -> str:
        """Preferred alias for scene_id."""
        return self.scene_id

    @workspace_id.setter
    def workspace_id(self, value: str) -> None:
        self.scene_id = value


# Preferred workspace names for new code. Scene* remains for compatibility.
WorkspaceProfile = SceneProfile
WorkspaceWindow = SceneWindow
Workspace = Scene


@dataclass
class SceneProfileTemplate:
    """A named, reusable workspace profile tied to a project/branch pattern.
    # Ref: jgwill/Miadi#265
    """

    name: str
    profile: SceneProfile
    branch_pattern: str = "*"
    issue_pattern: str = ""
    windows: list[SceneWindow] = field(default_factory=list)
    description: str = ""

    def matches_branch(self, branch: str) -> bool:
        import fnmatch

        return fnmatch.fnmatch(branch, self.branch_pattern)
