"""Tests for the Tide Studio Focus Pane — the center agent-detail surface."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from tide_runtime.herdr import HerdrAgent


def _agent(
    agent: str = "claude",
    status: str = "blocked",
    pane_id: str = "w1:pB",
    cwd: str = "/home/mia/src/ironsilk",
    label=None,
) -> HerdrAgent:
    return HerdrAgent(
        agent=agent,
        agent_status=status,
        workspace_id="w1",
        tab_id="w1:t1",
        pane_id=pane_id,
        cwd=cwd,
        focused=False,
        terminal_id=None,
        label=label,
    )


def _event(kind: str = "blocked", hh: int = 14, mm: int = 30, detail: str = ""):
    """A duck-typed EventLogEntry stand-in — keeps this test independent of the
    sibling event_log module forged in the same wave."""
    return SimpleNamespace(
        ts=datetime(2026, 7, 21, hh, mm, tzinfo=timezone.utc),
        pane_id="w1:pB",
        kind=kind,
        detail=detail,
    )


def _make_harness():
    """One-widget harness App that records the FocusPane's bubbled messages."""
    from textual.app import App, ComposeResult

    from tide_runtime.tui.focus_pane import FocusPane

    class FocusHarness(App):
        def __init__(self) -> None:
            super().__init__()
            self.steer_msgs: list = []
            self.dismiss_msgs: list = []

        def compose(self) -> ComposeResult:
            yield FocusPane(id="focus-pane")

        def on_focus_pane_steer_requested(self, message) -> None:
            self.steer_msgs.append(message)

        def on_focus_pane_dismiss_requested(self, message) -> None:
            self.dismiss_msgs.append(message)

    return FocusHarness


@pytest.mark.asyncio
async def test_renders_header_events_and_tail(tmp_path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        fp.set_agent(_agent(), "blocked", "controller", "#d8452f")
        fp.set_events([_event(kind="blocked", detail="human_input_required (blocked)")])
        fp.set_tail("herdr: awaiting your approval")
        await pilot.pause()

        rendered = str(fp.render())
        # header: name + status word
        assert "claude" in rendered
        assert "blocked" in rendered
        # sub-line: pane id + cwd tail
        assert "w1:pB" in rendered
        assert "src/ironsilk" in rendered
        # events: the HH:MM stamp and the detail line
        assert "14:30" in rendered
        assert "human_input_required (blocked)" in rendered
        # tail: read-only content shown verbatim
        assert "herdr: awaiting your approval" in rendered


@pytest.mark.asyncio
async def test_controller_approve_posts_steer(tmp_path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        fp.set_agent(_agent(pane_id="w1:pB"), "blocked", "controller", None)
        fp.focus()
        await pilot.pause()

        await pilot.press("enter")
        await pilot.pause()

        assert len(app.steer_msgs) == 1
        msg = app.steer_msgs[0]
        assert (msg.verb, msg.text, msg.pane_id) == ("approve", "y", "w1:pB")


@pytest.mark.asyncio
async def test_controller_reject_posts_steer(tmp_path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        fp.set_agent(_agent(pane_id="w1:pB"), "blocked", "controller", None)
        fp.focus()
        await pilot.pause()

        await pilot.press("x")
        await pilot.pause()

        assert len(app.steer_msgs) == 1
        msg = app.steer_msgs[0]
        assert (msg.verb, msg.text, msg.pane_id) == ("reject", "n", "w1:pB")


@pytest.mark.asyncio
async def test_dismiss_always_posts(tmp_path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        # Observer mode: dismiss is a local acknowledgement, still allowed.
        fp.set_agent(_agent(pane_id="w1:pB"), "blocked", "observer", None)
        fp.focus()
        await pilot.pause()

        await pilot.press("backspace")
        await pilot.pause()

        assert len(app.dismiss_msgs) == 1
        assert app.dismiss_msgs[0].pane_id == "w1:pB"
        # Dismiss is not steering — nothing lands on the steer channel.
        assert app.steer_msgs == []


@pytest.mark.asyncio
async def test_observer_approve_notifies_truth_and_posts_nothing(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        fp.set_agent(_agent(pane_id="w1:pB"), "blocked", "observer", None)
        fp.focus()
        await pilot.pause()

        notes: list = []
        monkeypatch.setattr(fp, "notify", lambda *a, **k: notes.append((a, k)))

        await pilot.press("enter")
        await pilot.pause()

        # No steer message escaped the widget in observer mode.
        assert app.steer_msgs == []
        # The elevation truth was spoken.
        messages = [a[0] for (a, _k) in notes if a]
        assert any("observer" in m and "human-only" in m for m in messages)


@pytest.mark.asyncio
async def test_controller_edit_prefills_prompt_and_posts_entered_text(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.focus_pane import FocusPane

    app = _make_harness()()
    async with app.run_test(size=(120, 40)) as pilot:
        fp = app.query_one(FocusPane)
        fp.set_agent(_agent(pane_id="w1:pB"), "blocked", "controller", None)
        fp.focus()
        await pilot.pause()

        pushed: list = []

        def fake_push(screen, callback=None, *a, **k):
            pushed.append((screen, callback))

        monkeypatch.setattr(app, "push_screen", fake_push)

        await pilot.press("e")
        await pilot.pause()

        # The edit modal opened prefilled with the canned approval line "y".
        assert len(pushed) == 1
        screen, callback = pushed[0]
        assert screen.value == "y"

        # Simulate the human editing + confirming — the entered text steers.
        callback("run the failing test again")
        await pilot.pause()

        assert len(app.steer_msgs) == 1
        msg = app.steer_msgs[0]
        assert (msg.verb, msg.text, msg.pane_id) == (
            "edit",
            "run the failing test again",
            "w1:pB",
        )
