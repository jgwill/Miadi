"""Tests for the Tide Studio Presence Rail — the herdr observer seam."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from tide_runtime.herdr import HerdrResult


def _agents_payload(rows: list[dict]) -> str:
    """Wrap agent rows in herdr's ``{"result": {"agents": [...]}}`` envelope."""
    return json.dumps({"result": {"agents": rows}})


class MutableStubRunner:
    """Injected herdr runner whose snapshot the test can flip between polls.

    The Python analogue of ``StubRunner`` in ``test_herdr.py`` — no live herdr
    instance is needed; reassign ``.rows`` to simulate the herd changing.
    """

    def __init__(self, rows: list[dict]) -> None:
        self.rows = rows
        self.calls: list[list[str]] = []

    def __call__(self, command: list[str]) -> HerdrResult:
        self.calls.append(list(command))
        return HerdrResult(returncode=0, stdout=_agents_payload(self.rows), stderr="")


def _row(agent: str = "claude", status: str = "working", pane_id="w1:p1", **extra) -> dict:
    row = {
        "agent": agent,
        "agent_status": status,
        "pane_id": pane_id,
        "workspace_id": "w1",
        "tab_id": "w1:t1",
        "cwd": "/x",
        "focused": False,
    }
    row.update(extra)
    return row


def _patch_runtime(monkeypatch: pytest.MonkeyPatch, app_module) -> None:
    """Neutralise the file-backed runtime + rail motion so polls are pure."""
    monkeypatch.setenv("TIDE_PRESENCE_MOTION", "0")
    monkeypatch.setenv("TIDE_PRESENCE_POLL_SECONDS", "999")
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="observer"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)


async def _wait_rows(pilot, rail) -> None:
    """Pause until the rail's ListView has actually mounted its agent rows."""
    from tide_runtime.tui.presence_rail import PresenceRow

    for _ in range(20):
        listview = rail.query_one("#presence-list")
        if any(isinstance(child, PresenceRow) for child in listview.children):
            return
        await pilot.pause()


def _messages(notes: list) -> list[str]:
    return [args[0] for (args, _kwargs) in notes if args]


@pytest.mark.asyncio
async def test_presence_hidden_when_herdr_unavailable(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module

    _patch_runtime(monkeypatch, app_module)

    def raising_runner(command: list[str]) -> HerdrResult:
        raise FileNotFoundError(command[0])

    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=raising_runner)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        await pilot.pause()

        rail = app.query_one(app_module.PresenceRail)
        assert rail.has_class("hidden")
        assert app._herdr_available is False
        # The existing tmux-era layout stays intact behind the hidden rail.
        assert app.query_one(app_module.FileExplorer) is not None
        assert app.query_one(app_module.FilePreviewPanel) is not None
        assert app.query_one(app_module.WorkspacePanel) is not None
        # Chrome shows nothing herdr-related when herdr is absent.
        assert "blocked" not in str(app.query_one("#topbar").render())


