# Ref: jgwill/Miadi#250, jgwill/Miadi#265
"""Tests for desktop window focus mapping and activation."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import yaml
from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.desktop_focus import DesktopFocus
from hermes_navigator.models import WindowEvent
from hermes_navigator.universe_detector import UniverseDetector


class StubObserver:
    def __init__(self, events: list[WindowEvent]) -> None:
        self._events = events

    def enumerate_windows(self) -> list[WindowEvent]:
        return self._events


def _write_universes(tmp_path: Path, repo_root: Path) -> Path:
    config = tmp_path / "universes.yml"
    config.write_text(
        yaml.safe_dump(
            {
                "universes": [
                    {
                        "name": "miadi",
                        "aliases": ["mia"],
                        "roots": [str(repo_root)],
                    }
                ]
            }
        )
    )
    return config


def test_desktop_focus_lists_windows_for_universe(tmp_path: Path) -> None:
    repo = tmp_path / "Miadi"
    repo.mkdir()
    config = _write_universes(tmp_path, repo)
    observer = StubObserver(
        [
            WindowEvent(
                window_id="0x1",
                app="terminal",
                title="mia@gaia: Miadi",
                cwd=str(repo),
                repo_root=str(repo),
                context_confidence=70,
            ),
            WindowEvent(
                window_id="0x2",
                app="terminal",
                title="mia@gaia: other",
                cwd=str(tmp_path),
                repo_root=None,
                context_confidence=40,
            ),
        ]
    )

    focus = DesktopFocus(UniverseDetector(config), observer=observer)
    windows = focus.list_universe_windows("mia")

    assert [w.window_id for w in windows] == ["0x1"]
    assert windows[0].universe_id == "miadi"
    assert windows[0].universe_confidence == 70


def test_desktop_focus_activate_uses_wmctrl() -> None:
    focus = DesktopFocus(UniverseDetector(Path("/missing/universes.yml")))
    with patch("hermes_navigator.desktop_focus.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0)
        assert focus.activate_window("0x123") is True

    run.assert_called_once()
    assert run.call_args.args[0] == ["wmctrl", "-ia", "0x123"]


def test_cli_desktop_focus_lists_windows(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    repo = tmp_path / "Miadi"
    repo.mkdir()
    _write_universes(tmp_path, repo)

    win = WindowEvent(
        window_id="0x1",
        app="terminal",
        title="mia@gaia: Miadi",
        cwd=str(repo),
        repo_root=str(repo),
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.DesktopFocus.list_universe_windows",
        return_value=[win],
    ):
        result = runner.invoke(main, ["focus", "miadi", "--desktop"])

    assert result.exit_code == 0
    assert "Desktop Windows: miadi" in result.output
    assert "0x1" in result.output


def test_cli_desktop_focus_json_output(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    repo = tmp_path / "Miadi"
    repo.mkdir()
    _write_universes(tmp_path, repo)

    win = WindowEvent(
        window_id="0x1",
        app="terminal",
        title="mia@gaia: Miadi",
        cwd=str(repo),
        repo_root=str(repo),
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.DesktopFocus.list_universe_windows",
        return_value=[win],
    ):
        result = runner.invoke(
            main,
            ["focus", "miadi", "--desktop", "--format", "json"],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["universe"] == "miadi"
    assert payload["windows"][0]["window_id"] == "0x1"


def test_cli_desktop_activation_reports_unknown_window(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    repo = tmp_path / "Miadi"
    repo.mkdir()
    _write_universes(tmp_path, repo)
    win = WindowEvent(
        window_id="0x1",
        app="terminal",
        title="mia@gaia: Miadi",
        cwd=str(repo),
        repo_root=str(repo),
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.DesktopFocus.list_universe_windows",
        return_value=[win],
    ):
        result = runner.invoke(
            main,
            ["focus", "miadi", "--desktop", "--activate", "--window-id", "0x2"],
        )

    assert result.exit_code == 1
    assert "Window not found" in result.output


def test_cli_desktop_activation_requires_interactive_approval(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    repo = tmp_path / "Miadi"
    repo.mkdir()
    _write_universes(tmp_path, repo)
    (tmp_path / "config.yml").write_text(
        yaml.safe_dump(
            {
                "mode": "controller",
                "controller": {
                    "ttl_minutes": 0,
                    "enabled_at": datetime.now(timezone.utc).isoformat(),
                    "persist_across_restart": True,
                },
            }
        )
    )
    win = WindowEvent(
        window_id="0x1",
        app="terminal",
        title="mia@gaia: Miadi",
        cwd=str(repo),
        repo_root=str(repo),
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.cli.DesktopFocus.list_universe_windows",
        return_value=[win],
    ):
        result = runner.invoke(main, ["focus", "miadi", "--desktop", "--activate"])

    assert result.exit_code == 2
    assert "Approval required" in result.output
