# Ref: jgwill/Miadi#265
"""Configuration management for Hermes Navigator."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

import yaml

from hermes_navigator.models import NavigatorMode
from hermes_navigator.paths import get_config_dir

DEFAULT_CONFIG_DIR = get_config_dir()


def _default_domains_config_path() -> Path:
    config_dir = get_config_dir()
    preferred = config_dir / "domains.yml"
    deprecated = config_dir / "universes.yml"
    if preferred.exists() or not deprecated.exists():
        return preferred
    return deprecated


def _default_workspace_db_path() -> Path:
    config_dir = get_config_dir()
    preferred = config_dir / "workspaces.db"
    deprecated = config_dir / "scenes.db"
    if preferred.exists() or not deprecated.exists():
        return preferred
    return deprecated


@dataclass
class NavigatorConfig:
    """Runtime configuration for Hermes Navigator."""

    mode: NavigatorMode = NavigatorMode.OBSERVER
    daemon_interval: float = 5.0
    session_db_path: Path = field(
        default_factory=lambda: get_config_dir() / "sessions.db"
    )
    scene_db_path: Path = field(
        default_factory=_default_workspace_db_path
    )
    context_log_path: Path = field(
        default_factory=lambda: get_config_dir() / "context" / "log.ndjson"
    )
    universes_config_path: Path = field(
        default_factory=_default_domains_config_path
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

    @property
    def domains_config_path(self) -> Path:
        """Preferred alias for universes_config_path."""
        return self.universes_config_path

    @domains_config_path.setter
    def domains_config_path(self, value: Path) -> None:
        self.universes_config_path = value

    @property
    def workspace_db_path(self) -> Path:
        """Preferred alias for scene_db_path."""
        return self.scene_db_path

    @workspace_db_path.setter
    def workspace_db_path(self, value: Path) -> None:
        self.scene_db_path = value


def _expand(value: str) -> Path:
    """Expand ~ and env vars in a path string."""
    return Path(os.path.expandvars(os.path.expanduser(value)))


def _parse_controller_enabled_at(value: str) -> datetime | None:
    """Parse a persisted controller enable timestamp as UTC."""
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _controller_ttl_expired(config: NavigatorConfig) -> bool:
    """Return True when active-controller mode has exceeded its TTL."""
    if config.mode != NavigatorMode.ACTIVE_CONTROLLER:
        return False
    if config.controller_ttl_minutes <= 0:
        return False

    enabled_at = _parse_controller_enabled_at(config.controller_enabled_at)
    if enabled_at is None:
        return True

    expires_at = enabled_at + timedelta(minutes=config.controller_ttl_minutes)
    return datetime.now(timezone.utc) >= expires_at


def _downgrade_expired_controller(config: NavigatorConfig, config_dir: Path) -> None:
    """Persist observer mode when a loaded controller lease has expired."""
    if not _controller_ttl_expired(config):
        return

    config.mode = NavigatorMode.OBSERVER
    config.controller_enabled_at = ""
    save_config(config, config_dir=config_dir)

    from hermes_navigator.audit import AuditLogger

    AuditLogger(audit_dir=config_dir / "audit").log_mode_expired()


def load_config(config_dir: Path | None = None) -> NavigatorConfig:
    """
    Load navigator config from the navigator state directory.
    Falls back to defaults for any missing keys.
    """
    base = config_dir or get_config_dir()
    config_file = base / "config.yml"

    cfg = NavigatorConfig()

    try:
        config_exists = config_file.exists()
    except (OSError, PermissionError):
        return cfg

    if not config_exists:
        return cfg

    try:
        with config_file.open() as fh:
            raw = yaml.safe_load(fh) or {}
    except (OSError, PermissionError):
        return cfg

    if "mode" in raw:
        cfg.mode = NavigatorMode(raw["mode"])
    if "daemon_interval" in raw:
        cfg.daemon_interval = float(raw["daemon_interval"])
    if "session_db" in raw:
        cfg.session_db_path = _expand(raw["session_db"])
    if "workspace_db" in raw:
        cfg.workspace_db_path = _expand(raw["workspace_db"])
    elif "scene_db" in raw:
        cfg.workspace_db_path = _expand(raw["scene_db"])
    if "context_log" in raw:
        cfg.context_log_path = _expand(raw["context_log"])
    if "domains_config" in raw:
        cfg.domains_config_path = _expand(raw["domains_config"])
    elif "universes_config" in raw:
        cfg.domains_config_path = _expand(raw["universes_config"])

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

    _downgrade_expired_controller(cfg, base)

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
        "workspace_db": str(config.workspace_db_path),
        "context_log": str(config.context_log_path),
        "domains_config": str(config.domains_config_path),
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
