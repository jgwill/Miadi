# Ref: jgwill/Miadi#326
"""Tests for the Tide Runtime doctor/release gate."""

from __future__ import annotations

import json
from pathlib import Path
import tomllib
from unittest.mock import AsyncMock, patch

from click.testing import CliRunner

from tide_runtime import __version__
from tide_runtime.cli import main
from tide_runtime.daemon import DAEMON_CONTRACT_VERSION


def test_cli_doctor_json_reports_release_gate_surfaces(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    (tmp_path / "domains.yml").write_text("domains: []\n")
    (tmp_path / "context").mkdir()
    (tmp_path / "context" / "latest.json").write_text("{}")

    runner = CliRunner()
    daemon_query = AsyncMock(return_value={"ok": True, "data": "pong"})
    with patch(
        "tide_runtime.release_gate.installed_package_version",
        return_value="0.9.10",
    ), patch(
        "tide_runtime.release_gate.shutil.which",
        return_value="/usr/bin/tmux",
    ), patch(
        "tide_runtime.release_gate.query_daemon",
        new=daemon_query,
    ):
        result = runner.invoke(
            main,
            ["doctor", "--release-target", "0.9.10", "--format", "json", "--strict"],
        )

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["ok"] is True
    checks = {check["name"]: check for check in payload["checks"]}
    assert checks["package_version"]["status"] == "ok"
    assert checks["tmux_binary"]["status"] == "ok"
    assert checks["daemon_ping"]["status"] == "ok"
    assert checks["cli_surfaces"]["status"] == "ok"
    daemon_query.assert_awaited_once()
    daemon_request = daemon_query.await_args.args[0]
    assert daemon_request["contract_version"] == DAEMON_CONTRACT_VERSION


def test_cli_doctor_strict_fails_on_version_mismatch(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    runner = CliRunner()
    with patch(
        "tide_runtime.release_gate.installed_package_version",
        return_value="0.1.6",
    ), patch(
        "tide_runtime.release_gate.shutil.which",
        return_value="/usr/bin/tmux",
    ):
        result = runner.invoke(
            main,
            ["doctor", "--release-target", "0.9.10", "--format", "json", "--strict"],
        )

    assert result.exit_code == 1
    payload = json.loads(result.output)
    checks = {check["name"]: check for check in payload["checks"]}
    assert checks["package_version"]["status"] == "fail"


def test_source_version_and_cli_help_are_reconciled(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    pyproject = tomllib.loads(
        Path(__file__).resolve().parents[1].joinpath("pyproject.toml").read_text()
    )
    # The two must AGREE — not match a literal frozen in this file. Pinning the
    # version here made the test fail on every bump for a reason that has nothing
    # to do with what it is guarding, so the honest reading of a red run was
    # ambiguous: drift, or just a release. It was red on 0.9.32 because bump.py
    # only ever rewrote pyproject.toml, and that disagreement shipped — the
    # published 0.9.32 wheel carries __version__ = "0.9.31".
    assert pyproject["project"]["version"] == __version__
    assert pyproject["project"]["scripts"]["tide"] == "tide_runtime.cli:main"
    assert set(pyproject["project"]["scripts"]) == {"tide"}

    result = CliRunner().invoke(main, ["--help"])

    assert result.exit_code == 0
    assert "tide — ironsilk domain/workspace context management" in result.output
    assert "compatibility alias" not in result.output
    assert "domain/workspace context management" in result.output
    assert "workspace" in result.output
    assert "scene" in result.output
    assert "project" in result.output
    assert "studio" in result.output
    assert "multiverse context management" not in result.output


def test_init_writes_domains_registry(
    tmp_path: Path,
    monkeypatch,
) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))

    result = CliRunner().invoke(main, ["init"])

    assert result.exit_code == 0
    assert tmp_path.joinpath("config.yml").exists()
    assert tmp_path.joinpath("domains.yml").exists()
    assert "domains_config" in tmp_path.joinpath("config.yml").read_text()
