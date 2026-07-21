"""Tests for Tide Runtime Studio project metadata."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest
import yaml

from tide_runtime.tui.project import (
    LEGACY_PROJECT_CONFIG_DISPLAY,
    ProjectConfig,
    legacy_project_config_path,
    project_config_path,
)


def test_project_create_and_load(tmp_path: Path) -> None:
    project_dir = tmp_path / "workspace"
    project = ProjectConfig.create(
        project_dir,
        name="Workspace",
        description="A Tide workspace for Miadi orchestration",
        domain="miadi",
        issue_ref="#265",
    )

    loaded = ProjectConfig.load(project_dir)

    assert project_config_path(project_dir).exists()
    assert project.name == "Workspace"
    assert project.description == "A Tide workspace for Miadi orchestration"
    assert loaded.name == "Workspace"
    assert loaded.description == "A Tide workspace for Miadi orchestration"
    assert loaded.domain == "miadi"
    assert loaded.issue_ref == "#265"


def test_project_init_cli_writes_description(tmp_path: Path) -> None:
    from click.testing import CliRunner

    from tide_runtime.cli import main

    project_dir = tmp_path / "workspace"
    project_dir.mkdir()

    result = CliRunner().invoke(
        main,
        [
            "project",
            "init",
            str(project_dir),
            "--name",
            "Workspace",
            "--description",
            "Relate Tide runtime work to Miadi Chronicle voice episodes",
            "--domain",
            "miadi",
            "--issue",
            "#265",
        ],
    )

    assert result.exit_code == 0
    loaded = ProjectConfig.load(project_dir)
    assert loaded.description == "Relate Tide runtime work to Miadi Chronicle voice episodes"
    assert loaded.to_dict()["description"] == loaded.description


def test_project_discover_walks_up(tmp_path: Path) -> None:
    root = tmp_path / "root"
    nested = root / "src" / "feature"
    nested.mkdir(parents=True)
    ProjectConfig.create(root, name="Root Project")

    discovered = ProjectConfig.discover(nested)

    assert discovered is not None
    assert discovered.name == "Root Project"


def test_project_load_missing_file_returns_defaults(tmp_path: Path) -> None:
    loaded = ProjectConfig.load(tmp_path)

    assert loaded.name == tmp_path.name
    assert loaded.domain == ""
    assert loaded.notes == []


def test_project_discovers_legacy_root_config_read_only(tmp_path: Path) -> None:
    legacy_path = legacy_project_config_path(tmp_path)
    legacy_path.write_text(
        yaml.safe_dump(
            {
                "name": "Legacy Workspace",
                "domain": "miadi",
                "issue_ref": "#265",
            },
            sort_keys=False,
        ),
        encoding="utf-8",
    )

    loaded = ProjectConfig.load(tmp_path)
    discovered = ProjectConfig.discover(tmp_path / "nested")

    assert loaded.name == "Legacy Workspace"
    assert loaded.domain == "miadi"
    assert discovered is not None
    assert discovered.name == "Legacy Workspace"
    assert not project_config_path(tmp_path).exists()


def test_project_save_redirects_legacy_path_to_current_config(tmp_path: Path) -> None:
    ProjectConfig(name="Workspace").save(tmp_path / LEGACY_PROJECT_CONFIG_DISPLAY)

    assert project_config_path(tmp_path).exists()
    assert not legacy_project_config_path(tmp_path).exists()


def test_studio_app_imports(tmp_path: Path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.app import TideStudio

    app = TideStudio(start_path=tmp_path)

    assert app.cwd == tmp_path.resolve()


def test_file_preview_loads_small_utf8_text(tmp_path: Path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.app import _load_text_preview

    target = tmp_path / "note.md"
    target.write_text("line one\nline two\n", encoding="utf-8")

    result = _load_text_preview(target)

    assert result.ok is True
    assert result.text == "line one\nline two\n"
    assert result.path == target.resolve()


def test_file_preview_rejects_binary_content(tmp_path: Path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.app import _load_text_preview

    target = tmp_path / "image.bin"
    target.write_bytes(b"text\x00binary")

    result = _load_text_preview(target)

    assert result.ok is False
    assert "Binary-looking" in result.message


def test_file_preview_rejects_oversized_files(tmp_path: Path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from tide_runtime.tui.app import _load_text_preview

    target = tmp_path / "large.txt"
    target.write_text("abcdef", encoding="utf-8")

    result = _load_text_preview(target, max_bytes=5)

    assert result.ok is False
    assert "too large" in result.message


@pytest.mark.asyncio
async def test_studio_previews_text_files_in_observer_mode(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import Button, TextArea

    from tide_runtime.tui import app as app_module

    target = tmp_path / "notes.txt"
    target.write_text("observer preview\n", encoding="utf-8")
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="observer"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)

    app = app_module.TideStudio(start_path=tmp_path)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        app.on_file_explorer_file_selected(app_module.FileExplorer.FileSelected(target))
        await pilot.pause()

        preview = app.query_one(app_module.FilePreviewPanel)
        editor = preview.query_one("#file-text", TextArea)
        save = preview.query_one("#file-save", Button)

        assert list(preview.query("#file-status")) == []
        assert preview.selected_path == target.resolve()
        assert editor.text == "observer preview\n"
        assert editor.read_only is True
        assert save.compact is True
        # D3: `flat` painted a `border: block` that, squeezed to height 2, left a
        # ▄▄▄▄/▀▀▀▀ blob with no room for the label. Compact-only fixes it.
        assert save.flat is False
        assert save.region.height == 1
        assert save.content_size.height >= 1
        strip = app.screen._compositor.render_strips()[save.region.y]
        label_text = strip.crop(save.region.x, save.region.x + save.region.width).text
        assert "Save" in label_text
        assert save.disabled is True


@pytest.mark.asyncio
async def test_studio_saves_text_files_only_in_controller_mode(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import Button, TextArea

    from tide_runtime.tui import app as app_module

    target = tmp_path / "notes.txt"
    target.write_text("before\n", encoding="utf-8")
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="controller"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)

    app = app_module.TideStudio(start_path=tmp_path)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()
        app.on_file_explorer_file_selected(app_module.FileExplorer.FileSelected(target))
        await pilot.pause()

        preview = app.query_one(app_module.FilePreviewPanel)
        editor = preview.query_one("#file-text", TextArea)
        save = preview.query_one("#file-save", Button)

        assert editor.read_only is False
        editor.load_text("after\n")
        await pilot.pause()

        assert save.disabled is False
        assert preview.save_selected_file() is True
        assert target.read_text(encoding="utf-8") == "after\n"
        assert save.disabled is True


@pytest.mark.asyncio
async def test_studio_resizes_panels_with_mouse_handles(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual import events

    from tide_runtime.tui import app as app_module

    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="observer"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)

    app = app_module.TideStudio(start_path=tmp_path)

    async with app.run_test(size=(120, 40)) as pilot:
        await pilot.pause()

        column_handle = app.query_one("#column-resize-handle", app_module.PanelResizeHandle)
        row_handle = app.query_one("#row-resize-handle", app_module.PanelResizeHandle)
        initial_explorer_width = app._explorer_width_percent
        initial_file_height = app._file_preview_height_percent

        column_handle.on_mouse_down(
            events.MouseDown(
                column_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=30,
                screen_y=10,
            )
        )
        column_handle.on_mouse_move(
            events.MouseMove(
                column_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=18,
                screen_y=10,
            )
        )
        column_handle.on_mouse_up(
            events.MouseUp(
                column_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=18,
                screen_y=10,
            )
        )
        await pilot.pause()

        row_handle.on_mouse_down(
            events.MouseDown(
                row_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=50,
                screen_y=12,
            )
        )
        row_handle.on_mouse_move(
            events.MouseMove(
                row_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=50,
                screen_y=20,
            )
        )
        row_handle.on_mouse_up(
            events.MouseUp(
                row_handle,
                0,
                0,
                0,
                0,
                1,
                False,
                False,
                False,
                screen_x=50,
                screen_y=20,
            )
        )
        await pilot.pause()

        assert app._explorer_width_percent < initial_explorer_width
        assert str(app.query_one(app_module.FileExplorer).styles.width).endswith("w")
        assert app._file_preview_height_percent > initial_file_height
        assert str(app.query_one(app_module.FilePreviewPanel).styles.height).endswith("h")


def _patch_offline_runtime(monkeypatch, app_module) -> None:
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="observer"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)


@pytest.mark.asyncio
async def test_explorer_focused_with_cursor_on_mount(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D4: the explorer list holds focus and shows a cursor as soon as it mounts."""
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import ListView

    from tide_runtime.tui import app as app_module

    (tmp_path / "sub").mkdir()
    (tmp_path / "a.txt").write_text("hi\n", encoding="utf-8")
    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(6):
            await pilot.pause()
        listing = app.query_one("#explorer-list", ListView)
        assert app.focused is listing
        assert listing.index == 0  # a visible cursor, so Enter has a target


