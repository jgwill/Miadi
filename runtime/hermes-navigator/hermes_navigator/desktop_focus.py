# Ref: jgwill/Miadi#250, jgwill/Miadi#265
"""Desktop window focus helpers for Hermes Navigator."""

from __future__ import annotations

import subprocess

from hermes_navigator.desktop_observer import DesktopObserver
from hermes_navigator.models import WindowEvent
from hermes_navigator.domain_detector import DomainDetector


class DesktopFocus:
    """Map desktop windows to domains and optionally activate them."""

    def __init__(
        self,
        detector: DomainDetector,
        observer: DesktopObserver | None = None,
    ) -> None:
        self._detector = detector
        self._observer = observer or DesktopObserver()

    def list_universe_windows(self, universe_name: str) -> list[WindowEvent]:
        """Deprecated alias for list_domain_windows()."""
        return self.list_domain_windows(universe_name)

    def list_domain_windows(self, domain_name: str) -> list[WindowEvent]:
        """Return observed desktop windows that belong to the requested domain."""
        domain_config = next(
            (u for u in self._detector.domains if u.matches_alias(domain_name)),
            None,
        )
        if not domain_config:
            return []

        canonical = domain_config.name
        matches: list[WindowEvent] = []
        for event in self._observer.enumerate_windows():
            path = event.repo_root or event.cwd
            if not path:
                continue
            domain_match = self._detector.detect(cwd=path)
            if domain_match and domain_match.domain_id == canonical:
                event.domain_id = domain_match.domain_id
                event.domain_confidence = domain_match.confidence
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