@pytest.mark.asyncio
async def test_presence_visible_orders_by_urgency(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.presence_rail import PresenceRow

    _patch_runtime(monkeypatch, app_module)

    rows = [
        _row(agent="claude", status="working", pane_id="w1:pW"),
        _row(agent="claude", status="blocked", pane_id="w1:pB"),  # colliding name
        _row(agent="gemini", status="done", pane_id="w1:pD"),
        _row(agent="ghost", status="idle", pane_id=None),          # unmapped
    ]
    app = app_module.TideStudio(
        start_path=tmp_path, herdr_runner=MutableStubRunner(rows)
    )

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        rail = app.query_one(app_module.PresenceRail)
        await _wait_rows(pilot, rail)

        assert not rail.has_class("hidden")
        assert app._herdr_available is True

        listview = rail.query_one("#presence-list")
        order = [c.pane_id for c in listview.children if isinstance(c, PresenceRow)]
        # blocked (0) → done (1) → working (2); the None pane never joins the rail.
        assert order == ["w1:pB", "w1:pD", "w1:pW"]

        assert app._presence_engine.tally(app._presence_agents) == (1, 1)
        topbar = str(app.query_one("#topbar").render())
        assert "1 blocked" in topbar
        assert "1 done" in topbar


@pytest.mark.asyncio
async def test_go_to_needer_walks_urgency_queue(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module

    _patch_runtime(monkeypatch, app_module)

    rows = [
        _row(agent="a", status="blocked", pane_id="w1:pB"),
        _row(agent="b", status="done", pane_id="w1:pD"),
        _row(agent="c", status="working", pane_id="w1:pW"),
    ]
    app = app_module.TideStudio(
        start_path=tmp_path, herdr_runner=MutableStubRunner(rows)
    )

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        rail = app.query_one(app_module.PresenceRail)
        await _wait_rows(pilot, rail)

        app.action_go_to_needer()
        assert rail._selected_pane_id == "w1:pB"  # blocked is most urgent
        app.action_go_to_needer()
        assert rail._selected_pane_id == "w1:pD"  # then done-unlooked
        app.action_go_to_needer()
        assert rail._selected_pane_id == "w1:pB"  # working never claims; wraps


@pytest.mark.asyncio
async def test_go_to_needer_all_clear_after_acking(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module

    _patch_runtime(monkeypatch, app_module)

    rows = [
        _row(agent="a", status="done", pane_id="w1:pD1"),
        _row(agent="b", status="done", pane_id="w1:pD2"),
    ]
    app = app_module.TideStudio(
        start_path=tmp_path, herdr_runner=MutableStubRunner(rows)
    )

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        rail = app.query_one(app_module.PresenceRail)
        await _wait_rows(pilot, rail)

        engine = app._presence_engine
        assert engine.acknowledge("w1:pD1") is True
        assert engine.acknowledge("w1:pD2") is True

        notes: list = []
        monkeypatch.setattr(app, "notify", lambda *a, **k: notes.append((a, k)))
        app.action_go_to_needer()

        assert app._needer_index == 0  # queue drained resets the cursor
        assert any("all clear" in msg for msg in _messages(notes))


@pytest.mark.asyncio
async def test_looking_acknowledges_done_row(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.presence_engine import glyph_for

    _patch_runtime(monkeypatch, app_module)

    rows = [
        _row(agent="a", status="done", pane_id="w1:pD"),
        _row(agent="b", status="working", pane_id="w1:pW"),
    ]
    app = app_module.TideStudio(
        start_path=tmp_path, herdr_runner=MutableStubRunner(rows)
    )

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        await app._poll_presence()
        rail = app.query_one(app_module.PresenceRail)
        await _wait_rows(pilot, rail)

        engine = app._presence_engine
        assert engine.tally(app._presence_agents) == (0, 1)  # one unlooked done

        done_agent = next(a for a in app._presence_agents if a.pane_id == "w1:pD")
        # Looking is acknowledgement — route through the rail's Selected message.
        app.on_presence_rail_agent_selected(
            app_module.PresenceRail.AgentSelected("w1:pD")
        )

        assert engine.tally(app._presence_agents) == (0, 0)  # tally decremented
        assert engine.effective_status(done_agent) == "idle"
        assert glyph_for(engine.effective_status(done_agent)) == "◦"


@pytest.mark.asyncio
async def test_transition_toast_silent_first_then_blocked(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui import app as app_module

    _patch_runtime(monkeypatch, app_module)

    runner = MutableStubRunner([_row(agent="a", status="working", pane_id="w1:pW")])
    app = app_module.TideStudio(start_path=tmp_path, herdr_runner=runner)

    notes: list = []
    monkeypatch.setattr(app, "notify", lambda *a, **k: notes.append((a, k)))

    async with app.run_test(size=(120, 40)) as pilot:
        # Let the on_mount seed poll adopt the baseline herd (silently).
        for _ in range(20):
            if app._presence_seeded:
                break
            await pilot.pause()
        assert app._presence_seeded is True
        # First sight of the herd fires no presence toast.
        assert not any(
            "blocked" in msg or "finished" in msg for msg in _messages(notes)
        )

        # A pane crosses into blocked — the next poll must speak.
        runner.rows = [_row(agent="a", status="blocked", pane_id="w1:pW")]
        await app._poll_presence()
        await pilot.pause()

        assert any("blocked" in msg for msg in _messages(notes))
