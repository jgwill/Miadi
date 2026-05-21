# Ref: jgwill/Miadi#337
"""
Domain Detector — R1 of Hermes Navigator.

Preferred taxonomy:
  domain -> workspace -> session -> pane

Compatibility:
  universe remains a deprecated config/API alias for the 0.9.x release cycle.
"""

from __future__ import annotations

import fnmatch
import os
import subprocess
from pathlib import Path

import yaml

from hermes_navigator.models import (
    DomainConfig,
    DomainMatch,
    DomainRelation,
    THRESHOLD_DISPLAY,
)
from hermes_navigator.paths import get_config_dir

_CONFIDENCE = {
    "EXPLICIT": 100,
    "TMUX_NAME": 90,
    "ZELLIJ_EVENT": 85,
    "GIT_REMOTE": 80,
    "PATH_PREFIX": 70,
    "HEURISTIC": 50,
}


def _default_config_path() -> Path:
    config_dir = get_config_dir()
    preferred = config_dir / "domains.yml"
    deprecated = config_dir / "universes.yml"
    if preferred.exists() or not deprecated.exists():
        return preferred
    return deprecated


def _compat_config_path(config_path: Path) -> Path:
    try:
        if config_path.exists():
            return config_path
    except (OSError, PermissionError):
        return config_path
    if config_path.name == "domains.yml":
        deprecated = config_path.with_name("universes.yml")
        try:
            if deprecated.exists():
                return deprecated
        except (OSError, PermissionError):
            return config_path
    return config_path


