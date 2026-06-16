# Ref: jgwill/Miadi#419
"""Daemon protocol-version tests."""

from pathlib import Path

from tide_runtime.config import NavigatorConfig
from tide_runtime.daemon import DAEMON_CONTRACT_VERSION, NavigatorDaemon


def _config(tmp_path: Path) -> NavigatorConfig:
    return NavigatorConfig(
        context_log_path=tmp_path / "context" / "log.ndjson",
        domains_config_path=tmp_path / "domains.yml",
        pid_file_path=tmp_path / "daemon.pid",
        latest_snapshot_path=tmp_path / "context" / "latest.json",
        daemon_socket_path=tmp_path / "daemon.sock",
    )


async def test_daemon_ping_emits_current_contract_version(tmp_path: Path) -> None:
    daemon = NavigatorDaemon(_config(tmp_path))

    response = await daemon._dispatch({
        "contract_version": DAEMON_CONTRACT_VERSION,
        "request_id": "req-1",
        "action": "ping",
    })

    assert response == {
        "contract_version": DAEMON_CONTRACT_VERSION,
        "request_id": "req-1",
        "ok": True,
        "data": "pong",
    }


async def test_daemon_accepts_older_versioned_envelopes_during_v2_migration(
    tmp_path: Path,
) -> None:
    daemon = NavigatorDaemon(_config(tmp_path))

    response = await daemon._dispatch({
        "contract_version": "older.daemon.contract.v1",
        "request_id": "legacy-req",
        "action": "ping",
    })

    assert response["contract_version"] == DAEMON_CONTRACT_VERSION
    assert response["request_id"] == "legacy-req"
    assert response["ok"] is True
    assert response["data"] == "pong"