@pytest.mark.asyncio
async def test_explorer_enter_descends_into_directory(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D4: pressing Enter on a focused, cursored list descends into the dir."""
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import ListView

    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.app import FileExplorerEntry

    (tmp_path / "sub").mkdir()
    (tmp_path / "sub" / "inner.txt").write_text("x\n", encoding="utf-8")
    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(6):
            await pilot.pause()
        start_cwd = app.cwd
        listing = app.query_one("#explorer-list", ListView)
        for index, child in enumerate(listing.children):
            if isinstance(child, FileExplorerEntry) and child.path and child.path.name == "sub":
                listing.index = index
        await pilot.press("enter")
        for _ in range(6):
            await pilot.pause()
        assert app.cwd != start_cwd
        assert app.cwd.name == "sub"


@pytest.mark.asyncio
async def test_focus_jump_keys_move_focus(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D4: e/f/w steer keystrokes to explorer, file, and workspace panels."""
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import DataTable, ListView, TextArea

    from tide_runtime.tui import app as app_module

    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(6):
            await pilot.pause()
        await pilot.press("f")
        await pilot.pause()
        assert isinstance(app.focused, TextArea)
        await pilot.press("w")
        await pilot.pause()
        assert isinstance(app.focused, DataTable)
        await pilot.press("e")
        await pilot.pause()
        assert app.focused is app.query_one("#explorer-list", ListView)


@pytest.mark.asyncio
async def test_keyboard_resize_bindings_adjust_layout(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D7: ctrl+arrows adjust the explorer width and file-preview height."""
    pytest.importorskip("textual", reason="studio extra not installed")

    from tide_runtime.tui import app as app_module

    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(6):
            await pilot.pause()
        ew0 = app._explorer_width_percent
        fh0 = app._file_preview_height_percent

        await pilot.press("ctrl+right")
        await pilot.pause()
        assert app._explorer_width_percent > ew0
        await pilot.press("ctrl+left", "ctrl+left")
        await pilot.pause()
        assert app._explorer_width_percent < ew0

        await pilot.press("ctrl+down")
        await pilot.pause()
        assert app._file_preview_height_percent > fh0
        await pilot.press("ctrl+up", "ctrl+up")
        await pilot.pause()
        assert app._file_preview_height_percent < fh0

        # Clamped, never runaway.
        for _ in range(30):
            await pilot.press("ctrl+left")
        await pilot.pause()
        assert app._explorer_width_percent >= app_module._MIN_EXPLORER_WIDTH_PERCENT


@pytest.mark.asyncio
async def test_status_bar_renders_full_line_with_long_cwd(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D2: a long cwd no longer collapses the footer to a bare `cwd:`."""
    pytest.importorskip("textual", reason="studio extra not installed")

    from tide_runtime.tui import app as app_module

    deep = tmp_path.joinpath(*[f"segment{i}" for i in range(14)])
    deep.mkdir(parents=True)
    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=deep)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(4):
            await pilot.pause()
        status = app.query_one(app_module.StatusBar)
        row = app.screen._compositor.render_strips()[status.region.y].text
        # cwd shortened, and domain + mode remain on screen (not wrapped away).
        assert "domain:" in row
        assert "mode: observer" in row
        assert row.strip() != "cwd:"


@pytest.mark.asyncio
async def test_topbar_shows_labeled_chips_and_project(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D1 + T2: topbar labels mode/domain and shows the open project's name."""
    pytest.importorskip("textual", reason="studio extra not installed")

    from tide_runtime.tui import app as app_module
    from tide_runtime.tui.project import ProjectConfig

    ProjectConfig.create(tmp_path, name="tide-lab", domain="miadi")
    monkeypatch.setattr(app_module, "load_config", lambda: SimpleNamespace(mode="observer"))
    monkeypatch.setattr(app_module, "SessionStore", None)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(6):
            await pilot.pause()
        topbar = str(app.query_one("#topbar", app_module.Static).render())
        assert "mode:" in topbar
        assert "domain:" in topbar
        assert "project:" in topbar
        assert "tide-lab" in topbar


@pytest.mark.asyncio
async def test_resize_handles_render_full_length_bars(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D5: handles fill their whole span (a ┃ column, a ─ line), not a stray dash."""
    pytest.importorskip("textual", reason="studio extra not installed")

    from tide_runtime.tui import app as app_module

    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(4):
            await pilot.pause()
        column = app.query_one("#column-resize-handle", app_module.PanelResizeHandle)
        row = app.query_one("#row-resize-handle", app_module.PanelResizeHandle)
        strips = app.screen._compositor.render_strips()

        # The column handle draws its bar char on every row it spans.
        col_x = column.region.x
        col_rows = [
            strips[y].crop(col_x, col_x + 1).text
            for y in range(column.region.y, column.region.y + column.region.height)
        ]
        assert col_rows.count("┃") == column.region.height >= 2

        # The row handle draws its bar char across its whole width.
        row_line = strips[row.region.y].crop(row.region.x, row.region.x + row.region.width).text
        assert set(row_line.strip()) == {"─"}
        assert len(row_line.strip()) >= 2


@pytest.mark.asyncio
async def test_help_screen_body_scrolls(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """D6: the help body scrolls so nothing clips at 38 rows, and lists e/f/w."""
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.containers import VerticalScroll

    from tide_runtime.tui import app as app_module

    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(4):
            await pilot.pause()
        await pilot.press("question_mark")
        for _ in range(4):
            await pilot.pause()
        body = app.screen.query_one("#help-body", VerticalScroll)
        assert body.max_scroll_y > 0  # content taller than the view → scrollable
        assert app.focused is body  # focused, so ↑/↓/PgDn move it

        before = body.scroll_offset.y
        await pilot.press("pagedown")
        await pilot.pause()
        assert body.scroll_offset.y > before


@pytest.mark.asyncio
async def test_workspace_relabels_observer_recorded_session(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """T1: a session recorded in observer mode is never shown as `active`."""
    pytest.importorskip("textual", reason="studio extra not installed")
    from textual.widgets import DataTable

    from tide_runtime.tui import app as app_module

    _patch_offline_runtime(monkeypatch, app_module)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(4):
            await pilot.pause()
        workspace = app.query_one(app_module.WorkspacePanel)
        recorded = {"obs-sess"}
        session = SimpleNamespace(
            name="obs-sess", status="active", last_active="2026-07-21T00:00:00", session_id="deadbeef"
        )
        workspace.set_sessions([session], recorded)
        table = workspace.query_one("#sessions-table", DataTable)
        status_cell = table.get_row_at(0)[1]
        assert status_cell == "recorded (observer — no terminal)"
        assert status_cell != "active"


@pytest.mark.asyncio
async def test_new_session_observer_mode_is_honest(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """T1: observer-mode session creation warns with the elevation path and
    tracks the record as terminal-less (never auto-elevating)."""
    pytest.importorskip("textual", reason="studio extra not installed")

    from tide_runtime.tui import app as app_module

    monkeypatch.setattr(
        app_module,
        "load_config",
        lambda: SimpleNamespace(mode="observer", session_db_path=None, scene_db_path=None),
    )

    class _FakeStore:
        def __init__(self, _path=None) -> None:
            pass

        async def get_session(self, _name):
            return None

        async def create_session(self, name):
            return SimpleNamespace(name=name, status="active")

    monkeypatch.setattr(app_module, "SessionStore", _FakeStore)
    monkeypatch.setattr(app_module, "SceneStore", None)
    monkeypatch.setattr(app_module, "DomainDetector", None)

    app = app_module.TideStudio(start_path=tmp_path)
    async with app.run_test(size=(106, 38)) as pilot:
        for _ in range(4):
            await pilot.pause()

        notes: list = []
        monkeypatch.setattr(app, "notify", lambda *a, **k: notes.append((a, k)))
        # Spawn is refused in observer mode → subprocess returns non-zero.
        monkeypatch.setattr(
            app,
            "_run_subprocess",
            lambda *a, **k: _return_failed(),
        )

        await app._new_session_worker("obs-sess")

        messages = [a[0] for (a, _k) in notes if a]
        assert any("tide mode controller" in m for m in messages)
        assert any("observer" in m for m in messages)
        assert "obs-sess" in app._observer_recorded_sessions


async def _return_failed():
    return SimpleNamespace(returncode=1, stdout="", stderr="ACTIVE_CONTROLLER mode required")
