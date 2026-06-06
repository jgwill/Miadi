"""Tests for Tide Runtime Studio project metadata."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from pathlib import Path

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
