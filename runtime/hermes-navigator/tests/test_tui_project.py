"""Tests for Hermes Navigator Studio project metadata."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from pathlib import Path

import pytest

from hermes_navigator.tui.project import HnavigProject


def test_project_create_and_load(tmp_path: Path) -> None:
    project_dir = tmp_path / "workspace"
    project = HnavigProject.create(
        project_dir,
        name="Workspace",
        universe="miadi",
        issue_ref="#265",
    )

    loaded = HnavigProject.load(project_dir)

    assert project_dir.joinpath(".hnavig.yaml").exists()
    assert project.name == "Workspace"
    assert loaded.name == "Workspace"
    assert loaded.universe == "miadi"
    assert loaded.issue_ref == "#265"


def test_project_discover_walks_up(tmp_path: Path) -> None:
    root = tmp_path / "root"
    nested = root / "src" / "feature"
    nested.mkdir(parents=True)
    HnavigProject.create(root, name="Root Project")

    discovered = HnavigProject.discover(nested)

    assert discovered is not None
    assert discovered.name == "Root Project"


def test_project_load_missing_file_returns_defaults(tmp_path: Path) -> None:
    loaded = HnavigProject.load(tmp_path)

    assert loaded.name == tmp_path.name
    assert loaded.universe == ""
    assert loaded.notes == []


def test_studio_app_imports(tmp_path: Path) -> None:
    pytest.importorskip("textual", reason="studio extra not installed")
    from hermes_navigator.tui.app import HermesStudio

    app = HermesStudio(start_path=tmp_path)

    assert app.cwd == tmp_path.resolve()
