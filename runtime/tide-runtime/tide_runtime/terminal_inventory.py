# Ref: jgwill/Miadi#300
"""tmux terminal inventory and attach helpers for operator workflows."""

from __future__ import annotations

from dataclasses import dataclass
import os
import shlex
import subprocess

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


def _on_alternate_screen(tmux_target: str) -> bool:
    try:
        result = subprocess.run(
            ["tmux", "display-message", "-p", "-t", tmux_target, "#{alternate_on}"],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        return False
    return result.returncode == 0 and result.stdout.strip() == "1"


def capture_pane(
    target: TerminalTarget | None,
    raw_target: str,
    lines: int = 80,
) -> PaneCapture:
    """Capture recent tmux scrollback for a session or pane target.

    A pane on the alternate screen (an agent TUI, an editor) gets its screen
    only. The history above that screen was written before the program took
    it, by the shell or by a tmux-resurrect restore, so returning it shows old
    output as if it were the program's (jgwill/Miadi#774).
    """
    tmux_target = target.pane_id if target is not None else raw_target
    safe_lines = max(1, min(lines, 500))
    alternate = _on_alternate_screen(tmux_target)
    command = ["tmux", "capture-pane", "-p", "-t", tmux_target]
    if not alternate:
        command += ["-S", f"-{safe_lines}"]
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=5)
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        return PaneCapture(None, alternate)
    if result.returncode != 0:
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
