# Ref: jgwill/Miadi#300
"""tmux terminal inventory and attach helpers for operator workflows."""

from __future__ import annotations

from dataclasses import dataclass
import os
import shlex
import subprocess

from hermes_navigator.domain_detector import DomainDetector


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


@dataclass(frozen=True)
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
    universe_id: str | None = None
    universe_confidence: int = 0

    @property
    def domain_id(self) -> str | None:
        """Preferred alias for universe_id."""
        return self.universe_id

    @property
    def domain_confidence(self) -> int:
        """Preferred alias for universe_confidence."""
        return self.universe_confidence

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
            "universe_id": self.universe_id,
            "universe_confidence": self.universe_confidence,
            "attach_command": self.attach_command,
            "switch_command": self.switch_command,
            "select_pane_command": self.select_pane_command,
        }


class TerminalInventory:
    """Read-only tmux inventory for operator session recovery."""

    def __init__(self, detector: DomainDetector | None = None) -> None:
        self._detector = detector

    def list_targets(
        self,
        domain: str | None = None,
        universe: str | None = None,
    ) -> list[TerminalTarget]:
        """Return current tmux pane targets, optionally filtered by domain."""
        rows = self._tmux_rows()
        targets = [target for row in rows if (target := self._target_from_row(row))]
        requested_domain = domain or universe
        if requested_domain:
            targets = [target for target in targets if target.domain_id == requested_domain]
        return sorted(
            targets,
            key=lambda target: (
                not target.pane_active,
                -target.session_attached,
                target.domain_id or "unknown",
                target.session_name,
                target.pane_id,
            ),
        )

    def find_target(self, target: str) -> TerminalTarget | None:
        """Resolve a session/window/pane id from the current inventory."""
        return next((item for item in self.list_targets() if item.matches(target)), None)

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
        universe_id = None
        universe_confidence = 0
        if self._detector is not None:
            match = self._detector.detect(cwd=cwd, tmux_pane=pane_id)
            if match is not None:
                universe_id = match.domain_id
                universe_confidence = match.confidence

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
            universe_id=universe_id,
            universe_confidence=universe_confidence,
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


def capture_target(
    target: TerminalTarget | None,
    raw_target: str,
    lines: int = 80,
) -> str | None:
    """Capture recent tmux scrollback for a session or pane target."""
    tmux_target = target.pane_id if target is not None else raw_target
    safe_lines = max(1, min(lines, 500))
    try:
        result = subprocess.run(
            ["tmux", "capture-pane", "-p", "-t", tmux_target, "-S", f"-{safe_lines}"],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        return None
    if result.returncode != 0:
        return None
    return result.stdout.rstrip()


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
