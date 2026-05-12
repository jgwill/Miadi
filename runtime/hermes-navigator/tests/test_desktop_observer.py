# Ref: jgwill/Miadi#250
"""Tests for DesktopObserver — window enumeration strategies."""

from __future__ import annotations

import os
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from hermes_navigator.desktop_observer import (
    DesktopObserver,
    _classify_app,
    _cwd_from_terminal_title,
    _find_git_root,
)
from hermes_navigator.models import WindowEvent


# ---------------------------------------------------------------------------
# _classify_app
# ---------------------------------------------------------------------------


def test_classify_terminal_apps() -> None:
    for app in ("konsole", "xterm", "alacritty", "kitty", "terminator"):
        assert _classify_app(app) == "terminal", f"{app!r} should be terminal"


def test_classify_editor_apps() -> None:
    for app in ("code", "kate", "nvim", "vim"):
        assert _classify_app(app) == "editor", f"{app!r} should be editor"


def test_classify_browser_apps() -> None:
    for app in ("chromium", "firefox", "brave"):
        assert _classify_app(app) == "browser", f"{app!r} should be browser"


def test_classify_unknown() -> None:
    assert _classify_app("totally-unknown-app") == "other"


def test_classify_case_insensitive() -> None:
    assert _classify_app("Konsole") == "terminal"
    assert _classify_app("CODE") == "editor"


# ---------------------------------------------------------------------------
# _find_git_root
# ---------------------------------------------------------------------------


def test_find_git_root_in_repo(tmp_path) -> None:
    """A .git dir at the root should be detected from a subdirectory."""
    (tmp_path / ".git").mkdir()
    sub = tmp_path / "src" / "module"
    sub.mkdir(parents=True)
    root = _find_git_root(str(sub))
    assert root == str(tmp_path)


def test_find_git_root_no_repo(tmp_path) -> None:
    """When there is no repo marker in the candidate chain we return None."""
    scratch = tmp_path / "scratch"
    scratch.mkdir()

    class _NoGitPath(type(Path())):
        def resolve(self):  # type: ignore[override]
            return self

        @property
        def parents(self):  # type: ignore[override]
            return tuple()

    fake = _NoGitPath(str(scratch))
    with patch("hermes_navigator.desktop_observer.Path", _NoGitPath):
        root = _find_git_root(str(fake))
    assert root is None


def test_find_git_root_at_root_itself(tmp_path) -> None:
    """Works when cwd is the repo root."""
    (tmp_path / ".git").mkdir()
    root = _find_git_root(str(tmp_path))
    assert root == str(tmp_path)


def test_find_git_root_skips_unreadable_ancestors(tmp_path) -> None:
    class _PermissionPath(type(Path())):
        def resolve(self):  # type: ignore[override]
            return self

        @property
        def parents(self):  # type: ignore[override]
            return (self / "parent",)

        def exists(self, *args, **kwargs):  # type: ignore[override]
            raise PermissionError("blocked")

    with patch("hermes_navigator.desktop_observer.Path", _PermissionPath):
        assert _find_git_root(str(tmp_path)) is None


# ---------------------------------------------------------------------------
# _cwd_from_terminal_title
# ---------------------------------------------------------------------------


def test_cwd_from_terminator_title_local_host(tmp_path) -> None:
    with patch("hermes_navigator.desktop_observer._local_hostnames",
               return_value={"gaia"}):
        cwd = _cwd_from_terminal_title(f"mia@gaia: {tmp_path}")

    assert cwd == str(tmp_path.resolve())


def test_cwd_from_terminator_title_ignores_remote_host(tmp_path) -> None:
    with patch("hermes_navigator.desktop_observer._local_hostnames",
               return_value={"gaia"}):
        cwd = _cwd_from_terminal_title(f"mia@eury: {tmp_path}")

    assert cwd is None


def test_cwd_from_terminator_title_ignores_unreadable_path(tmp_path) -> None:
    class _PermissionPath(type(Path())):
        def exists(self, *args, **kwargs):  # type: ignore[override]
            raise PermissionError("blocked")

    with (
        patch("hermes_navigator.desktop_observer._local_hostnames",
              return_value={"gaia"}),
        patch("hermes_navigator.desktop_observer.Path", _PermissionPath),
    ):
        cwd = _cwd_from_terminal_title(f"mia@gaia: {tmp_path}")

    assert cwd is None


# ---------------------------------------------------------------------------
# DesktopObserver.enumerate_windows (wmctrl path)
# ---------------------------------------------------------------------------

WMCTRL_OUTPUT = """\
0x04000001  0  1234  0 0 1920 1080  myhost  Konsole
0x04000002  0  5678  0 0 800  600   myhost  kate — myproject
0x04000003  1  9999  0 0 1920 1080  myhost  Firefox
"""

