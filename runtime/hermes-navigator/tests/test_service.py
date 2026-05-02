# Ref: jgwill/Miadi#265
"""Tests for Hermes Navigator user-service helpers."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from click.testing import CliRunner

from hermes_navigator.cli import main
from hermes_navigator.service import ServiceResult, render_user_service, user_service_path


def test_render_user_service_uses_python_module_entrypoint() -> None:
    unit = render_user_service(
        interval=2.5,
        state_home=Path("/tmp/hnavig-home"),
        python_executable="/usr/bin/python3",
    )

    assert "ExecStart=/usr/bin/python3 -m hermes_navigator.cli daemon --interval 2.5" in unit
    assert "Environment=HNAVIG_HOME=/tmp/hnavig-home" in unit
    assert "Restart=on-failure" in unit


def test_user_service_path_honors_xdg_config_home(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))

    assert user_service_path() == (
        tmp_path / "config" / "systemd" / "user" / "hermes-navigator.service"
    )


def test_cli_service_install_writes_unit_and_reloads_systemd(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path / "hermes"))
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*args: str) -> ServiceResult:
        calls.append(args)
        return ServiceResult(returncode=0)

    runner = CliRunner()
    with patch("hermes_navigator.cli.systemctl_user", side_effect=fake_systemctl):
        result = runner.invoke(main, ["service", "install", "--interval", "1.5"])

    assert result.exit_code == 0
    assert calls == [("daemon-reload",)]
    unit = user_service_path().read_text()
    assert "hermes_navigator.cli daemon --interval 1.5" in unit


def test_cli_service_install_now_enables_service(
    tmp_path: Path, monkeypatch
) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "config"))
    calls: list[tuple[str, ...]] = []

    def fake_systemctl(*args: str) -> ServiceResult:
        calls.append(args)
        return ServiceResult(returncode=0)

    runner = CliRunner()
    with patch("hermes_navigator.cli.systemctl_user", side_effect=fake_systemctl):
        result = runner.invoke(main, ["service", "install", "--now"])

    assert result.exit_code == 0
    assert calls == [
        ("daemon-reload",),
        ("enable", "--now", "hermes-navigator.service"),
    ]
