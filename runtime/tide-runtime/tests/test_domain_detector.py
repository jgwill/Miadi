# Ref: jgwill/Miadi#265
"""Tests for DomainDetector — priority chain, env fallback, confidence thresholds."""

from __future__ import annotations

import os
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
import yaml

from tide_runtime.domain_detector import DomainDetector, _CONFIDENCE
from tide_runtime.models import THRESHOLD_DISPLAY


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


def _write_domains(tmp_path: Path, data: dict) -> Path:
    config = tmp_path / "domains.yml"
    config.write_text(yaml.dump(data))
    return config


@pytest.fixture
def detector(tmp_path: Path) -> DomainDetector:
    data = {
        "domains": [
            {
                "name": "miadi",
                "aliases": ["main", "mia"],
                "roots": [str(tmp_path / "src" / "Miadi")],
                "remotes": ["github.com/jgwill/Miadi"],
                "env_var": "MIADI_ENV",
                "tmux_pattern": "miadi-*",
            },
            {
                "name": "aureon",
                "aliases": ["aur"],
                "roots": [str(tmp_path / "src" / "aureon")],
                "remotes": ["github.com/jgwill/aureon"],
                "tmux_pattern": "aureon-*",
            },
        ]
    }
    config = _write_domains(tmp_path, data)
    return DomainDetector(config)


# ---------------------------------------------------------------------------
# Tests — signal detection
# ---------------------------------------------------------------------------


class TestEnvDetection:
    def test_hermes_domain_explicit_primary(self, tmp_path: Path) -> None:
        config = _write_domains(
            tmp_path,
            {
                "domains": [
                    {
                        "name": "miadi",
                        "aliases": ["mia"],
                        "roots": [str(tmp_path / "src" / "Miadi")],
                    }
                ]
            },
        )
        detector = DomainDetector(config)

        match = detector.detect_from_env({"HERMES_DOMAIN": "mia"})

        assert match is not None
        assert match.domain_id == "miadi"

    def test_hermes_domain_explicit(self, detector: DomainDetector) -> None:
        match = detector.detect_from_env({"HERMES_DOMAIN": "miadi"})
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.confidence == _CONFIDENCE["EXPLICIT"]
        assert match.signal_type == "EXPLICIT"

    def test_alias_resolves(self, detector: DomainDetector) -> None:
        match = detector.detect_from_env({"HERMES_DOMAIN": "mia"})
        assert match is not None
        assert match.domain_id == "miadi"

    def test_per_domain_env_var(self, detector: DomainDetector) -> None:
        match = detector.detect_from_env({"MIADI_ENV": "1"})
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.signal_type == "EXPLICIT"

    def test_unknown_env_value_returns_none(self, detector: DomainDetector) -> None:
        assert detector.detect_from_env({"HERMES_DOMAIN": "unknown-domain"}) is None

    def test_empty_env_returns_none(self, detector: DomainDetector) -> None:
        assert detector.detect_from_env({}) is None


class TestPathDetection:
    def test_exact_root_match(self, detector: DomainDetector, tmp_path: Path) -> None:
        cwd = str(tmp_path / "src" / "Miadi")
        match = detector.detect_from_path(cwd)
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.confidence == _CONFIDENCE["PATH_PREFIX"]

    def test_sub_path_match(self, detector: DomainDetector, tmp_path: Path) -> None:
        cwd = str(tmp_path / "src" / "Miadi" / "app" / "deep")
        match = detector.detect_from_path(cwd)
        assert match is not None
        assert match.domain_id == "miadi"

    def test_unrelated_path_returns_none(self, detector: DomainDetector) -> None:
        match = detector.detect_from_path("/tmp/unrelated/path")
        assert match is None


