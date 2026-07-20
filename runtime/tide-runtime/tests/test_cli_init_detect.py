# Ref: jgwill/Miadi#265
"""CLI init/detect regressions (EP152 W9) — scaffold newline, init→detector boot, unconfigured detect."""

from __future__ import annotations

import json
from pathlib import Path

from click.testing import CliRunner

from tide_runtime.cli import main
from tide_runtime.domain_detector import DomainDetector


def test_init_scaffold_ends_with_real_newline(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    result = CliRunner().invoke(main, ["init"])
    assert result.exit_code == 0
    for name in ("domains.yml", "config.yml"):
        text = (tmp_path / name).read_text()
        assert "\\n" not in text, f"{name} carries a literal backslash-n artifact"
        assert text.endswith("\n")


def test_init_scaffold_boots_domain_detector(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    assert CliRunner().invoke(main, ["init"]).exit_code == 0
    detector = DomainDetector(tmp_path / "domains.yml")
    assert detector.domains == []


def test_detect_json_unconfigured_emits_typed_null(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    result = CliRunner().invoke(main, ["detect", "--format", "json"])
    assert result.exit_code == 0
    assert json.loads(result.output) is None


def test_detect_table_unconfigured_keeps_guidance_and_exit_1(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    result = CliRunner().invoke(main, ["detect"])
    assert result.exit_code == 1
    assert "No domains configured" in result.output
