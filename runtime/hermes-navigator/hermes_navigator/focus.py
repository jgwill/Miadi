# Ref: jgwill/Miadi#265
"""
Domain Focus — R4 of Hermes Navigator (minimum useful primitive).

OBSERVER mode: lists terminals for a domain.
ACTIVE_CONTROLLER mode: switches tmux focus to the domain's pane group.
"""

from __future__ import annotations

import subprocess

from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.models import FocusResult, NavigatorMode, TerminalContext
from hermes_navigator.domain_detector import DomainDetector


class UniverseFocus:
    """
    Provides domain-scoped terminal focus operations.

    In OBSERVER mode: lists panes belonging to the domain.
    In ACTIVE_CONTROLLER mode: switches tmux to the first active pane of the domain.
    """

    def __init__(
        self,
        detector: DomainDetector,
        engine: ContextEngine,
    ) -> None:
        self._detector = detector
        self._engine = engine

    def list_universe_terminals(self, universe_name: str) -> list[TerminalContext]:
        """Deprecated alias for list_domain_terminals()."""
        return self.list_domain_terminals(universe_name)

    def list_domain_terminals(self, domain_name: str) -> list[TerminalContext]:
        """Return all detected terminals belonging to a domain."""
        domain_config = next(
            (u for u in self._detector.domains if u.matches_alias(domain_name)),
            None,
        )
        if not domain_config:
            return []

        canonical = domain_config.name
        snapshot = self._engine.get_context(domain_id=canonical)
        return snapshot.terminals

    def focus_universe(
        self, universe_name: str, mode: NavigatorMode
    ) -> FocusResult:
        """Deprecated alias for focus_domain()."""
        return self.focus_domain(universe_name, mode)

    def focus_domain(
        self, domain_name: str, mode: NavigatorMode
    ) -> FocusResult:
        """
        Focus on a domain's terminal group.

        OBSERVER: returns terminal list, no tmux commands executed.
        ACTIVE_CONTROLLER: attempts to switch tmux to the first pane of the domain.
        """
        terminals = self.list_domain_terminals(domain_name)

        # Resolve canonical name
        domain_config = next(
            (u for u in self._detector.domains if u.matches_alias(domain_name)),
            None,
        )
        canonical = domain_config.name if domain_config else domain_name

        if not terminals:
            return FocusResult(
                universe=canonical,
                terminals_found=[],
                action_taken="no_terminals",
                approval_required=False,
            )

        if mode == NavigatorMode.OBSERVER:
            return FocusResult(
                universe=canonical,
                terminals_found=terminals,
                action_taken="listed",
                approval_required=False,
            )

        # ACTIVE_CONTROLLER: propose focus change — caller must confirm before executing.
        # The skill manifest marks focus.activate as approval_required: true.
        target = next((t for t in terminals if t.is_active), terminals[0])
        return FocusResult(
            universe=canonical,
            terminals_found=terminals,
            action_taken="proposed",
            approval_required=True,
            proposed_target_pane=target.tmux_pane,
        )

    def _switch_to_pane(self, pane_id: str) -> bool:
        """Use libtmux-compatible tmux command to select a pane."""
        try:
            subprocess.run(
                ["tmux", "select-pane", "-t", pane_id],
                check=True,
                capture_output=True,
                timeout=3,
            )
            return True
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired,
                FileNotFoundError, OSError):
            return False


DomainFocus = UniverseFocus
