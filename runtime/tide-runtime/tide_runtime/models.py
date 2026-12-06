# Ref: jgwill/Miadi#265
"""Data models for Tide Runtime."""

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
        domain_id: str,
        confidence: int = 0,
        signal_type: str = "",
        source_detail: str = "",
    ) -> None:
        self.domain_id = domain_id
        self.confidence = confidence
        self.signal_type = signal_type
        self.source_detail = source_detail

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


@dataclass(init=False)
class TerminalContext:
    """State of a single tmux pane."""

    pid: int
    cwd: str
    tmux_pane: str  # "%42"
    # The human-readable half of a pane's identity. A pane id is an address, not
    # a name: "%42" tells an operator nothing about which session it belongs to,
    # so the cockpit had to guess between identical-looking rows. tmux already
    # knows both names; collecting them costs no extra round-trip because
    # ContextEngine asks the same `display-message` that reads pid/cwd/active.
    # Default "" (never None) so every consumer tests one falsy shape.
    session_name: str
    window_name: str
    # The address a restore can find again: tmux renumbers pane ids (%N) every time its
    # server starts, and tmux-resurrect restores session names with window and pane
    # indexes. None in snapshots written before these fields existed. jgwill/Miadi#691.
    window_index: int | None
    pane_index: int | None
    # The agent that runs, or ran, in this pane: kind, state (running, exited, lost),
    # session_id, name, argv, launch_alias. None for a pane with no agent.
    agent: dict | None
    # A tool that is not an agent but asks to come back, from its @miadi-resume note:
    # {kind, command}. miadi-chronicle sets one while it runs (jgwill/Miadi#643).
    tool: dict | None
    # The account whose tmux server holds this pane, {host, user}: the reader's.
    # None in snapshots written before the field existed. jgwill/Miadi#1162.
    account: dict | None
    domain_id: str | None
    domain_confidence: int
    recent_commands: list[str] = field(default_factory=list)
    is_active: bool = False
    captured_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def __init__(
        self,
        pid: int,
        cwd: str,
        tmux_pane: str,
        domain_id: str | None = None,
        domain_confidence: int = 0,
        recent_commands: list[str] | None = None,
        is_active: bool = False,
        captured_at: str | None = None,
        # Appended, never inserted: `ironsilk` is published, and shifting the
        # existing parameters would silently rebind a positional caller's
        # domain_id to a session name.
        session_name: str = "",
        window_name: str = "",
        window_index: int | None = None,
        pane_index: int | None = None,
        agent: dict | None = None,
        tool: dict | None = None,
        account: dict | None = None,
    ) -> None:
        self.pid = pid
        self.cwd = cwd
        self.tmux_pane = tmux_pane
        self.session_name = session_name
        self.window_name = window_name
        self.window_index = window_index
        self.pane_index = pane_index
        self.agent = agent
        self.tool = tool
        self.account = account
        self.domain_id = domain_id
        self.domain_confidence = domain_confidence
        self.recent_commands = recent_commands or []
        self.is_active = is_active
        self.captured_at = captured_at or datetime.now(timezone.utc).isoformat()


