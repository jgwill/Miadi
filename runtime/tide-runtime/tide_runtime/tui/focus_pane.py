# Ref: jgwill/Miadi#265
"""Tide Studio — Focus Pane widget (the center detail surface).

When the human lands on an agent in the Presence Rail, the center top slot swaps
from the Explorer file preview to this pane: one detected herdr agent shown in
full — its header (who + state + hue), its recent presence events (newest-first),
its live pane tail (read-only), and a steer row.

This module is pure presentation, exactly like ``presence_rail``: it renders what
it is handed and posts intent messages. It makes **no herdr calls and no
subprocess calls** — the app polls, feeds the widget via ``set_agent`` /
``set_events`` / ``set_tail`` / ``set_mode``, and interprets the widget's
``SteerRequested`` / ``DismissRequested`` messages.

Observer-mode discipline is enforced *inside* the widget (defense in depth; the
app re-checks): steering verbs (approve / edit / reject / send) short-circuit to
a truth notification and post nothing when the Studio is in observer mode —
mirroring ``FilePreviewPanel``'s read-only truth. Only ``dismiss`` is always
allowed, because it is a rail-local acknowledgement, not steering.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Iterable, Optional

from rich.text import Text
from textual.message import Message
from textual.widgets import Static

# Status glyphs + colours live in the sibling presence_engine (the frozen source
# of truth). Guard the import so this module still loads if presence_engine lands
# a beat later; in any shipped tree both are present and the fallback never runs.
try:  # pragma: no cover - fallback only exercised on a partial tree
    from .presence_engine import color_for, glyph_for
except ImportError:  # pragma: no cover - build-order concession only
    color_for = None  # type: ignore[assignment]
    glyph_for = None  # type: ignore[assignment]

if TYPE_CHECKING:  # hints only — never evaluated at runtime (PEP 563)
    from ..herdr import HerdrAgent
    from .event_log import EventLogEntry


# The elapsed slot is a placeholder until wall-clock episode timing lands
# (Level-B in the blueprint) — rendered honestly as a dash, never a fake number.
_ELAPSED_PLACEHOLDER = "—"

# Observer truth: steering is human-only. Verbatim per the steering blueprint.
_OBSERVER_STEER_TRUTH = "observer — 'tide mode controller' (human-only) to steer"

_FALLBACK_GLYPH = "∅"


def _glyph_for(kind: str) -> str:
    return glyph_for(kind) if glyph_for is not None else _FALLBACK_GLYPH


def _color_for(kind: str) -> Optional[str]:
    return color_for(kind) if color_for is not None else None


class FocusPane(Static):
    """One detected agent, rendered in full — the center of the presence Studio.

    A read-only renderer fed entirely by the caller. Its widget-scoped BINDINGS
    (it is ``can_focus``) beat the app-level bindings while it holds focus, so the
    steer keys act on the agent in view.
    """

    can_focus = True

    BINDINGS = [
        ("enter", "steer_approve", "approve"),
        ("e", "steer_edit", "edit"),
        ("x", "steer_reject", "reject"),
        ("s", "steer_send", "send…"),
        ("backspace", "steer_dismiss", "dismiss"),
    ]

    DEFAULT_CSS = """
    FocusPane {
        width: 1fr;
        height: 1fr;
        border: round $accent;
        padding: 0 1;
        text-wrap: nowrap;
        text-overflow: ellipsis;
    }
    FocusPane.hidden {
        display: none;
    }
    FocusPane:focus {
        border: round $success;
    }
    """

    class SteerRequested(Message):
        """The human asked to steer the focused agent (controller-mode only).

        ``verb`` is one of ``approve`` / ``reject`` / ``edit`` / ``send``. For the
        modal verbs (``edit`` / ``send``) ``text`` carries the value the human
        entered; for the immediate verbs it is the canned line (``y`` / ``n``).
        """

        def __init__(self, pane_id: str, verb: str, text: str) -> None:
            self.pane_id = pane_id
            self.verb = verb
            self.text = text
            super().__init__()

    class DismissRequested(Message):
        """Rail-local acknowledgement of the focused agent's claim (no steering)."""

        def __init__(self, pane_id: str) -> None:
            self.pane_id = pane_id
            super().__init__()

    def __init__(self, **kwargs) -> None:
        super().__init__("", **kwargs)
        self._agent: Optional["HerdrAgent"] = None
        self._pane_id: Optional[str] = None
        self._name: str = ""
        self._status: str = "unknown"
        self._mode: str = "observer"
        self._hue: Optional[str] = None
        self._events: list = []
        self._tail: str = ""

    def on_mount(self) -> None:
        self.border_title = "🎯 Focus"
        self._repaint()

    def on_resize(self) -> None:
        # Tail display budget depends on the panel height.
        self._repaint()

    # ── public surface (the app feeds these) ─────────────────────────────
    def set_agent(
        self,
        agent: "HerdrAgent",
        status: str,
        mode: str,
        hue: Optional[str],
    ) -> None:
        """Adopt an agent as the focused subject. ``status`` is the EFFECTIVE
        status the app computed; ``hue`` is the pre-resolved domain colour."""
        self._agent = agent
        self._pane_id = agent.pane_id
        self._name = self._name_of(agent)
        self._status = status
        self._mode = mode
        self._hue = hue
        self._repaint()

    def set_events(self, entries: "Iterable[EventLogEntry]") -> None:
        """Replace the events block. ``entries`` arrive newest-first and render
        in that order (the app's EventLog already sorts them)."""
        self._events = list(entries)
        self._repaint()

    def set_tail(self, text: str) -> None:
        """Replace the read-only pane-tail block."""
        self._tail = text or ""
        self._repaint()

    def set_mode(self, mode: str) -> None:
        """Track the Studio mode so the steer row + observer gating stay honest."""
        self._mode = mode
        self._repaint()

    def clear(self) -> None:
        """Drop the focused agent — the pane returns to its empty resting state."""
        self._agent = None
        self._pane_id = None
        self._name = ""
        self._status = "unknown"
        self._hue = None
        self._events = []
        self._tail = ""
        self._repaint()

    # ── steer actions (widget-scoped BINDINGS) ───────────────────────────
    def action_steer_approve(self) -> None:
        self._steer("approve", "y")

    def action_steer_reject(self) -> None:
        self._steer("reject", "n")

    def action_steer_edit(self) -> None:
        if not self._require_controller():
            return
        self._open_prompt("edit", f"Steer {self._name}", value="y")

    def action_steer_send(self) -> None:
        if not self._require_controller():
            return
        self._open_prompt("send", f"Send to {self._name}", value="")

    def action_steer_dismiss(self) -> None:
        # Dismiss is ALWAYS allowed — a local acknowledgement, never steering.
        if self._pane_id is None:
            return
        self.post_message(self.DismissRequested(self._pane_id))

    # ── steer helpers ────────────────────────────────────────────────────
    def _is_controller(self) -> bool:
        return self._mode == "controller"

    def _require_controller(self) -> bool:
        """True in controller mode; otherwise notify the elevation truth and
        report False so the caller short-circuits (posts nothing)."""
        if self._is_controller():
            return True
        self.notify(_OBSERVER_STEER_TRUTH, severity="warning")
        return False

    def _steer(self, verb: str, text: str) -> None:
        if self._pane_id is None:
            return
        if not self._require_controller():
            return
        self.post_message(self.SteerRequested(self._pane_id, verb, text))

    def _open_prompt(self, verb: str, title: str, value: str) -> None:
        if self._pane_id is None:
            return
        pane_id = self._pane_id
        # Deferred import breaks the app↔widget cycle: app.py imports FocusPane at
        # module top, so FocusPane must not import app.py until call time.
        from .app import TextPromptScreen

        def _done(result: Optional[str]) -> None:
            # None ⇒ the human cancelled the modal — post nothing.
            if result:
                self.post_message(self.SteerRequested(pane_id, verb, result))

        self.app.push_screen(TextPromptScreen(title, value=value), _done)

    # ── rendering ────────────────────────────────────────────────────────
    @staticmethod
    def _name_of(agent: "HerdrAgent") -> str:
        return (
            (agent.agent or "").strip()
            or (agent.label or "").strip()
            or (agent.pane_id or "").strip()
            or "(agent)"
        )

    @staticmethod
    def _cwd_tail(cwd: Optional[str], parts: int = 3) -> str:
        """Last few path segments of a cwd — ``…/src/ironsilk/app``."""
        if not cwd:
            return "—"
        trimmed = str(cwd).rstrip("/")
        segments = [s for s in trimmed.split("/") if s]
        if len(segments) <= parts:
            return trimmed or "/"
        return "…/" + "/".join(segments[-parts:])

    def _repaint(self) -> None:
        if self._agent is None:
            self.update(Text("no agent focused", style="dim"))
            return

        body = Text()

        # ── header: name · status · elapsed · hue bar ──────────────────
        body.append(self._name, style="bold")
        body.append("  ·  ", style="dim")
        body.append(self._status, style=_color_for(self._status) or None)
        body.append("  ·  ", style="dim")
        body.append(_ELAPSED_PLACEHOLDER, style="dim")
        body.append("  ")
        body.append("▏", style=self._hue or None)
        body.append("\n")

        # ── sub-line: tab / pane ids + cwd tail ────────────────────────
        agent = self._agent
        sub = (
            f"tab {agent.tab_id or '—'}  ·  pane {agent.pane_id or '—'}"
            f"  ·  {self._cwd_tail(agent.cwd)}"
        )
        body.append(sub, style="dim")
        body.append("\n\n")

        # ── EVENTS block (newest-first, as fed) ────────────────────────
        body.append("EVENTS", style="dim")
        body.append("\n")
        if not self._events:
            body.append("  (none yet)", style="dim")
            body.append("\n")
        else:
            for entry in self._events:
                kind = getattr(entry, "kind", "unknown")
                color = _color_for(kind)
                body.append(entry.ts.strftime("%H:%M"), style="dim")
                body.append("  ")
                body.append(_glyph_for(kind), style=color or None)
                body.append("  ")
                body.append(kind, style=color or None)
                detail = getattr(entry, "detail", "")
                if detail:
                    body.append(f"  {detail}", style="dim")
                body.append("\n")
        body.append("\n")

        # ── PANE TAIL block (read-only, dim) ───────────────────────────
        body.append("PANE TAIL", style="dim")
        body.append("\n")
        tail = self._tail.rstrip("\n")
        if tail:
            # The panel is height-capped; a full fetch would push the steer
            # row off-screen. Trim display to the space left below the chrome
            # — the steer row always keeps its seat.
            chrome_rows = 8 + max(1, len(self._events))
            avail = (self.size.height - 2) - chrome_rows if self.size.height else 0
            max_tail = max(1, avail) if self.size.height else 5
            body.append("\n".join(tail.splitlines()[-max_tail:]), style="dim")
        else:
            body.append("  (no output)", style="dim")
        body.append("\n\n")

        # ── steer row (dimmed + truthful in observer mode) ─────────────
        row = "⏎ approve · e edit · x reject · s send… · ⌫ dismiss"
        if self._is_controller():
            body.append(row)
        else:
            body.append(row, style="dim")
            body.append("   observer (read-only — human-only to steer)", style="dim")

        # One logical line = one display row, or the tail's long lines wrap
        # and push the steer row off the height-capped panel.
        body.no_wrap = True
        body.overflow = "ellipsis"
        self.update(body)
