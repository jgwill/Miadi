"""Tests for the Tide Studio Steering Layer — Focus Pane center + herdr send seam."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from tide_runtime.herdr import HerdrReadResult, HerdrResult


def _row(agent: str = "claude", status: str = "blocked", pane_id="w1:pB", **extra) -> dict:
    row = {
        "agent": agent,
        "agent_status": status,
        "pane_id": pane_id,
        "workspace_id": "w1",
        "tab_id": "w1:t1",
        "cwd": "/home/mia/src/ironsilk",
        "focused": False,
    }
    row.update(extra)
    return row


class ScriptedHerdrRunner:
    """Injected herdr runner that dispatches by argv shape and records every call.

    - ``agent list``      → the scripted agents payload (``.rows`` is mutable so a
      test can flip the herd between polls, like ``MutableStubRunner``).
    - ``agent read``      → a canned pane tail with an approval prompt.
    - ``agent send``      → returncode 0 (the literal type step).
    - ``pane send-keys``  → returncode 0 (the Enter submit step).
    """

    def __init__(self, rows: list[dict]) -> None:
        self.rows = rows
        self.calls: list[list[str]] = []

    def __call__(self, command: list[str]) -> HerdrResult:
        self.calls.append(list(command))
        verb = command[1] if len(command) > 1 else ""
        sub = command[2] if len(command) > 2 else ""
        if verb == "agent" and sub == "list":
            return HerdrResult(0, json.dumps({"result": {"agents": self.rows}}), "")
        if verb == "agent" and sub == "read":
            return HerdrResult(
                0, json.dumps({"result": {"read": {"text": "$ prompt [y/N]"}}}), ""
            )
        if verb == "agent" and sub == "send":
            return HerdrResult(0, "", "")
        if verb == "pane" and sub == "send-keys":
            return HerdrResult(0, "", "")
        return HerdrResult(0, "{}", "")


def _patch_runtime(monkeypatch: pytest.MonkeyPatch, app_module, mode: str = "observer") -> None:
    """Neutralise the file-backed runtime + rail/tail motion so polls are pure.

    ``mode`` flows through the real mode source (``load_config`` → ``config.mode``
    → ``_mode_value`` → ``mode_label``), so a controller-mode test elevates the
    gate legitimately rather than bypassing it.
    """
    monkeypatch.setenv("TIDE_PRESENCE_MOTION", "0")
    monkeypatch.setenv("TIDE_PRESENCE_POLL_SECONDS", "999")
    monkeypatch.setenv("TIDE_TAIL_POLL_SECONDS", "999")
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode=mode))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)


def _messages(notes: list) -> list[str]:
    return [args[0] for (args, _kwargs) in notes if args]


def _send_calls(runner: ScriptedHerdrRunner) -> list[list[str]]:
    """Only the write-side calls — agent send + pane send-keys, in order."""
    return [c for c in runner.calls if c[1:3] in (["agent", "send"], ["pane", "send-keys"])]


async def _pump_until(pilot, predicate, tries: int = 60) -> bool:
    for _ in range(tries):
        if predicate():
            return True
        await pilot.pause()
    return predicate()


@pytest.mark.asyncio
async def test_selection_shows_focus_pane_hides_file_preview(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()

        # Center starts on the file preview.
        assert app.query_one(FocusPane).has_class("hidden")
        assert not app.query_one(app_module.FilePreviewPanel).has_class("hidden")

        # Landing on an agent swaps the center to the Focus Pane.
        app.on_presence_rail_agent_selected(
            app_module.PresenceRail.AgentSelected("w1:pB")
        )
        await pilot.pause()

        assert not app.query_one(FocusPane).has_class("hidden")
        assert app.query_one(app_module.FilePreviewPanel).has_class("hidden")
        assert app._selected_focus_pane_id == "w1:pB"


@pytest.mark.asyncio
async def test_toggle_files_swaps_back(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        app._focus_agent("w1:pB")
        await pilot.pause()
        assert not app.query_one(FocusPane).has_class("hidden")

        # `f` returns the center to the file preview (swap the Focus Pane out).
        app.action_toggle_files()
        await pilot.pause()

        assert app.query_one(FocusPane).has_class("hidden")
        assert not app.query_one(app_module.FilePreviewPanel).has_class("hidden")


@pytest.mark.asyncio
async def test_transition_recorded_and_rendered_in_events(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)

    runner = ScriptedHerdrRunner([_row(status="working", pane_id="w1:pW")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()  # seed baseline (working — no transition)
        app._focus_agent("w1:pW")
        await pilot.pause()

        # The pane crosses working → blocked; the next poll records the event
        # and repaints the selected Focus Pane's events block in place.
        runner.rows = [_row(status="blocked", pane_id="w1:pW")]
        await app._poll_presence()
        await pilot.pause()

        rendered = str(app.query_one(FocusPane).render())
        assert "blocked" in rendered
        assert "human_input_required (blocked)" in rendered


@pytest.mark.asyncio
async def test_poll_tail_populates_and_guards_stale(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        app._focus_agent("w1:pB")
        await pilot.pause()

        # A real read paints the canned pane tail verbatim (read-only).
        await app._poll_tail()
        await pilot.pause()
        assert "$ prompt [y/N]" in str(app.query_one(FocusPane).render())

        # Selection race: the read moves the selection mid-flight — the stale
        # tail is discarded, never painted over the new selection.
        def racing_read(pane_id, lines=30, runner=None, source="recent"):
            app._selected_focus_pane_id = "w1:pOTHER"
            return HerdrReadResult(available=True, text="STALE-TAIL", error="")

        monkeypatch.setattr(app_module, "read_pane", racing_read)
        await app._poll_tail()
        await pilot.pause()
        assert "STALE-TAIL" not in str(app.query_one(FocusPane).render())


@pytest.mark.asyncio
async def test_controller_approve_sends_and_submits(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module, mode="controller")

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._refresh_ui_state()  # mode_label ← controller (real source)
        await app._poll_presence()     # _herdr_available ← True
        assert app.mode_label == "controller"
        assert app._herdr_available is True

        app._focus_agent("w1:pB")
        fp = app.query_one(FocusPane)
        assert await _pump_until(pilot, lambda: app.focused is fp, tries=20)

        # ⏎ approves through the full path: widget → app gate → send seam.
        await pilot.press("enter")
        assert await _pump_until(
            pilot, lambda: any(c[1:3] == ["pane", "send-keys"] for c in runner.calls)
        )

        send = [c for c in runner.calls if c[1:3] == ["agent", "send"]]
        keys = [c for c in runner.calls if c[1:3] == ["pane", "send-keys"]]
        assert send and send[0][3:] == ["w1:pB", "y"]
        assert keys and keys[0][3:] == ["w1:pB", "Enter"]


@pytest.mark.asyncio
async def test_observer_approve_sends_nothing_and_names_controller(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)  # observer

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        app._focus_agent("w1:pB")
        await pilot.pause()

        notes: list = []
        monkeypatch.setattr(app, "notify", lambda *a, **k: notes.append((a, k)))

        # App-level defense in depth: a steer request in observer mode is
        # refused at the handler and speaks the elevation truth.
        app.on_focus_pane_steer_requested(
            app_module.FocusPane.SteerRequested("w1:pB", "approve", "y")
        )
        await pilot.pause()

        assert _send_calls(runner) == []  # nothing reached herdr's write side
        assert any("controller" in m for m in _messages(notes))


@pytest.mark.asyncio
async def test_backspace_dismiss_drops_tally_and_sends_nothing(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.focus_pane import FocusPane

    _patch_runtime(monkeypatch, app_module)  # observer — dismiss is ungated

    runner = ScriptedHerdrRunner([_row(status="blocked", pane_id="w1:pB")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        engine = app._presence_engine
        assert engine.tally(app._presence_agents) == (1, 0)

        app._focus_agent("w1:pB")
        fp = app.query_one(FocusPane)
        assert await _pump_until(pilot, lambda: app.focused is fp, tries=20)

        # ⌫ dismisses the blocked claim locally — allowed even in observer mode.
        await pilot.press("backspace")
        await pilot.pause()

        assert engine.tally(app._presence_agents) == (0, 0)  # claim dropped
        assert engine.effective_status(
            next(a for a in app._presence_agents if a.pane_id == "w1:pB")
        ) == "blocked"  # glyph stays honest — dismiss is not steering
        assert _send_calls(runner) == []  # dismiss touches nothing on the wire