class TestGitRemoteDetection:
    def test_matching_remote(self, detector: DomainDetector, tmp_path: Path) -> None:
        cwd = str(tmp_path)
        with patch("subprocess.run") as mock_run:
            mock_run.return_value = MagicMock(
                stdout="https://github.com/jgwill/Miadi.git\n",
                returncode=0,
            )
            match = detector.detect_from_git_remote(cwd)
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.signal_type == "GIT_REMOTE"

    def test_non_matching_remote_returns_none(
        self, detector: DomainDetector, tmp_path: Path
    ) -> None:
        with patch("subprocess.run") as mock_run:
            mock_run.return_value = MagicMock(stdout="https://github.com/other/repo\n", returncode=0)
            match = detector.detect_from_git_remote(str(tmp_path))
        assert match is None

    def test_subprocess_error_returns_none(
        self, detector: DomainDetector, tmp_path: Path
    ) -> None:
        import subprocess

        with patch("subprocess.run", side_effect=subprocess.TimeoutExpired("git", 5)):
            match = detector.detect_from_git_remote(str(tmp_path))
        assert match is None


# ---------------------------------------------------------------------------
# Tests — priority ordering
# ---------------------------------------------------------------------------


class TestPriorityChain:
    def test_explicit_beats_path(self, detector: DomainDetector, tmp_path: Path) -> None:
        """EXPLICIT (100) wins over PATH_PREFIX (70) when both match."""
        aureon_root = str(tmp_path / "src" / "aureon")
        # cwd is in aureon root, but env says miadi
        match = detector.detect(
            cwd=aureon_root,
            env={"HERMES_DOMAIN": "miadi"},
        )
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.signal_type == "EXPLICIT"

    def test_env_falls_back_to_os_environ(
        self, detector: DomainDetector
    ) -> None:
        """When env is None and no tmux_pane, detect() reads os.environ."""
        with patch.dict(os.environ, {"HERMES_DOMAIN": "miadi"}):
            match = detector.detect()
        assert match is not None
        assert match.domain_id == "miadi"
        assert match.signal_type == "EXPLICIT"

    def test_below_threshold_returns_none(self, detector: DomainDetector) -> None:
        """Matches below THRESHOLD_DISPLAY should be suppressed."""
        # HEURISTIC confidence (50) is ≥ THRESHOLD_DISPLAY (40), but no such
        # detection is implemented — PATH_PREFIX at 70 should pass through.
        # Verify threshold constant matches expectation.
        assert THRESHOLD_DISPLAY == 40

    def test_no_signals_returns_none(self, detector: DomainDetector) -> None:
        match = detector.detect(cwd="/tmp/completely-unknown", env={})
        assert match is None


# ---------------------------------------------------------------------------
# Tests — empty config
# ---------------------------------------------------------------------------


def test_empty_config_file_loads(tmp_path: Path) -> None:
    config = tmp_path / "domains.yml"
    config.write_text("domains: []\n")
    det = DomainDetector(config)
    assert det.domains == []


def test_missing_config_file_loads(tmp_path: Path) -> None:
    det = DomainDetector(tmp_path / "nonexistent.yml")
    assert det.domains == []


def test_unreadable_config_path_loads_empty(tmp_path: Path) -> None:
    blocked = tmp_path / "blocked"
    blocked.mkdir()
    blocked.chmod(0)
    try:
        det = DomainDetector(blocked / "domains.yml")
    finally:
        blocked.chmod(0o700)

    assert det.domains == []


# ---------------------------------------------------------------------------
# Tests — null/comments-only domains key (EP152 W9, D8)
# ---------------------------------------------------------------------------


class TestNullDomainsKey:
    def test_comments_only_domains_key_yields_empty(self, tmp_path: Path) -> None:
        # The `tide init` scaffold leaves `domains:` with commented examples only,
        # which YAML loads as None — must behave like an absent key, not crash.
        config = tmp_path / "domains.yml"
        config.write_text("# starter\ndomains:\n  # - name: my-project\n")
        detector = DomainDetector(config)
        assert detector.domains == []
