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
        assert save.flat is True
        assert save.region.height <= 2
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
