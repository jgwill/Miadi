# Ref: jgwill/Miadi#300
"""tmux terminal inventory and attach helpers for operator workflows."""

from __future__ import annotations

from dataclasses import dataclass, field
import os
import shlex
import subprocess
import time

from tide_runtime.account import local_account
from tide_runtime.domain_detector import DomainDetector
from tide_runtime.secret_sanitizer import sanitize_secrets


_TMUX_PANE_FORMAT = "\t".join(
    [
        "#{session_id}",
        "#{session_name}",
        "#{window_id}",
        "#{window_name}",
        "#{pane_id}",
        "#{pane_current_path}",
        "#{pane_active}",
        "#{session_attached}",
        "#{pane_pid}",
        "#{pane_current_command}",
    ]
)


@dataclass(frozen=True, init=False)
class TerminalTarget:
    """A single tmux pane with enough context to re-enter its session."""

    session_id: str
    session_name: str
    window_id: str
    window_name: str
    pane_id: str
    cwd: str
    pane_active: bool
    session_attached: int
    pid: int
    command: str
    domain_id: str | None = None
    domain_confidence: int = 0
    # The account whose tmux server holds this pane, {host, user} (jgwill/Miadi#1162).
    # Out of equality and hashing: a dict cannot be hashed, and a target is the same pane either way.
    account: dict | None = field(default=None, compare=False)

    def __init__(
        self,
        session_id: str,
        session_name: str,
        window_id: str,
        window_name: str,
        pane_id: str,
        cwd: str,
        pane_active: bool,
        session_attached: int,
        pid: int,
        command: str,
        domain_id: str | None = None,
        domain_confidence: int = 0,
        account: dict | None = None,
    ) -> None:
        object.__setattr__(self, "session_id", session_id)
        object.__setattr__(self, "session_name", session_name)
        object.__setattr__(self, "window_id", window_id)
        object.__setattr__(self, "window_name", window_name)
        object.__setattr__(self, "pane_id", pane_id)
        object.__setattr__(self, "cwd", cwd)
        object.__setattr__(self, "pane_active", pane_active)
        object.__setattr__(self, "session_attached", session_attached)
        object.__setattr__(self, "pid", pid)
        object.__setattr__(self, "command", command)
        object.__setattr__(self, "domain_id", domain_id)
        object.__setattr__(self, "domain_confidence", domain_confidence)
        object.__setattr__(self, "account", account)

    @property
    def terminal_id(self) -> str:
        """Human-stable attach target for `tmux attach -t`."""
        return self.session_name

    @property
    def attach_command(self) -> str:
        return f"tmux attach -t {shlex.quote(self.session_name)}"

    @property
    def switch_command(self) -> str:
        return f"tmux switch-client -t {shlex.quote(self.session_name)}"

    @property
    def select_pane_command(self) -> str:
        return f"tmux select-pane -t {shlex.quote(self.pane_id)}"

    def matches(self, target: str) -> bool:
        """Return True if target names this session or pane."""
        return target in {
            self.session_id,
            self.session_name,
            self.pane_id,
            self.window_id,
        }

    def to_dict(self) -> dict:
        return {
            "terminal_id": self.terminal_id,
            "session_id": self.session_id,
            "session_name": self.session_name,
            "window_id": self.window_id,
            "window_name": self.window_name,
            "pane_id": self.pane_id,
            "cwd": self.cwd,
            "pane_active": self.pane_active,
            "session_attached": self.session_attached,
            "pid": self.pid,
            "command": self.command,
            "domain_id": self.domain_id,
            "domain_confidence": self.domain_confidence,
            "attach_command": self.attach_command,
            "switch_command": self.switch_command,
            "select_pane_command": self.select_pane_command,
            # Absent, never null, when unknown: the contract's account is optional, not nullable.
            **({"account": self.account} if self.account else {}),
        }


def _target_order(target: TerminalTarget) -> tuple:
    return (
        not target.pane_active,
        -target.session_attached,
        target.domain_id or "unknown",
        target.session_name,
        target.pane_id,
    )