@dataclass(init=False)
class ContextSnapshot:
    """Full environment state at a point in time."""

    snapshot_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    terminals: list[TerminalContext] = field(default_factory=list)
    desktop_windows: list["WindowEvent"] = field(default_factory=list)
    editor_buffers: list[str] = field(default_factory=list)  # Phase 2
    domain_summary: dict[str, int] = field(default_factory=dict)

    def __init__(
        self,
        snapshot_id: str | None = None,
        timestamp: str | None = None,
        terminals: list[TerminalContext] | None = None,
        desktop_windows: list["WindowEvent"] | None = None,
        editor_buffers: list[str] | None = None,
        domain_summary: dict[str, int] | None = None,
    ) -> None:
        self.snapshot_id = snapshot_id or str(uuid.uuid4())
        self.timestamp = timestamp or datetime.now(timezone.utc).isoformat()
        self.terminals = terminals or []
        self.desktop_windows = desktop_windows or []
        self.editor_buffers = editor_buffers or []
        self.domain_summary = domain_summary or {}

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
            domain_summary={
                domain_id: len(filtered) + len(filtered_windows),
            },
        )

    def to_dict(self) -> dict:
        """Serialize to a plain dict for JSON output."""
        return {
            "snapshot_id": self.snapshot_id,
            "timestamp": self.timestamp,
            "domain_summary": self.domain_summary,
            "terminals": [
                {
                    "tmux_pane": t.tmux_pane,
                    "session_name": t.session_name,
                    "window_name": t.window_name,
                    "window_index": t.window_index,
                    "pane_index": t.pane_index,
                    "agent": t.agent,
                    "tool": t.tool,
                    "pid": t.pid,
                    "cwd": t.cwd,
                    "domain_id": t.domain_id,
                    "domain_confidence": t.domain_confidence,
                    "is_active": t.is_active,
                    "recent_commands": t.recent_commands,
                    "captured_at": t.captured_at,
                    # Absent, never null, when unknown: the contract's account is optional, not nullable.
                    **({"account": t.account} if t.account else {}),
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


@dataclass(init=False)
class ProposedAction:
    """Approval queue item — action awaiting user review."""

    id: str = field(default_factory=lambda: str(uuid.uuid4()))
    description: str = ""
    action_type: str = "focus"  # focus | send_keys | spawn_terminal | run_local_command
    target_domain: str = ""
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

    def __init__(
        self,
        id: str | None = None,
        description: str = "",
        action_type: str = "focus",
        target_domain: str = "",
        terminal_id: str | None = None,
        command: str = "",
        requested_by: str = "local-user",
        status: str = "pending",
        created_at: str | None = None,
        resolved_at: str | None = None,
        expires_at: str | None = None,
        rejection_reason: str | None = None,
    ) -> None:
        self.id = id or str(uuid.uuid4())
        self.description = description
        self.action_type = action_type
        self.target_domain = target_domain
        self.terminal_id = terminal_id
        self.command = command
        self.requested_by = requested_by
        self.status = status
        self.created_at = created_at or datetime.now(timezone.utc).isoformat()
        self.resolved_at = resolved_at
        self.expires_at = expires_at
        self.rejection_reason = rejection_reason


@dataclass(init=False)
class FocusResult:
    """Result of a focus operation."""

    domain: str
    terminals_found: list[TerminalContext]
    action_taken: str  # "listed" | "proposed" | "switched" | "no_terminals" | "switch_failed"
    approval_required: bool = False
    proposed_target_pane: str | None = None  # pane to activate once approved

    def __init__(
        self,
        domain: str,
        terminals_found: list[TerminalContext] | None = None,
        action_taken: str = "",
        approval_required: bool = False,
        proposed_target_pane: str | None = None,
    ) -> None:
        self.domain = domain
        self.terminals_found = terminals_found or []
        self.action_taken = action_taken
        self.approval_required = approval_required
        self.proposed_target_pane = proposed_target_pane


# ---------------------------------------------------------------------------
# ECF — Environment Context Fabric (R-ECF / jgwill/Miadi#250)
# ---------------------------------------------------------------------------


@dataclass(init=False)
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
    domain_id: str | None = None
    domain_confidence: int = 0
    activity_id: str | None = None   # KDE Plasma activity UUID
    desktop_id: str | None = None    # virtual desktop index
    focus_state: str = "background"  # "focused" | "background" | "minimized"
    context_confidence: int = 0      # 0-100

    def __init__(
        self,
        timestamp: str | None = None,
        window_id: str = "",
        app: str = "",
        title: str = "",
        pid: int = 0,
        cwd: str | None = None,
        repo_root: str | None = None,
        domain_id: str | None = None,
        domain_confidence: int = 0,
        activity_id: str | None = None,
        desktop_id: str | None = None,
        focus_state: str = "background",
        context_confidence: int = 0,
    ) -> None:
        self.timestamp = timestamp or datetime.now(timezone.utc).isoformat()
        self.window_id = window_id
        self.app = app
        self.title = title
        self.pid = pid
        self.cwd = cwd
        self.repo_root = repo_root
        self.domain_id = domain_id
        self.domain_confidence = domain_confidence
        self.activity_id = activity_id
        self.desktop_id = desktop_id
        self.focus_state = focus_state
        self.context_confidence = context_confidence

    def to_dict(self) -> dict:
        return {
            "timestamp": self.timestamp,
            "window_id": self.window_id,
            "app": self.app,
            "title": self.title,
            "pid": self.pid,
            "cwd": self.cwd,
            "repo_root": self.repo_root,
            "domain_id": self.domain_id,
            "domain_confidence": self.domain_confidence,
            "activity_id": self.activity_id,
            "desktop_id": self.desktop_id,
            "focus_state": self.focus_state,
            "context_confidence": self.context_confidence,
        }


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
    project_id: str = ""    # domain id or project name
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
