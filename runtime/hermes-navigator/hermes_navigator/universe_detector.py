# Ref: jgwill/Miadi#265
"""
Universe Detector — R1 of Hermes Navigator.

Implemented priority chain (highest confidence wins):
  1. EXPLICIT      (100) — HERMES_UNIVERSE env var or per-universe env_var
  2. TMUX_NAME     (90)  — tmux session/window name pattern match
  3. ZELLIJ_EVENT  (85)  — Zellij event bridge match
  4. GIT_REMOTE    (80)  — git remote URL substring match
  5. PATH_PREFIX   (70)  — working directory prefix (longest match wins)

Planned (not yet implemented):
  6. HEURISTIC     (50)  — process name substring (future)
"""

from __future__ import annotations

import fnmatch
import os
import subprocess
from enum import Enum
from pathlib import Path

import yaml

from hermes_navigator.models import UniverseConfig, UniverseMatch, UniverseRelation, THRESHOLD_DISPLAY
from hermes_navigator.paths import get_config_dir


class UniverseSource(str, Enum):
    """Stable signal source identifiers for universe detection."""

    EXPLICIT = "explicit"
    TMUX_NAME = "tmux_name"
    # Ref: jgwill/Miadi#265
    ZELLIJ_EVENT = "zellij_event"
    GIT_REMOTE = "git_remote"
    PATH_PREFIX = "path_prefix"
    HEURISTIC = "heuristic"


_CONFIDENCE = {
    "EXPLICIT": 100,
    "TMUX_NAME": 90,
    # Ref: jgwill/Miadi#265
    "ZELLIJ_EVENT": 85,
    "GIT_REMOTE": 80,
    "PATH_PREFIX": 70,
    "HEURISTIC": 50,
}