class TerminalInventory:
    """Read-only tmux inventory for operator session recovery."""

    def __init__(self, detector: DomainDetector | None = None) -> None:
        self._detector = detector
        # tmux answers for this process's own server, so every pane listed is in its account.
        self._account = local_account()

    def list_targets(
        self,
        domain: str | None = None,
    ) -> list[TerminalTarget]:
        """Return current tmux pane targets, optionally filtered by domain."""
        rows = self._tmux_rows()
        targets = [target for row in rows if (target := self._target_from_row(row))]
        if domain:
            targets = [target for target in targets if target.domain_id == domain]
        return sorted(targets, key=_target_order)

    def find_target(self, target: str) -> TerminalTarget | None:
        """Resolve a session/window/pane id from the current inventory.

        Domain detection runs only on the rows that match. Running it on every
        pane made one peek take seconds on a host with eighty panes.
        """
        rows = [row for row in self._tmux_rows() if target in {row[0], row[1], row[2], row[4]}]
        matches = [item for row in rows if (item := self._target_from_row(row))]
        return min(matches, key=_target_order, default=None)

    def _tmux_rows(self) -> list[list[str]]:
        try:
            result = subprocess.run(
                ["tmux", "list-panes", "-a", "-F", _TMUX_PANE_FORMAT],
                capture_output=True,
                text=True,
                timeout=5,
            )
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []
        if result.returncode != 0:
            return []
        rows: list[list[str]] = []
        for line in result.stdout.splitlines():
            parts = line.split("\t")
            if len(parts) == 10:
                rows.append(parts)
        return rows

    def _target_from_row(self, row: list[str]) -> TerminalTarget | None:
        (
            session_id,
            session_name,
            window_id,
            window_name,
            pane_id,
            cwd,
            pane_active,
            session_attached,
            pane_pid,
            command,
        ) = row
        domain_id = None
        domain_confidence = 0
        if self._detector is not None:
            match = self._detector.detect(cwd=cwd, tmux_pane=pane_id)
            if match is not None:
                domain_id = match.domain_id
                domain_confidence = match.confidence

        try:
            attached_count = int(session_attached)
        except ValueError:
            attached_count = 0
        try:
            pid = int(pane_pid)
        except ValueError:
            pid = -1

        return TerminalTarget(
            session_id=session_id,
            session_name=session_name,
            window_id=window_id,
            window_name=window_name,
            pane_id=pane_id,
            cwd=cwd,
            pane_active=pane_active == "1",
            session_attached=attached_count,
            pid=pid,
            command=command,
            domain_id=domain_id,
            domain_confidence=domain_confidence,
            account=self._account,
        )


def attach_commands(target: TerminalTarget | None, raw_target: str) -> dict[str, str | None]:
    """Return shell commands for re-entering a target without executing them."""
    if target is None:
        quoted = shlex.quote(raw_target)
        return {
            "attach": f"tmux attach -t {quoted}",
            "switch": f"tmux switch-client -t {quoted}",
            "select_pane": None,
        }
    return {
        "attach": target.attach_command,
        "switch": target.switch_command,
        "select_pane": target.select_pane_command,
    }


@dataclass(frozen=True)
class PaneCapture:
    """What `capture_pane` read, and whether the pane was on the alternate screen."""

    content: str | None
    alternate_screen: bool = False


@dataclass(frozen=True)
class _PaneState:
    alternate_screen: bool
    session_attached: int
    pane_height: int
    window_height: int


# How long a program gets to redraw after its pane grew, and how often it is read meanwhile.
_REDRAW_WAIT_SECONDS = 2.0
_REDRAW_POLL_SECONDS = 0.25


def _tmux(command: list[str]) -> subprocess.CompletedProcess | None:
    try:
        return subprocess.run(command, capture_output=True, text=True, timeout=5)
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        return None


