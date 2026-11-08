# Ref: jgwill/Miadi#265
"""Tide Studio — Presence Rail widgets ("The Shore").

The left spine of the presence-first Studio: detected herdr agents rendered as a
single, urgency-sorted rail rather than a grid of panes. Two channels that never
fight — **hue = where** (medicine-wheel domain, the leading `▏` bar) and **glyph
= who-state** (lifecycle status). The states that claim the human (`blocked`,
then `done`-unlooked) rest at the top; band dividers (`┄`) separate them.

This module is pure presentation: it renders exactly what it is handed. It makes
**no herdr calls and no subprocess calls** — the caller polls, computes effective
status, and passes agents + engine + a hue function in. Status glyphs, status
colors, and effective-status semantics live in the sibling `presence_engine`
(the frozen source of truth forged in the same build wave); the presence-first
sort weights live in `herdr.py`.
"""

from __future__ import annotations

import os
from collections import Counter
from typing import TYPE_CHECKING, Callable, Optional

from rich.markup import escape
from rich.text import Text
from textual.app import ComposeResult
from textual.containers import Horizontal
from textual.message import Message
from textual.widgets import Label, ListItem, ListView, Static

# Canonical presence-first sort weights (blocked 0 → unknown 4). Imported, never
# edited — the one table the rail and the engine both defer to.
from ..herdr import agent_status_weight

try:
    # presence_engine.py is a sibling forged in the same build wave. Guard the
    # import so this module still loads if it lands a beat later; in any shipped
    # tree both modules are present and this fallback branch never runs.
    from .presence_engine import color_for, glyph_for
except ImportError:  # pragma: no cover - build-order concession only
    color_for = None  # type: ignore[assignment]
    glyph_for = None  # type: ignore[assignment]

if TYPE_CHECKING:  # hints only — never evaluated at runtime (PEP 563)
    from ..herdr import HerdrAgent
    from .presence_engine import PresenceEngine


# Status → band index. `idle` and `unknown` share the bottom band, so a single
# divider sits above the resting agents. Bands drive divider insertion, the sort
# order itself comes from agent_status_weight.
_BAND_OF_STATUS = {"blocked": 0, "done": 1, "working": 2, "idle": 3, "unknown": 3}
_BOTTOM_BAND = 3

# Fallbacks used only when presence_engine has not landed yet (smoke import).
_FALLBACK_GLYPH = "∅"


def _band_of(status: str) -> int:
    """Band a status belongs to — the resting states collapse to one band."""
    return _BAND_OF_STATUS.get(status, _BOTTOM_BAND)


def _glyph_for(status: str) -> str:
    return glyph_for(status) if glyph_for is not None else _FALLBACK_GLYPH


def _color_for(status: str) -> Optional[str]:
    return color_for(status) if color_for is not None else None


class PresenceRow(ListItem):
    """One detected agent as a single rail line.

    Layout mirrors the mockup's `16px 1fr auto` grid, in Textual terms:
    leading hue bar `▏` (blank when the agent has no domain), the status glyph,
    the agent name (1fr, ellipsised), and a right-hugging compact meta (the
    status word). The glyph lives in its own Label so the blocked-pulse can
    restyle it in place — never rebuilding the row.
    """

    def __init__(
        self,
        *,
        agent: "HerdrAgent",
        pane_id: str,
        status: str,
        hue: Optional[str],
        name: str,
    ) -> None:
        self.agent = agent
        self.pane_id = pane_id
        # `status` is the EFFECTIVE status the caller computed (a done agent the
        # human already looked at arrives here as idle) — the rail trusts it.
        self.status = status
        self.hue = hue
        self.display_name = name

        self._glyph = _glyph_for(status)
        self._glyph_color = _color_for(status)

        # The one mutable cell: the pulse toggles this Label's style, nothing
        # else on the row moves.
        self._glyph_label = Label(
            Text(self._glyph, style=self._glyph_color or None),
            classes="pr-glyph",
        )

        hue_char = "▏" if hue else " "
        super().__init__(
            Horizontal(
                Label(Text(hue_char, style=hue or None), classes="pr-hue"),
                self._glyph_label,
                Label(Text(name, no_wrap=True, overflow="ellipsis"), classes="pr-name"),
                Label(Text(status), classes="pr-meta"),
                classes="pr-line",
            )
        )

    def set_pulse(self, bright: bool) -> None:
        """Restyle the glyph for one breath — bold (loud) ↔ dim (faded).

        In place: only the glyph Label's content changes, the ListItem is not
        rebuilt. A no-op for the row's structure, so selection and scroll hold.
        """
        weight = "bold" if bright else "dim"
        style = f"{weight} {self._glyph_color}".strip() if self._glyph_color else weight
        self._glyph_label.update(Text(self._glyph, style=style))


class PresenceDivider(ListItem):
    """A non-selectable waterline (`┄┄┄`) between status bands.

    Disabled so it never absorbs a selection; `pane_id` is None so the rail's
    selection guard skips it even if a click slips through.
    """

    def __init__(self) -> None:
        self.pane_id: Optional[str] = None
        super().__init__(Label(Text("┄" * 18, style="dim"), classes="pr-div"))
        self.disabled = True


