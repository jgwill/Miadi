# Ref: jgwill/Miadi#250
"""
DesktopObserver — ECF Observation Plane.

Enumerates open windows/processes to produce normalized WindowEvent records.

Signal priority (highest to lowest):
  1. wmctrl  — X11/KDE window list with PID, geometry, title
  2. /proc   — fallback: enumerate known app processes (portable)

The observer is read-only and never modifies system state.
"""

from __future__ import annotations

import os
import re
import socket
import subprocess
from pathlib import Path

from hermes_navigator.models import WindowEvent

# Known terminal/editor app names (comm / executable basename)
_TERMINAL_APPS = frozenset(
    ["konsole", "xterm", "xfce4-terminal", "gnome-terminal", "alacritty",
     "kitty", "wezterm", "tilix", "terminator", "bash", "zsh", "fish"]
)
_EDITOR_APPS = frozenset(
    ["code", "kate", "gedit", "vim", "nvim", "emacs", "nano",
     "sublime_text", "atom", "idea", "pycharm"]
)
_BROWSER_APPS = frozenset(
    ["chromium", "chromium-browser", "google-chrome", "firefox",
     "firefox-esr", "brave", "qutebrowser"]
)


def _classify_app(comm: str) -> str:
    """Return a semantic app class for a process comm name."""
    lower = comm.lower()
    if lower in _TERMINAL_APPS:
        return "terminal"
    if lower in _EDITOR_APPS:
        return "editor"
    if lower in _BROWSER_APPS:
        return "browser"
    return "other"


def _proc_cwd(pid: int) -> str | None:
    """Read /proc/<pid>/cwd symlink."""
    if pid <= 0:
        return None
    try:
        return os.readlink(f"/proc/{pid}/cwd")
    except (OSError, PermissionError):
        return None


def _proc_comm(pid: int) -> str:
    """Read /proc/<pid>/comm."""
    try:
        return Path(f"/proc/{pid}/comm").read_text().strip()
    except OSError:
        return ""


def _find_git_root(cwd: str) -> str | None:
    """Walk up from cwd looking for a .git directory."""
    try:
        current = Path(cwd).resolve()
    except (OSError, PermissionError):
        return None

    for parent in [current, *current.parents]:
        try:
            if (parent / ".git").exists():
                return str(parent)
        except (OSError, PermissionError):
            continue
    return None


def _local_hostnames() -> set[str]:
    names = {socket.gethostname(), socket.gethostname().split(".")[0]}
    try:
        names.add(os.uname().nodename)
        names.add(os.uname().nodename.split(".")[0])
    except OSError:
        pass
    return {name for name in names if name}


_TERMINATOR_CWD_TITLE = re.compile(r"^[^@\s]+@(?P<host>[^:]+):\s+(?P<cwd>.+)$")


def _cwd_from_terminal_title(title: str) -> str | None:
    """
    Extract a local cwd from terminal titles like ``mia@gaia: /src/Miadi``.

    Terminator exposes one long-lived process PID for many windows, so
    ``/proc/<pid>/cwd`` often points to the parent launch directory instead of
    the active terminal directory. Its default title carries the useful cwd.
    Remote SSH titles are ignored to avoid mapping remote paths onto local
    directories by accident.
    """
    match = _TERMINATOR_CWD_TITLE.match(title.strip())
    if not match:
        return None

    host = match.group("host").split(".")[0]
    if host not in _local_hostnames():
        return None

    raw_cwd = match.group("cwd").strip()
    if not raw_cwd.startswith(("/", "~")):
        return None

    expanded = Path(os.path.expanduser(raw_cwd))
    try:
        exists = expanded.exists()
    except (OSError, PermissionError):
        return None

    if exists:
        try:
            return str(expanded.resolve())
        except OSError:
            return str(expanded)
    if raw_cwd.startswith("/"):
        return raw_cwd
    return None


