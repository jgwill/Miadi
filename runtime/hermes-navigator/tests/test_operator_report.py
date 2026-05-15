# Ref: jgwill/Miadi#300
"""Tests for the operator-facing desktop consolidation report."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.models import WindowEvent
from hermes_navigator.operator_report import OperatorReporter
from hermes_navigator.universe_detector import UniverseDetector


class StubObserver:
    def __init__(self, events: list[WindowEvent]) -> None:
        self._events = events

    def enumerate_windows(self) -> list[WindowEvent]:
        return self._events


def test_operator_report_groups_priority_worlds_and_duplicates(tmp_path: Path) -> None:
    events = [
        WindowEvent(
            window_id="0x1",
            app="terminal",
            title="mia@gaia: /usr/local/src/ironsilk",
            cwd="/usr/local/src/ironsilk",
            repo_root="/usr/local/src/ironsilk",
            focus_state="focused",
        ),
        WindowEvent(
            window_id="0x2",
            app="terminal",
            title="mia@gaia: /a/src/Miadi-18",
            cwd="/a/src/Miadi-18",
            repo_root="/a/src/Miadi-18",
        ),
        WindowEvent(
            window_id="0x3",
            app="terminal",
            title="mia@gaia: /a/src/Miadi-18",
            cwd="/a/src/Miadi-18",
            repo_root="/a/src/Miadi-18",
        ),
        WindowEvent(
            window_id="0x9",
            app="terminal",
            title="scratch shell",
            cwd="/tmp",
        ),
        WindowEvent(
            window_id="0x10",
            app="terminal",
            title="mia@gaia: /workspace/repos/miadisabelle/mia-qmd",
            cwd="/workspace/repos/miadisabelle/mia-qmd",
            repo_root="/workspace/repos/miadisabelle/mia-qmd",
        ),
    ]

    reporter = OperatorReporter(
        UniverseDetector(tmp_path / "missing-universes.yml"),
        observer=StubObserver(events),
    )
    report = reporter.build_report()
    worlds = {world.key: world for world in report.worlds}

    assert report.current_focus == "IronSilk"
    assert worlds["ironsilk"].focused is True
    assert len(worlds["miadi"].windows) == 2
    assert worlds["miadi"].duplicate_count == 1
    assert [window.window_id for window in report.unmapped_terminals] == [
        "0x9",
        "0x10",
    ]


def test_cli_operator_report_prints_readable_report(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    win = WindowEvent(
        window_id="0x1",
        app="terminal",
        title="mia@gaia: /usr/local/src/ironsilk",
        cwd="/usr/local/src/ironsilk",
        repo_root="/usr/local/src/ironsilk",
        focus_state="focused",
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.operator_report.DesktopObserver.enumerate_windows",
        return_value=[win],
    ):
        result = runner.invoke(main, ["operator", "report"])

    assert result.exit_code == 0
    assert "Hermes Navigator Operator Report" in result.output
    assert "IronSilk" in result.output
    assert "current focus: IronSilk" in result.output
    assert "/usr/local/src/ironsilk" in result.output


def test_cli_operator_report_json_output(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    win = WindowEvent(
        window_id="0x4",
        app="terminal",
        title="mia@gaia: /usr/local/src/mightyeagle",
        cwd="/usr/local/src/mightyeagle",
        repo_root="/usr/local/src/mightyeagle",
    )

    runner = CliRunner()
    with patch(
        "hermes_navigator.operator_report.DesktopObserver.enumerate_windows",
        return_value=[win],
    ):
        result = runner.invoke(main, ["operator", "report", "--format", "json"])

    assert result.exit_code == 0
    payload = json.loads(result.output)
    worlds = {world["key"]: world for world in payload["worlds"]}
    assert worlds["mighty-eagle"]["windows"] == 1
    assert worlds["mighty-eagle"]["window_events"][0]["window_id"] == "0x4"