class UniverseDetector:
    """
    Detects which universe a terminal, pane, or working directory belongs to.
    Loads universe definitions from the navigator state directory.
    """

    def __init__(self, config_path: Path | None = None) -> None:
        self._config_path = config_path or (get_config_dir() / "universes.yml")
        self._universes: list[UniverseConfig] = []
        self.load_universes()

    # ------------------------------------------------------------------
    # Config loading
    # ------------------------------------------------------------------

    def load_universes(self) -> list[UniverseConfig]:
        """Load universe definitions from the YAML registry."""
        try:
            config_exists = self._config_path.exists()
        except (OSError, PermissionError):
            self._universes = []
            return self._universes

        if not config_exists:
            self._universes = []
            return self._universes

        try:
            with self._config_path.open() as fh:
                raw = yaml.safe_load(fh) or {}
        except (OSError, PermissionError):
            self._universes = []
            return self._universes

        universes = []
        for entry in raw.get("universes", []):
            relations = [
                UniverseRelation(
                    type=r.get("type", ""),
                    target=r.get("target", ""),
                    rationale=r.get("rationale"),
                )
                for r in entry.get("relations", [])
            ]
            universes.append(
                UniverseConfig(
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
        self._universes = universes
        return self._universes

    def _resolve_name(self, candidate: str) -> UniverseConfig | None:
        """Resolve a universe name or alias to its config."""
        for u in self._universes:
            if u.matches_alias(candidate):
                return u
        return None

    # ------------------------------------------------------------------
    # Signal detectors
    # ------------------------------------------------------------------

    def detect_from_env(self, env: dict) -> UniverseMatch | None:
        """
        Check HERMES_UNIVERSE in the provided environment dict.
        Also checks per-universe env_var fields.
        """
        # Global override
        val = env.get("HERMES_UNIVERSE", "").strip()
        if val:
            u = self._resolve_name(val)
            if u:
                return UniverseMatch(
                    universe_id=u.name,
                    confidence=_CONFIDENCE["EXPLICIT"],
                    signal_type="EXPLICIT",
                    source_detail=f"HERMES_UNIVERSE={val}",
                )

        # Per-universe env vars
        for u in self._universes:
            if u.env_var and env.get(u.env_var, "").strip():
                return UniverseMatch(
                    universe_id=u.name,
                    confidence=_CONFIDENCE["EXPLICIT"],
                    signal_type="EXPLICIT",
                    source_detail=f"{u.env_var}={env[u.env_var]}",
                )

        return None

    def detect_from_tmux(self, pane_id: str) -> UniverseMatch | None:
        """
        Detect universe from tmux session and window name patterns.
        Reads: tmux display-message -p -t <pane_id> "#{session_name}:#{window_name}"
        """
        try:
            result = subprocess.run(
                ["tmux", "display-message", "-p", "-t", pane_id,
                 "#{session_name}:#{window_name}"],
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

        for u in self._universes:
            if not u.tmux_pattern:
                continue
            # Match against session name or window name
            for candidate in (session_name, window_name, label):
                if fnmatch.fnmatch(candidate, u.tmux_pattern):
                    return UniverseMatch(
                        universe_id=u.name,
                        confidence=_CONFIDENCE["TMUX_NAME"],
                        signal_type="TMUX_NAME",
                        source_detail=f"tmux label={label!r} matches {u.tmux_pattern!r}",
                    )

        return None

    def detect_from_git_remote(self, cwd: str) -> UniverseMatch | None:
        """
        Detect universe from git remote URL.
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

        for u in self._universes:
            for pattern in u.remotes:
                if pattern in remote_url:
                    return UniverseMatch(
                        universe_id=u.name,
                        confidence=_CONFIDENCE["GIT_REMOTE"],
                        signal_type="GIT_REMOTE",
                        source_detail=f"remote={remote_url!r} contains {pattern!r}",
                    )

        return None

    def detect_from_path(self, cwd: str) -> UniverseMatch | None:
        """
        Detect universe from working directory path prefix.
        Uses longest-match winner if multiple universes share a prefix.
        """
        try:
            cwd_path = Path(os.path.expanduser(cwd)).resolve()
        except (OSError, PermissionError):
            return None

        best: tuple[UniverseMatch, int] | None = None  # (match, prefix_length)

        for u in self._universes:
            for root in u.roots:
                try:
                    expanded = Path(os.path.expanduser(root)).resolve()
                except (OSError, PermissionError):
                    continue
                try:
                    cwd_path.relative_to(expanded)
                    prefix_len = len(str(expanded))
                    if best is None or prefix_len > best[1]:
                        match = UniverseMatch(
                            universe_id=u.name,
                            confidence=_CONFIDENCE["PATH_PREFIX"],
                            signal_type="PATH_PREFIX",
                            source_detail=f"cwd={cwd!r} under root={root!r}",
                        )
                        best = (match, prefix_len)
                except ValueError:
                    continue  # not relative — no match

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
                    k, _, v = line.partition("=")
                    env[k.strip()] = v.strip()
            return env
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
            return {}

    def _get_pane_cwd(self, pane_id: str) -> str | None:
        """Get current working directory of a tmux pane."""
        try:
            result = subprocess.run(
                ["tmux", "display-message", "-p", "-t", pane_id,
                 "#{pane_current_path}"],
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
    ) -> UniverseMatch | None:
        """
        Orchestrate all detection signals for a terminal.
        Returns the highest-confidence match, or None if below threshold (40).

        Priority order: EXPLICIT > TMUX_NAME > GIT_REMOTE > PATH_PREFIX.
        When no signals produce candidates, returns None.
        """
        candidates: list[UniverseMatch] = []

        # Resolve env: caller > tmux pane > current process environment
        if env is not None:
            effective_env = env
        elif tmux_pane:
            effective_env = self._get_pane_env(tmux_pane)
        else:
            effective_env = dict(os.environ)

        # Resolve cwd from pane if not provided
        effective_cwd = cwd
        if tmux_pane and not cwd:
            effective_cwd = self._get_pane_cwd(tmux_pane)

        # 1. EXPLICIT env var
        m = self.detect_from_env(effective_env)
        if m:
            candidates.append(m)

        # 2. TMUX_NAME
        if tmux_pane:
            m = self.detect_from_tmux(tmux_pane)
            if m:
                candidates.append(m)

        # 3. GIT_REMOTE
        if effective_cwd:
            m = self.detect_from_git_remote(effective_cwd)
            if m:
                candidates.append(m)

        # 4. PATH_PREFIX
        if effective_cwd:
            m = self.detect_from_path(effective_cwd)
            if m:
                candidates.append(m)

        if not candidates:
            return None

        # Return highest confidence; ties broken by priority order (list order above)
        best = max(candidates, key=lambda x: x.confidence)
        if best.confidence < THRESHOLD_DISPLAY:
            return None

        return best

    def detect_all_panes(self) -> list[tuple[str, UniverseMatch | None]]:
        """
        Enumerate all tmux panes and detect universe for each.
        Returns list of (pane_id, UniverseMatch|None) tuples.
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

        results = []
        for pane_id in pane_ids:
            match = self.detect(tmux_pane=pane_id)
            results.append((pane_id, match))

        return results

    @property
    def universes(self) -> list[UniverseConfig]:
        """Return loaded universe configs."""
        return self._universes