class DomainDetector:
    """
    Detects which domain a terminal, pane, or working directory belongs to.
    Loads domain definitions from the navigator state directory.
    """

    def __init__(self, config_path: Path | None = None) -> None:
        self._config_path = _compat_config_path(config_path or _default_config_path())
        self._domains: list[DomainConfig] = []
        self.load_domains()

    # ------------------------------------------------------------------
    # Config loading
    # ------------------------------------------------------------------

    def load_domains(self) -> list[DomainConfig]:
        """Load domain definitions from the YAML registry."""
        try:
            config_exists = self._config_path.exists()
        except (OSError, PermissionError):
            self._domains = []
            return self._domains

        if not config_exists:
            self._domains = []
            return self._domains

        try:
            with self._config_path.open() as fh:
                raw = yaml.safe_load(fh) or {}
        except (OSError, PermissionError):
            self._domains = []
            return self._domains

        entries = raw.get("domains")
        if entries is None:
            entries = raw.get("universes", [])

        domains = []
        for entry in entries:
            relations = [
                DomainRelation(
                    type=r.get("type", ""),
                    target=r.get("target", ""),
                    rationale=r.get("rationale"),
                )
                for r in entry.get("relations", [])
            ]
            domains.append(
                DomainConfig(
                    name=entry.get("name", ""),
                    aliases=entry.get("aliases", []),
                    roots=[str(r) for r in entry.get("roots", [])],
                    remotes=entry.get("remotes", []),
                    env_var=entry.get("env_var"),
                    tmux_pattern=entry.get("tmux_pattern"),
                    direction=entry.get("direction"),
                    relations=relations,
                )
            )
        self._domains = domains
        return self._domains

    def load_universes(self) -> list[DomainConfig]:
        """Deprecated alias for load_domains()."""
        return self.load_domains()

    def _resolve_name(self, candidate: str) -> DomainConfig | None:
        """Resolve a domain name or alias to its config."""
        for domain in self._domains:
            if domain.matches_alias(candidate):
                return domain
        return None

    # ------------------------------------------------------------------
    # Signal detectors
    # ------------------------------------------------------------------

    def detect_from_env(self, env: dict) -> DomainMatch | None:
        """
        Check explicit domain selectors in the provided environment dict.

        Preferred global selector: HERMES_DOMAIN.
        Deprecated alias: HERMES_UNIVERSE.
        Also checks per-domain env_var fields.
        """
        for key in ("HERMES_DOMAIN", "HERMES_UNIVERSE"):
            val = env.get(key, "").strip()
            if not val:
                continue
            domain = self._resolve_name(val)
            if domain:
                return DomainMatch(
                    domain_id=domain.name,
                    confidence=_CONFIDENCE["EXPLICIT"],
                    signal_type="EXPLICIT",
                    source_detail=f"{key}={val}",
                )

        for domain in self._domains:
            if domain.env_var and env.get(domain.env_var, "").strip():
                return DomainMatch(
                    domain_id=domain.name,
                    confidence=_CONFIDENCE["EXPLICIT"],
                    signal_type="EXPLICIT",
                    source_detail=f"{domain.env_var}={env[domain.env_var]}",
                )

        return None

    def detect_from_tmux(self, pane_id: str) -> DomainMatch | None:
        """
        Detect domain from tmux session and window name patterns.
        Reads: tmux display-message -p -t <pane_id> "#{session_name}:#{window_name}"
        """
        try:
            result = subprocess.run(
                [
                    "tmux",
                    "display-message",
                    "-p",
                    "-t",
                    pane_id,
                    "#{session_name}:#{window_name}",
                ],
                capture_output=True,
                text=True,
                timeout=3,
            )
            label = result.stdout.strip()
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return None

        if not label:
            return None

        session_name, _, window_name = label.partition(":")

        for domain in self._domains:
            if not domain.tmux_pattern:
                continue
            for candidate in (session_name, window_name, label):
                if fnmatch.fnmatch(candidate, domain.tmux_pattern):
                    return DomainMatch(
                        domain_id=domain.name,
                        confidence=_CONFIDENCE["TMUX_NAME"],
                        signal_type="TMUX_NAME",
                        source_detail=(
                            f"tmux label={label!r} matches {domain.tmux_pattern!r}"
                        ),
                    )

        return None

    def detect_from_git_remote(self, cwd: str) -> DomainMatch | None:
        """
        Detect domain from git remote URL.
        Runs: git -C <cwd> remote get-url origin
        """
        try:
            result = subprocess.run(
                ["git", "-C", cwd, "remote", "get-url", "origin"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            remote_url = result.stdout.strip()
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return None

        if not remote_url:
            return None

        for domain in self._domains:
            for pattern in domain.remotes:
                if pattern in remote_url:
                    return DomainMatch(
                        domain_id=domain.name,
                        confidence=_CONFIDENCE["GIT_REMOTE"],
                        signal_type="GIT_REMOTE",
                        source_detail=f"remote={remote_url!r} contains {pattern!r}",
                    )

        return None

    def detect_from_path(self, cwd: str) -> DomainMatch | None:
        """
        Detect domain from working directory path prefix.
        Uses longest-match winner if multiple domains share a prefix.
        """
        try:
            cwd_path = Path(os.path.expanduser(cwd)).resolve()
        except (OSError, PermissionError):
            return None

        best: tuple[DomainMatch, int] | None = None

        for domain in self._domains:
            for root in domain.roots:
                try:
                    expanded = Path(os.path.expanduser(root)).resolve()
                except (OSError, PermissionError):
                    continue
                try:
                    cwd_path.relative_to(expanded)
                    prefix_len = len(str(expanded))
                    if best is None or prefix_len > best[1]:
                        match = DomainMatch(
                            domain_id=domain.name,
                            confidence=_CONFIDENCE["PATH_PREFIX"],
                            signal_type="PATH_PREFIX",
                            source_detail=f"cwd={cwd!r} under root={root!r}",
                        )
                        best = (match, prefix_len)
                except ValueError:
                    continue

        return best[0] if best else None

    def _get_pane_env(self, pane_id: str) -> dict:
        """Read tmux pane environment as a dict."""
        try:
            result = subprocess.run(
                ["tmux", "show-environment", "-t", pane_id],
                capture_output=True,
                text=True,
                timeout=3,
            )
            env: dict[str, str] = {}
            for line in result.stdout.splitlines():
                if "=" in line and not line.startswith("-"):
                    key, _, value = line.partition("=")
                    env[key.strip()] = value.strip()
            return env
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return {}

    def _get_pane_cwd(self, pane_id: str) -> str | None:
        """Get current working directory of a tmux pane."""
        try:
            result = subprocess.run(
                [
                    "tmux",
                    "display-message",
                    "-p",
                    "-t",
                    pane_id,
                    "#{pane_current_path}",
                ],
                capture_output=True,
                text=True,
                timeout=3,
            )
            return result.stdout.strip() or None
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return None

    # ------------------------------------------------------------------
    # Primary orchestration
    # ------------------------------------------------------------------

    def detect(
        self,
        cwd: str | None = None,
        tmux_pane: str | None = None,
        env: dict | None = None,
    ) -> DomainMatch | None:
        """
        Orchestrate all detection signals for a terminal.
        Returns the highest-confidence match, or None if below threshold (40).
        """
        candidates: list[DomainMatch] = []

        if env is not None:
            effective_env = env
        elif tmux_pane:
            effective_env = self._get_pane_env(tmux_pane)
        else:
            effective_env = dict(os.environ)

        effective_cwd = cwd
        if tmux_pane and not cwd:
            effective_cwd = self._get_pane_cwd(tmux_pane)

        match = self.detect_from_env(effective_env)
        if match:
            candidates.append(match)

        if tmux_pane:
            match = self.detect_from_tmux(tmux_pane)
            if match:
                candidates.append(match)

        if effective_cwd:
            match = self.detect_from_git_remote(effective_cwd)
            if match:
                candidates.append(match)

            match = self.detect_from_path(effective_cwd)
            if match:
                candidates.append(match)

        if not candidates:
            return None

        best = max(candidates, key=lambda item: item.confidence)
        if best.confidence < THRESHOLD_DISPLAY:
            return None

        return best

    def detect_all_panes(self) -> list[tuple[str, DomainMatch | None]]:
        """
        Enumerate all tmux panes and detect domain for each.
        Returns list of (pane_id, DomainMatch|None) tuples.
        """
        try:
            result = subprocess.run(
                ["tmux", "list-panes", "-a", "-F", "#{pane_id}"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            pane_ids = [p.strip() for p in result.stdout.splitlines() if p.strip()]
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return []

        return [(pane_id, self.detect(tmux_pane=pane_id)) for pane_id in pane_ids]

    @property
    def domains(self) -> list[DomainConfig]:
        """Return loaded domain configs."""
        return self._domains

    @property
    def universes(self) -> list[DomainConfig]:
        """Deprecated alias for domains."""
        return self._domains


# Deprecated compatibility alias. Prefer DomainDetector in new code.
UniverseDetector = DomainDetector