WMCTRL_TERMINATOR_OUTPUT = """\
0x00eaf0d8 -1  5523  0 0 1200 800  gaia  mia@gaia: {cwd}
"""


def test_enumerate_windows_via_wmctrl(tmp_path) -> None:
    (tmp_path / ".git").mkdir()

    def fake_run(args, **kwargs):
        m = MagicMock()
        if "wmctrl" in args:
            m.returncode = 0
            m.stdout = WMCTRL_OUTPUT
        elif "xdotool" in args:
            m.returncode = 0
            m.stdout = "67108865"  # 0x04000001 in decimal
        else:
            m.returncode = 1
            m.stdout = ""
        return m

    with (
        patch("hermes_navigator.desktop_observer.subprocess.run", side_effect=fake_run),
        patch("hermes_navigator.desktop_observer._proc_cwd",
              return_value=str(tmp_path)),
        patch("hermes_navigator.desktop_observer._proc_comm",
              return_value="konsole"),
    ):
        observer = DesktopObserver()
        events = observer.enumerate_windows()

    assert len(events) == 3
    # First window should be focused (matches xdotool active window)
    assert events[0].focus_state == "focused"
    assert events[1].focus_state == "background"
    # repo_root should be populated
    assert events[0].repo_root == str(tmp_path)


def test_enumerate_windows_wmctrl_unavailable() -> None:
    """Falls back to /proc when wmctrl is not installed."""
    with patch("hermes_navigator.desktop_observer.subprocess.run",
               side_effect=FileNotFoundError):
        observer = DesktopObserver()
        # _from_wmctrl returns [] → _from_proc is called
        # In CI there are no terminal processes to find, so result may be []
        events = observer.enumerate_windows()
        assert isinstance(events, list)


def test_enumerate_windows_uses_terminator_title_cwd(tmp_path) -> None:
    (tmp_path / ".git").mkdir()
    parent_cwd = tmp_path.parent

    def fake_run(args, **kwargs):
        m = MagicMock()
        if "wmctrl" in args:
            m.returncode = 0
            m.stdout = WMCTRL_TERMINATOR_OUTPUT.format(cwd=tmp_path)
        elif "xdotool" in args:
            m.returncode = 0
            m.stdout = ""
        else:
            m.returncode = 1
            m.stdout = ""
        return m

    with (
        patch("hermes_navigator.desktop_observer.subprocess.run", side_effect=fake_run),
        patch("hermes_navigator.desktop_observer._proc_cwd",
              return_value=str(parent_cwd)),
        patch("hermes_navigator.desktop_observer._proc_comm",
              return_value="terminator"),
        patch("hermes_navigator.desktop_observer._local_hostnames",
              return_value={"gaia"}),
    ):
        observer = DesktopObserver()
        events = observer.enumerate_windows()

    assert len(events) == 1
    assert events[0].app == "terminal"
    assert events[0].cwd == str(tmp_path.resolve())
    assert events[0].repo_root == str(tmp_path)


# ---------------------------------------------------------------------------
# DesktopObserver._from_proc fallback
# ---------------------------------------------------------------------------


def test_from_proc_filters_unknown_apps() -> None:
    """_from_proc should skip PIDs with comm='other'."""

    def fake_listdir(path):
        return ["1", "2", "3", "not-a-pid"]

    def fake_comm(pid):
        return {1: "konsole", 2: "unknown-daemon", 3: "code"}.get(pid, "")

    with (
        patch("hermes_navigator.desktop_observer.os.listdir", side_effect=fake_listdir),
        patch("hermes_navigator.desktop_observer._proc_comm", side_effect=fake_comm),
        patch("hermes_navigator.desktop_observer._proc_cwd", return_value=None),
    ):
        observer = DesktopObserver()
        events = observer._from_proc()

    apps = [e.app for e in events]
    assert "terminal" in apps   # konsole
    assert "editor" in apps     # code
    # unknown-daemon should not appear
    assert all(e.app != "other" for e in events)


# ---------------------------------------------------------------------------
# WindowEvent.to_dict
# ---------------------------------------------------------------------------


def test_window_event_to_dict_round_trip() -> None:
    ev = WindowEvent(
        window_id="0x123",
        app="terminal",
        title="Konsole",
        pid=42,
        cwd="/home/user/src",
        repo_root="/home/user/src",
        focus_state="focused",
        context_confidence=70,
    )
    d = ev.to_dict()
    assert d["window_id"] == "0x123"
    assert d["app"] == "terminal"
    assert d["pid"] == 42
    assert d["focus_state"] == "focused"
    assert d["context_confidence"] == 70
    assert d["timestamp"]  # auto-generated