def _pane_state(tmux_target: str) -> _PaneState | None:
    result = _tmux([
        "tmux", "display-message", "-p", "-t", tmux_target,
        "#{alternate_on} #{session_attached} #{pane_height} #{window_height}",
    ])
    if result is None or result.returncode != 0:
        return None
    try:
        alternate, attached, pane_height, window_height = result.stdout.split()
        return _PaneState(alternate == "1", int(attached), int(pane_height), int(window_height))
    except ValueError:
        return None


def _grow_detached_pane(tmux_target: str, state: _PaneState, rows: int) -> bool:
    """Give a detached pane `rows` rows, so a full-screen program draws that many.

    A detached session keeps the height of the last terminal that held it. A
    full-screen program draws only that height, and tmux keeps nothing above
    it, so a session last held by a 32-row terminal shows 32 rows. Attached
    sessions are left alone: their height is the person's terminal.

    `resize-window` sets the window's `window-size` to manual. Unsetting it
    afterwards keeps the new height while detached and lets the next attach
    take the terminal's size again.
    """
    if state.session_attached > 0 or state.pane_height >= rows:
        return False
    height = state.window_height + rows - state.pane_height
    resized = _tmux(["tmux", "resize-window", "-t", tmux_target, "-y", str(height)])
    if resized is None or resized.returncode != 0:
        return False
    _tmux(["tmux", "set-option", "-w", "-u", "-t", tmux_target, "window-size"])
    return True


def _capture_after_redraw(command: list[str]) -> subprocess.CompletedProcess | None:
    """Read the pane until two reads agree, so the capture holds the redrawn screen."""
    deadline = time.monotonic() + _REDRAW_WAIT_SECONDS
    previous = None
    while True:
        time.sleep(_REDRAW_POLL_SECONDS)
        result = _tmux(command)
        if result is None or result.returncode != 0:
            return result
        if result.stdout == previous or time.monotonic() >= deadline:
            return result
        previous = result.stdout


def capture_pane(
    target: TerminalTarget | None,
    raw_target: str,
    lines: int = 80,
) -> PaneCapture:
    """Capture recent tmux scrollback for a session or pane target.

    A pane on the alternate screen (an agent TUI, an editor) gets its screen
    only. The history above that screen was written before the program took
    it, by the shell or by a tmux-resurrect restore, so returning it shows old
    output as if it were the program's (jgwill/Miadi#774). When its session is
    detached, the pane first grows to `lines` rows and the program redraws
    into them.
    """
    tmux_target = target.pane_id if target is not None else raw_target
    safe_lines = max(1, min(lines, 500))
    state = _pane_state(tmux_target)
    alternate = state is not None and state.alternate_screen
    command = ["tmux", "capture-pane", "-p", "-t", tmux_target]
    if not alternate:
        command += ["-S", f"-{safe_lines}"]
        result = _tmux(command)
    elif _grow_detached_pane(tmux_target, state, safe_lines):
        result = _capture_after_redraw(command)
    else:
        result = _tmux(command)
    if result is None or result.returncode != 0:
        return PaneCapture(None, alternate)
    return PaneCapture(sanitize_secrets(result.stdout.rstrip()), alternate)


def capture_target(
    target: TerminalTarget | None,
    raw_target: str,
    lines: int = 80,
) -> str | None:
    """Capture recent tmux scrollback for a session or pane target."""
    return capture_pane(target, raw_target, lines=lines).content


def run_attach(target: TerminalTarget | None, raw_target: str) -> int:
    """Attach or switch to a tmux target from an interactive terminal."""
    if target is not None:
        session_name = target.session_name
        pane_id = target.pane_id
    else:
        session_name = raw_target
        pane_id = None

    if os.environ.get("TMUX"):
        result = subprocess.run(["tmux", "switch-client", "-t", session_name])
        if result.returncode != 0 or pane_id is None:
            return result.returncode
        return subprocess.run(["tmux", "select-pane", "-t", pane_id]).returncode
    return subprocess.run(["tmux", "attach", "-t", session_name]).returncode