class DesktopObserver:
    """
    Enumerates open windows/processes and emits WindowEvent records.

    Usage::

        observer = DesktopObserver()
        events = observer.enumerate_windows()
        for event in events:
            print(event.to_dict())
    """

    def enumerate_windows(self) -> list[WindowEvent]:
        """
        Return a list of WindowEvent records for currently open windows.

        Tries wmctrl first; falls back to /proc if wmctrl is unavailable.
        """
        events = self._from_wmctrl()
        if events:
            return events
        return self._from_proc()

    # ------------------------------------------------------------------
    # wmctrl strategy (X11 / KDE)
    # ------------------------------------------------------------------

    def _from_wmctrl(self) -> list[WindowEvent]:
        """
        Enumerate windows via ``wmctrl -l -G -p``.

        Output columns: WID  DeskTop  PID  X  Y  W  H  Client  Title
        Example: 0x03e00003  0  12345  0  0  1920  1080  myhost  Konsole
        """
        try:
            result = subprocess.run(
                ["wmctrl", "-l", "-G", "-p"],
                capture_output=True,
                text=True,
                timeout=5,
            )
        except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
            return []

        if result.returncode != 0:
            return []

        events: list[WindowEvent] = []
        for line in result.stdout.splitlines():
            parts = line.split(None, 8)
            if len(parts) < 9:
                continue
            try:
                win_id = parts[0]
                desktop_id = parts[1]
                pid_str = parts[2]
                # X Y W H = parts[3..6]
                # client = parts[7]
                title = parts[8]
                pid = int(pid_str)
            except (ValueError, IndexError):
                continue

            comm = (_proc_comm(pid) or title.split()[0]) if title else "unknown"
            app_class = _classify_app(comm)
            cwd = _proc_cwd(pid)
            if app_class == "terminal":
                title_cwd = _cwd_from_terminal_title(title)
                if title_cwd:
                    cwd = title_cwd
            repo_root = _find_git_root(cwd) if cwd else None

            events.append(
                WindowEvent(
                    window_id=win_id,
                    app=app_class,
                    title=title,
                    pid=pid,
                    cwd=cwd,
                    repo_root=repo_root,
                    desktop_id=desktop_id,
                    focus_state="background",
                    context_confidence=70 if repo_root else 40,
                )
            )

        # Mark the focused window (xdotool getactivewindow — best-effort)
        focused_id = self._get_focused_window_id()
        for ev in events:
            if focused_id is not None:
                try:
                    if int(ev.window_id, 16) == focused_id:
                        ev.focus_state = "focused"
                except (ValueError, TypeError):
                    pass

        return events

    def _get_focused_window_id(self) -> int | None:
        """Return the active window ID via xdotool (best-effort), as an integer."""
        try:
            result = subprocess.run(
                ["xdotool", "getactivewindow"],
                capture_output=True,
                text=True,
                timeout=3,
            )
            raw = result.stdout.strip()
            if raw:
                return int(raw)
        except (FileNotFoundError, subprocess.TimeoutExpired, OSError, ValueError):
            pass
        return None

    # ------------------------------------------------------------------
    # /proc fallback (portable, no desktop required)
    # ------------------------------------------------------------------

    def _from_proc(self) -> list[WindowEvent]:
        """
        Enumerate interesting processes from /proc.

        Looks for known terminal/editor/browser comm names.
        Does not require a window manager or display server.
        """
        events: list[WindowEvent] = []

        try:
            pids = [int(p) for p in os.listdir("/proc") if p.isdigit()]
        except OSError:
            return []

        for pid in pids:
            comm = _proc_comm(pid)
            if not comm:
                continue
            app_class = _classify_app(comm)
            if app_class == "other":
                continue

            cwd = _proc_cwd(pid)
            repo_root = _find_git_root(cwd) if cwd else None

            events.append(
                WindowEvent(
                    window_id=f"proc:{pid}",
                    app=app_class,
                    title=comm,
                    pid=pid,
                    cwd=cwd,
                    repo_root=repo_root,
                    focus_state="background",
                    context_confidence=50 if repo_root else 20,
                )
            )

        return events