def _make_unmapped_item(count: int) -> ListItem:
    """One collapsed, non-selectable `∅ (unmapped)` line for pane-less agents."""
    glyph = _glyph_for("unknown")
    text = Text(f"{glyph} (unmapped)", style="dim")
    if count > 1:
        text.append(f"  ×{count}", style="dim")
    item = ListItem(Label(text, classes="pr-unmapped"))
    item.disabled = True
    return item


class PresenceRail(Static):
    """The presence-first spine: tally header + agent rail + read-only detail.

    The rail rebuilds its ListView only when the ordered
    `(pane_id, effective_status, hue)` signature actually changes, so steady
    state is free of churn and the selected agent survives every rebuild.
    """

    DEFAULT_CSS = """
    PresenceRail {
        width: 1fr;
        height: 1fr;
        border: round $primary;
        padding: 0 1;
    }
    PresenceRail.hidden {
        display: none;
    }
    #presence-header {
        height: 1;
        color: $text-muted;
        content-align: left middle;
    }
    #presence-list {
        height: 1fr;
    }
    #presence-detail {
        height: auto;
        min-height: 4;
        margin-top: 1;
        padding-top: 1;
        border-top: solid $panel;
        color: $text-muted;
    }
    PresenceRow {
        height: 1;
        padding: 0;
    }
    .pr-line {
        height: 1;
        width: 1fr;
    }
    .pr-hue {
        width: 1;
    }
    .pr-glyph {
        width: 2;
        content-align: center middle;
    }
    .pr-name {
        width: 1fr;
    }
    .pr-meta {
        width: auto;
        color: $text-muted;
    }
    PresenceDivider {
        height: 1;
        color: $text-muted;
        text-style: dim;
    }
    .pr-unmapped {
        color: $text-muted;
        text-style: dim;
    }
    """

    class AgentSelected(Message):
        """Posted when the human lands on a mapped agent row."""

        def __init__(self, pane_id: str) -> None:
            self.pane_id = pane_id
            super().__init__()

    def __init__(self, **kwargs) -> None:
        super().__init__(**kwargs)
        # Last rendered ordering signature — the rebuild gate.
        self._signature: Optional[tuple] = None
        # Selected pane, preserved across rebuilds.
        self._selected_pane_id: Optional[str] = None
        # Pulse phase; interval handle kept so motion can be reasoned about.
        self._pulse_bright = False
        self._pulse_timer = None

    def compose(self) -> ComposeResult:
        yield Static(id="presence-header")
        yield ListView(id="presence-list")
        yield Static(id="presence-detail")

    def on_mount(self) -> None:
        self.border_title = "🌊 Presence"
        self.set_tally(0, 0)
        self._clear_detail()
        # Motion is rationed and opt-out: only blocked glyphs breathe, and
        # TIDE_PRESENCE_MOTION=0 silences the rail entirely (never even arms the
        # interval). `done` is loud but STILL — it is never in the pulse set.
        if os.environ.get("TIDE_PRESENCE_MOTION", "1") != "0":
            self._pulse_timer = self.set_interval(0.6, self._pulse)

    # ── rendering ────────────────────────────────────────────────────────
    def update_agents(
        self,
        agents: list["HerdrAgent"],
        engine: "PresenceEngine",
        hue_fn: Callable[["HerdrAgent"], Optional[str]],
    ) -> None:
        """Render the herd presence-first, rebuilding only when the shape changes.

        `engine.effective_status(agent)` decides the who-state (a looked-at
        `done` reads as `idle`); `hue_fn(agent)` decides the where-hue (None →
        blank bar). Agents with no pane collapse into one `∅ (unmapped)` line.
        """
        mapped = [a for a in agents if a.pane_id]
        unmapped = [a for a in agents if not a.pane_id]

        effective = {id(a): engine.effective_status(a) for a in mapped}
        # Stable sort by the canonical urgency weight of the EFFECTIVE status.
        ordered = sorted(mapped, key=lambda a: agent_status_weight(effective[id(a)]))
        hues = {id(a): hue_fn(a) for a in ordered}

        # Rebuild gate: the exact tuple list the spec names, plus the unmapped
        # count so a pane appearing/vanishing there still refreshes.
        signature = tuple(
            (a.pane_id, effective[id(a)], hues[id(a)]) for a in ordered
        ) + (("\x00unmapped", len(unmapped), None),)
        if signature == self._signature:
            return
        self._signature = signature

        names = self._display_names(ordered)
        remembered = self._selected_pane_id

        items: list[ListItem] = []
        prev_band: Optional[int] = None
        for a in ordered:
            status = effective[id(a)]
            band = _band_of(status)
            if prev_band is not None and band != prev_band:
                items.append(PresenceDivider())
            prev_band = band
            items.append(
                PresenceRow(
                    agent=a,
                    pane_id=a.pane_id,  # mapped ⇒ not None
                    status=status,
                    hue=hues[id(a)],
                    name=names[id(a)],
                )
            )

        if unmapped:
            if items:
                items.append(PresenceDivider())
            items.append(_make_unmapped_item(len(unmapped)))

        listview = self.query_one("#presence-list", ListView)
        listview.clear()
        listview.extend(items)
        # Items mount on the next refresh — restore the highlight after that.
        self.app.call_after_refresh(self._restore_selection, remembered)

    @staticmethod
    def _display_names(ordered: list["HerdrAgent"]) -> dict:
        """Name per agent — fall back to label, then pane_id, on empty/collision."""
        counts = Counter((a.agent or "").strip() for a in ordered)
        names = {}
        for a in ordered:
            raw = (a.agent or "").strip()
            if not raw or counts[raw] > 1:
                names[id(a)] = (
                    (a.label or "").strip()
                    or (a.pane_id or "").strip()
                    or raw
                    or "(agent)"
                )
            else:
                names[id(a)] = raw
        return names

    # ── selection + detail ───────────────────────────────────────────────
    def select_pane(self, pane_id: str) -> bool:
        """Highlight + scroll to a mapped agent and mirror it in the detail pane.

        True when the pane is present in the current rail, False otherwise.
        """
        listview = self.query_one("#presence-list", ListView)
        for index, child in enumerate(listview.children):
            if isinstance(child, PresenceRow) and child.pane_id == pane_id:
                listview.index = index
                child.scroll_visible()
                self._selected_pane_id = pane_id
                self._render_detail(child.agent, child.status)
                return True
        return False

    def _restore_selection(self, pane_id: Optional[str]) -> None:
        if pane_id is not None and self.select_pane(pane_id):
            return
        # No remembered row — land the cursor on the first selectable row so a
        # bare Enter has a target (a cursorless ListView swallows selection).
        listview = self.query_one("#presence-list", ListView)
        if listview.index is None:
            for index, child in enumerate(listview.children):
                if isinstance(child, PresenceRow):
                    listview.index = index
                    break

    def set_available(self, available: bool) -> None:
        """Show or hide the whole rail (herdr absent ⇒ nothing to render)."""
        self.set_class(not available, "hidden")

    def set_tally(self, blocked: int, done: int) -> None:
        """Header claim count — `⟨ N blocked · M done ⟩`, or `all clear ∿`."""
        header = self.query_one("#presence-header", Static)
        if blocked == 0 and done == 0:
            header.update("[dim]all clear[/dim] ∿")
            return
        cb = _color_for("blocked")
        cd = _color_for("done")
        blk = f"[{cb}]{blocked} blocked[/]" if cb else f"{blocked} blocked"
        dn = f"[{cd}]{done} done[/]" if cd else f"{done} done"
        header.update(f"⟨ {blk} · {dn} ⟩")

    def on_list_view_selected(self, event: ListView.Selected) -> None:
        if event.list_view.id != "presence-list":
            return
        item = event.item
        # Dividers and the unmapped line are not PresenceRow — skip them.
        if not isinstance(item, PresenceRow) or item.pane_id is None:
            return
        self._selected_pane_id = item.pane_id
        self._render_detail(item.agent, item.status)
        self.post_message(self.AgentSelected(item.pane_id))

    def _clear_detail(self) -> None:
        self.query_one("#presence-detail", Static).update("[dim]no agent selected[/dim]")

    def _render_detail(self, agent: "HerdrAgent", status: str) -> None:
        detail = self.query_one("#presence-detail", Static)
        name = (
            (agent.agent or "").strip()
            or (agent.label or "").strip()
            or (agent.pane_id or "").strip()
            or "(agent)"
        )
        color = _color_for(status)
        status_line = f"[{color}]{escape(status)}[/]" if color else escape(status)
        ids = (
            f"[dim]ws[/dim] {escape(str(agent.workspace_id or '—'))}  "
            f"[dim]tab[/dim] {escape(str(agent.tab_id or '—'))}  "
            f"[dim]pane[/dim] {escape(str(agent.pane_id or '—'))}"
        )
        detail.update(
            f"[b]{escape(name)}[/b]\n"
            f"{status_line}\n"
            f"{ids}\n"
            f"[dim]{escape(self._cwd_tail(agent.cwd))}[/dim]"
        )

    @staticmethod
    def _cwd_tail(cwd: Optional[str], parts: int = 3) -> str:
        """Last few path segments of a cwd — `…/src/ironsilk/app`."""
        if not cwd:
            return "—"
        trimmed = str(cwd).rstrip("/")
        segments = [s for s in trimmed.split("/") if s]
        if len(segments) <= parts:
            return trimmed or "/"
        return "…/" + "/".join(segments[-parts:])

    # ── pulse ────────────────────────────────────────────────────────────
    def _pulse(self) -> None:
        """One breath for the blocked rows only — immediate no-op when none."""
        try:
            listview = self.query_one("#presence-list", ListView)
        except Exception:
            return
        blocked = [
            child
            for child in listview.children
            if isinstance(child, PresenceRow) and child.status == "blocked"
        ]
        if not blocked:
            return
        self._pulse_bright = not self._pulse_bright
        for row in blocked:
            row.set_pulse(self._pulse_bright)
