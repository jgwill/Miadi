# Ref: jgwill/Miadi#265
"""Configuration management for Hermes Navigator."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from hermes_navigator.models import NavigatorMode
from hermes_navigator.paths import get_config_dir

DEFAULT_CONFIG_DIR = get_config_dir()


@dataclass
class NavigatorConfig:
    """Runtime configuration for Hermes Navigator."""

    mode: NavigatorMode = NavigatorMode.OBSERVER
    daemon_interval: float = 5.0
    session_db_path: Path = field(
        default_factory=lambda: get_config_dir() / "sessions.db"
    )
    scene_db_path: Path = field(
        default_factory=lambda: get_config_dir() / "scenes.db"
    )
    context_log_path: Path = field(
        default_factory=lambda: get_config_dir() / "context" / "log.ndjson"
    )
    universes_config_path: Path = field(
        default_factory=lambda: get_config_dir() / "universes.yml"
    )
    pid_file_path: Path = field(
        default_factory=lambda: get_config_dir() / "daemon.pid"
    )
    latest_snapshot_path: Path = field(
        default_factory=lambda: get_config_dir() / "context" / "latest.json"
    )
    daemon_socket_path: Path = field(
        default_factory=lambda: get_config_dir() / "daemon.sock"
    )
    # Controller safety policy (07-mode-and-safety.spec.md)
    controller_ttl_minutes: int = 30          # 0 = no expiry
    controller_enabled_at: str = ""           # ISO-8601 when controller was last enabled
    persist_controller_across_restart: bool = False  # off by default
    # Telegram (Phase 3 / R6b)
    telegram_enabled: bool = False
    telegram_token: str = ""                  # must be set outside repo config
    telegram_allowlist: list[str] = field(default_factory=list)  # user IDs
    telegram_remote_approval: bool = False    # disabled by default


def _expand(value: str) -> Path:
    """Expand ~ and env vars in a path string."""
    return Path(os.path.expandvars(os.path.expanduser(value)))


def load_config(config_dir: Path | None = None) -> NavigatorConfig:
    """
    Load navigator config from the navigator state directory.
    Falls back to defaults for any missing keys.
    """
    base = config_dir or get_config_dir()
    config_file = base / "config.yml"

    cfg = NavigatorConfig()

    if not config_file.exists():
        return cfg

    with config_file.open() as fh:
        raw = yaml.safe_load(fh) or {}

    if "mode" in raw:
        cfg.mode = NavigatorMode(raw["mode"])
    if "daemon_interval" in raw:
        cfg.daemon_interval = float(raw["daemon_interval"])
    if "session_db" in raw:
        cfg.session_db_path = _expand(raw["session_db"])
    if "context_log" in raw:
        cfg.context_log_path = _expand(raw["context_log"])
    if "universes_config" in raw:
        cfg.universes_config_path = _expand(raw["universes_config"])

    controller_cfg = raw.get("controller", {})
    cfg.controller_ttl_minutes = int(controller_cfg.get("ttl_minutes", 30))
    cfg.controller_enabled_at = str(controller_cfg.get("enabled_at", ""))
    cfg.persist_controller_across_restart = bool(
        controller_cfg.get("persist_across_restart", False)
    )

    telegram = raw.get("telegram", {})
    cfg.telegram_enabled = bool(telegram.get("enabled", False))
    cfg.telegram_token = str(telegram.get("token", ""))
    cfg.telegram_allowlist = [str(u) for u in telegram.get("allowlist", [])]
    cfg.telegram_remote_approval = bool(telegram.get("remote_approval", False))

    return cfg


def save_config(config: NavigatorConfig, config_dir: Path | None = None) -> None:
    """Persist config to the navigator state directory."""
    base = config_dir or get_config_dir()
    base.mkdir(parents=True, exist_ok=True)
    config_file = base / "config.yml"

    raw = {
        "mode": config.mode.value,
        "daemon_interval": config.daemon_interval,
        "session_db": str(config.session_db_path),
        "context_log": str(config.context_log_path),
        "universes_config": str(config.universes_config_path),
        "controller": {
            "ttl_minutes": config.controller_ttl_minutes,
            "enabled_at": config.controller_enabled_at,
            "persist_across_restart": config.persist_controller_across_restart,
        },
        "telegram": {
            "enabled": config.telegram_enabled,
            "token": config.telegram_token,
            "allowlist": config.telegram_allowlist,
            "remote_approval": config.telegram_remote_approval,
        },
    }

    with config_file.open("w") as fh:
        yaml.safe_dump(raw, fh, default_flow_style=False)
