# Ref: jgwill/Miadi#250, jgwill/Miadi#265
"""Desktop window focus helpers for Hermes Navigator."""

from __future__ import annotations

import subprocess

from hermes_navigator.desktop_observer import DesktopObserver
from hermes_navigator.models import WindowEvent
from hermes_navigator.universe_detector import UniverseDetector


class DesktopFocus:
    """Map desktop windows to universes and optionally activate them."""

    def __init__(
        self,
        detector: UniverseDetector,
        observer: DesktopObserver | None = None,
    ) -> None:
        self._detector = detector
        self._observer = observer or DesktopObserver()

    def list_universe_windows(self, universe_name: str) -> list[WindowEvent]:
        """Return observed desktop windows that belong to the requested universe."""
        universe_config = next(
            (u for u in self._detector.universes if u.matches_alias(universe_name)),
            None,
        )
        if not universe_config:
            return []

        canonical = universe_config.name
        matches: list[WindowEvent] = []
        for event in self._observer.enumerate_windows():
            path = event.repo_root or event.cwd
            if not path:
                continue
            universe_match = self._detector.detect(cwd=path)
            if universe_match and universe_match.universe_id == canonical:
                event.universe_id = universe_match.universe_id
                event.universe_confidence = universe_match.confidence
                matches.append(event)

        return sorted(
            matches,
            key=lambda ev: (
                ev.focus_state != "focused",
                ev.app != "terminal",
                -(ev.context_confidence or 0),
                ev.title,
            ),
        )

    def activate_window(self, window_id: str) -> bool:
        """Raise and focus an X11 desktop window by ID."""
        if not window_id or window_id.startswith("proc:"):
            return False
        try:
            subprocess.run(
                ["wmctrl", "-ia", window_id],
                check=True,
                capture_output=True,
                timeout=3,
            )
            return True
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired,
                FileNotFoundError, OSError):
            return False
