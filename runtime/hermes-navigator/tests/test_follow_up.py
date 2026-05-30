# Ref: jgwill/Miadi#265
"""
Tests for new features added in the follow-up implementation pass:
  - DomainConfig direction/relations fields and YAML round-trip
  - DomainRelation model
  - AuditLogger events
  - SessionStore.get_session (read-only)
  - daemon single-instance PID detection logic
  - context_engine atomic latest.json write
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import pytest
import yaml
from click.testing import CliRunner

from hermes_navigator.audit import AuditLogger
from hermes_navigator.cli import main
from hermes_navigator.config import NavigatorConfig, load_config
from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.daemon import NavigatorDaemon
from hermes_navigator.models import (
    FocusResult,
    NavigatorMode,
    TerminalContext,
    DomainConfig,
    DomainRelation,
)
from hermes_navigator.paths import get_config_dir
from hermes_navigator.scene import SceneStore
from hermes_navigator.session_store import SessionStore
from hermes_navigator.domain_detector import DomainDetector


# ---------------------------------------------------------------------------
# DomainRelation model
# ---------------------------------------------------------------------------


def test_domain_relation_dataclass() -> None:
    rel = DomainRelation(type="learns_from", target="miadi", rationale="Context")
    assert rel.type == "learns_from"
    assert rel.target == "miadi"
    assert rel.rationale == "Context"


def test_domain_relation_minimal() -> None:
    rel = DomainRelation(type="mirrors", target="aureon")
    assert rel.rationale is None


# ---------------------------------------------------------------------------
# DomainConfig direction and relations
# ---------------------------------------------------------------------------


def _write_domains(tmp_path: Path, data: dict) -> Path:
    config = tmp_path / "domains.yml"
    config.write_text(yaml.dump(data))
    return config


def test_domain_config_direction_parsed(tmp_path: Path) -> None:
    data = {
        "domains": [
            {
                "name": "miadi",
                "roots": [str(tmp_path / "src" / "Miadi")],
                "direction": "east",
            }
        ]
    }
    config = _write_domains(tmp_path, data)
    det = DomainDetector(config)
    assert det.domains[0].direction == "east"


def test_domain_config_relations_parsed(tmp_path: Path) -> None:
    data = {
        "domains": [
            {
                "name": "miadi",
                "roots": [str(tmp_path)],
                "relations": [
                    {"type": "teaches", "target": "fourth-domain", "rationale": "Lessons"},
                    {"type": "synchronizes_with", "target": "aureon"},
                ],
            }
        ]
    }
    config = _write_domains(tmp_path, data)
    det = DomainDetector(config)
    u = det.domains[0]
    assert len(u.relations) == 2
    assert u.relations[0].type == "teaches"
    assert u.relations[0].target == "fourth-domain"
    assert u.relations[0].rationale == "Lessons"
    assert u.relations[1].type == "synchronizes_with"
    assert u.relations[1].rationale is None


def test_domain_config_no_optional_fields(tmp_path: Path) -> None:
    """Domains without direction/relations load cleanly with defaults."""
    data = {
        "domains": [
            {"name": "minimal", "roots": [str(tmp_path)]}
        ]
    }
    config = _write_domains(tmp_path, data)
    det = DomainDetector(config)
    u = det.domains[0]
    assert u.direction is None
    assert u.relations == []


def test_full_example_file_parses(tmp_path: Path) -> None:
    """The examples/domains.yml should parse without errors."""
    examples_path = (
        Path(__file__).parent.parent / "examples" / "domains.yml"
    )
    if not examples_path.exists():
        pytest.skip("examples/domains.yml not found")
    det = DomainDetector(examples_path)
    # Should have at least 3 domains
    assert len(det.domains) >= 3
    # ironsilk should be the local system anchor and carry relational metadata.
    ironsilk = next((u for u in det.domains if u.name == "ironsilk"), None)
    assert ironsilk is not None
    assert ironsilk.direction == "east"
    assert len(ironsilk.relations) >= 1


def test_miadi_home_overrides_legacy_config_dir(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "miadi-home"
    monkeypatch.setenv("MIADI_HOME", str(override))
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path / "navigator-home"))
    monkeypatch.setenv("HERMES_HOME", str(tmp_path / "hermes-home"))
    assert get_config_dir() == override.resolve()


def test_hnavig_home_overrides_default_config_dir(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "navigator-home"
    monkeypatch.delenv("MIADI_HOME", raising=False)
    monkeypatch.setenv("HNAVIG_HOME", str(override))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    assert get_config_dir() == override.resolve()


def test_hermes_home_used_when_hnavig_home_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "hermes-home"
    monkeypatch.delenv("MIADI_HOME", raising=False)
    monkeypatch.delenv("HNAVIG_HOME", raising=False)
    monkeypatch.setenv("HERMES_HOME", str(override))
    assert get_config_dir() == override.resolve()


def test_get_config_dir_defaults_to_miadi_navigator(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    home = tmp_path / "home"
    home.mkdir()
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.delenv("MIADI_HOME", raising=False)
    monkeypatch.delenv("HNAVIG_HOME", raising=False)
    monkeypatch.delenv("HERMES_HOME", raising=False)
    assert get_config_dir() == home / ".miadi" / "navigator"


def test_default_stores_follow_hnavig_home(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "demo-home"
    monkeypatch.delenv("MIADI_HOME", raising=False)
    monkeypatch.setenv("HNAVIG_HOME", str(override))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    session_store = SessionStore()
    scene_store = SceneStore()
    audit = AuditLogger()

    domains = _write_domains(
        tmp_path, {"domains": [{"name": "miadi", "roots": [str(tmp_path)]}]}
    )
    detector = DomainDetector(domains)
    engine = ContextEngine(detector)

    assert session_store._db_path == override.resolve() / "sessions.db"
    assert scene_store._db_path == override.resolve() / "scenes.db"
    assert audit._audit_dir == override.resolve() / "audit"
    assert engine._store_path == override.resolve() / "context"


def test_load_config_uses_defaults_when_state_dir_is_unreadable(tmp_path: Path) -> None:
    blocked = tmp_path / "blocked"
    blocked.mkdir()
    blocked.chmod(0)
    try:
        cfg = load_config(blocked)
    finally:
        blocked.chmod(0o700)

    assert cfg.mode == NavigatorMode.OBSERVER


def test_cli_detect_uses_isolated_hnavig_home(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "demo-home"
    monkeypatch.setenv("HNAVIG_HOME", str(override))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    override.mkdir(parents=True, exist_ok=True)

    repo_root = tmp_path / "Miadi"
    repo_root.mkdir()
    _write_domains(
        override,
        {
            "domains": [
                {
                    "name": "miadi",
                    "roots": [str(repo_root)],
                    "remotes": ["github.com/jgwill/Miadi"],
                }
            ]
        },
    )

    runner = CliRunner()
    result = runner.invoke(main, ["detect", "--cwd", str(repo_root), "--format", "json"])

    assert result.exit_code == 0
    payload = json.loads(result.output)
    assert payload["domain_id"] == "miadi"
    assert payload["signal_type"] == "PATH_PREFIX"


def test_load_config_downgrades_expired_controller_mode(tmp_path: Path) -> None:
    enabled_at = datetime.now(timezone.utc) - timedelta(minutes=45)
    config_file = tmp_path / "config.yml"
    config_file.write_text(
        yaml.safe_dump(
            {
                "mode": "controller",
                "controller": {
                    "ttl_minutes": 30,
                    "enabled_at": enabled_at.isoformat(),
                    "persist_across_restart": False,
                },
            }
        )
    )

    cfg = load_config(tmp_path)

    assert cfg.mode == NavigatorMode.OBSERVER
    persisted = yaml.safe_load(config_file.read_text())
    assert persisted["mode"] == "observer"
    assert persisted["controller"]["enabled_at"] == ""

    audit_log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(audit_log.read_text().strip())
    assert record["event"] == "mode.expired"


def test_load_config_keeps_unexpired_controller_mode(tmp_path: Path) -> None:
    enabled_at = datetime.now(timezone.utc) - timedelta(minutes=5)
    (tmp_path / "config.yml").write_text(
        yaml.safe_dump(
            {
                "mode": "controller",
                "controller": {
                    "ttl_minutes": 30,
                    "enabled_at": enabled_at.isoformat(),
                    "persist_across_restart": False,
                },
            }
        )
    )

    cfg = load_config(tmp_path)

    assert cfg.mode == NavigatorMode.ACTIVE_CONTROLLER
    assert not (tmp_path / "audit" / "actions.ndjson").exists()


def test_daemon_startup_downgrades_non_persistent_controller(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    cfg = NavigatorConfig(
        mode=NavigatorMode.ACTIVE_CONTROLLER,
        controller_enabled_at=datetime.now(timezone.utc).isoformat(),
        persist_controller_across_restart=False,
        pid_file_path=tmp_path / "daemon.pid",
        daemon_socket_path=tmp_path / "daemon.sock",
        context_log_path=tmp_path / "context" / "log.ndjson",
        domains_config_path=tmp_path / "domains.yml",
    )

    daemon = NavigatorDaemon(cfg)
    daemon._apply_startup_mode_policy()

    assert cfg.mode == NavigatorMode.OBSERVER
    persisted = yaml.safe_load((tmp_path / "config.yml").read_text())
    assert persisted["mode"] == "observer"

    audit_log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(audit_log.read_text().strip())
    assert record["event"] == "mode.disabled"
    assert record["reason"] == "restart_policy"


def test_cli_mode_controller_requires_interactive_terminal(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)

    runner = CliRunner()
    result = runner.invoke(main, ["mode", "controller"])

    assert result.exit_code == 2
    assert "Requires interactive approval" in result.output


def test_cli_focus_controller_requires_interactive_approval(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("HNAVIG_HOME", str(tmp_path))
    monkeypatch.delenv("HERMES_HOME", raising=False)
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

    proposed = FocusResult(
        domain="miadi",
        terminals_found=[
            TerminalContext(
                pid=123,
                cwd=str(tmp_path),
                tmux_pane="%1",
                domain_id="miadi",
                domain_confidence=80,
            )
        ],
        action_taken="proposed",
        approval_required=True,
        proposed_target_pane="%1",
    )

    runner = CliRunner()
    with patch("hermes_navigator.cli.DomainFocus.focus_domain", return_value=proposed):
        result = runner.invoke(main, ["focus", "miadi"])

    assert result.exit_code == 2
    assert "Approval required" in result.output


def test_scene_snapshot_captures_context_snapshot_id(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    override = tmp_path / "demo-home"
    monkeypatch.setenv("HNAVIG_HOME", str(override))
    monkeypatch.delenv("HERMES_HOME", raising=False)
    override.mkdir(parents=True, exist_ok=True)

    repo_root = tmp_path / "mightyeagle"
    repo_root.mkdir()
    _write_domains(
        override,
        {
            "domains": [
                {
                    "name": "miadi",
                    "roots": [str(repo_root)],
                    "remotes": ["github.com/jgwill/Miadi"],
                }
            ]
        },
    )
    (override / "config.yml").write_text(
        "\n".join(
            [
                "mode: observer",
                f"domains_config: {override / 'domains.yml'}",
                f"session_db: {override / 'sessions.db'}",
                f"scene_db: {override / 'scenes.db'}",
                f"context_log: {override / 'context' / 'log.ndjson'}",
                "",
            ]
        )
    )

    runner = CliRunner()

    activate = runner.invoke(
        main,
        [
            "scene",
            "activate",
            str(repo_root),
            "--issue",
            "jgwill/Miadi#265",
            "--format",
            "json",
        ],
    )
    assert activate.exit_code == 0

    snap = runner.invoke(
        main, ["scene", "snapshot", repo_root.name, "--format", "json"]
    )
    assert snap.exit_code == 0
    snap_payload = json.loads(snap.output)
    context_snapshot_id = snap_payload["context_snapshot_id"]
    assert context_snapshot_id

    latest = override / "context" / "latest.json"
    assert latest.exists()
    latest_payload = json.loads(latest.read_text())
    assert latest_payload["snapshot_id"] == context_snapshot_id


# ---------------------------------------------------------------------------
# AuditLogger
# ---------------------------------------------------------------------------


def test_audit_logger_creates_dir(tmp_path: Path) -> None:
    audit_dir = tmp_path / "audit"
    logger = AuditLogger(audit_dir=audit_dir)
    assert audit_dir.exists()
    # Directory should be user-only (0o700)
    dir_mode = os.stat(audit_dir).st_mode & 0o777
    assert dir_mode == 0o700, f"Expected 0700, got {oct(dir_mode)}"


def test_audit_log_mode_enabled(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_mode_enabled(via="cli", ttl_minutes=30)
    log = tmp_path / "audit" / "actions.ndjson"
    assert log.exists()
    record = json.loads(log.read_text().strip())
    assert record["event"] == "mode.enabled"
    assert record["enabled_via"] == "cli"
    assert record["ttl_minutes"] == 30
    assert "timestamp" in record


def test_audit_log_mode_disabled(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_mode_disabled(via="cli", reason="explicit")
    log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(log.read_text().strip())
    assert record["event"] == "mode.disabled"
    assert record["reason"] == "explicit"


def test_audit_log_proposal_created(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_proposal_created(
        action_id="abc123",
        action_type="focus",
        target_domain="miadi",
        terminal_id="%42",
        command="ls -la",
    )
    log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(log.read_text().strip())
    assert record["event"] == "proposal.created"
    assert record["action_id"] == "abc123"
    assert record["command"] == "ls -la"  # Not sensitive, no redaction


def test_audit_redacts_sensitive_commands(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_proposal_created(
        action_id="sec1",
        action_type="send_keys",
        target_domain="miadi",
        terminal_id="%1",
        command="export SECRET_TOKEN=mysecret123",
    )
    log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(log.read_text().strip())
    assert "mysecret123" not in record["command"]
    assert "<redacted" in record["command"]


def test_audit_multiple_events_appended(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_mode_enabled(via="cli")
    logger.log_mode_disabled(via="cli")
    log = tmp_path / "audit" / "actions.ndjson"
    lines = [l for l in log.read_text().splitlines() if l.strip()]
    assert len(lines) == 2


def test_audit_proposal_approved_uses_sha256(tmp_path: Path) -> None:
    import hashlib
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    cmd = "git status"
    logger.log_proposal_approved(
        action_id="a1",
        target_domain="miadi",
        terminal_id="%1",
        command=cmd,
    )
    log = tmp_path / "audit" / "actions.ndjson"
    record = json.loads(log.read_text().strip())
    expected_sha = hashlib.sha256(cmd.encode()).hexdigest()
    assert record["command_sha256"] == expected_sha


def test_audit_daemon_event(tmp_path: Path) -> None:
    logger = AuditLogger(audit_dir=tmp_path / "audit")
    logger.log_daemon_event("daemon.startup", pid=12345)
    log = tmp_path / "audit" / "daemon.ndjson"
    assert log.exists()
    record = json.loads(log.read_text().strip())
    assert record["event"] == "daemon.startup"
    assert record["pid"] == 12345


# ---------------------------------------------------------------------------
# SessionStore.get_session (read-only)
# ---------------------------------------------------------------------------


@pytest.fixture
def store(tmp_path: Path) -> SessionStore:
    return SessionStore(tmp_path / "test.db")


async def test_get_session_returns_without_updating(store: SessionStore) -> None:
    created = await store.create_session("read-test")
    fetched = await store.get_session("read-test")
    assert fetched is not None
    assert fetched.session_id == created.session_id
    assert fetched.name == "read-test"
    # last_active should NOT change (no resume)
    assert fetched.last_active == created.last_active
    assert fetched.channel_history == []

    # Contrast with resume_session which DOES update last_active and channel_history
    resumed = await store.resume_session("read-test", channel="cli")
    assert resumed is not None
    assert resumed.channel_history == ["cli"]


async def test_get_session_none_for_missing(store: SessionStore) -> None:
    result = await store.get_session("nonexistent")
    assert result is None


async def test_get_session_none_for_archived(store: SessionStore) -> None:
    s = await store.create_session("archive-me")
    await store.archive_session(s.session_id)
    result = await store.get_session("archive-me")
    assert result is None


async def test_get_session_does_not_append_channel(store: SessionStore) -> None:
    """Unlike resume_session, get_session must not modify channel_history."""
    await store.create_session("no-channel-update")
    fetched = await store.get_session("no-channel-update")
    assert fetched is not None
    assert fetched.channel_history == []
    # Call again — still empty
    fetched2 = await store.get_session("no-channel-update")
    assert fetched2 is not None
    assert fetched2.channel_history == []


# ---------------------------------------------------------------------------
# Context engine atomic write
# ---------------------------------------------------------------------------


def test_atomic_latest_json_write(tmp_path: Path) -> None:
    """_persist_snapshot must result in a valid latest.json and no .tmp leftover."""
    from hermes_navigator.models import ContextSnapshot
    from hermes_navigator.context_engine import ContextEngine
    from hermes_navigator.domain_detector import DomainDetector

    config = tmp_path / "domains.yml"
    config.write_text("domains: []\n")
    detector = DomainDetector(config)
    engine = ContextEngine(detector, tmp_path)

    snapshot = ContextSnapshot()
    engine._persist_snapshot(snapshot)

    latest = tmp_path / "latest.json"
    tmp = tmp_path / "latest.json.tmp"

    assert latest.exists()
    assert not tmp.exists(), ".tmp file should be cleaned up after atomic rename"

    data = json.loads(latest.read_text())
    assert "snapshot_id" in data
