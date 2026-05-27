# Ref: jgwill/Miadi#265
"""Tests for branch-aware scene profile resolution."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import yaml

from hermes_navigator.models import SceneProfile, SceneProfileTemplate, SceneWindow
from hermes_navigator.scene import SceneProfileLoader, get_current_branch, resolve_profile_template
from hermes_navigator.tui.project import legacy_project_config_path

_REPO_ROOT = Path(__file__).resolve().parents[3]
_TEST_WORK_ROOT = Path(__file__).resolve().parent / ".test-work"


def _make_tmpl(name, branch_pattern="*", issue_pattern="", profile=SceneProfile.CODING):
    return SceneProfileTemplate(name=name, profile=profile, branch_pattern=branch_pattern, issue_pattern=issue_pattern)


def _temp_project_dir() -> tempfile.TemporaryDirectory[str]:
    _TEST_WORK_ROOT.mkdir(exist_ok=True)
    return tempfile.TemporaryDirectory(dir=_TEST_WORK_ROOT)


def test_get_current_branch_in_git_repo():
    branch = get_current_branch(str(_REPO_ROOT))
    assert branch is not None
    assert len(branch) > 0


def test_resolve_profile_template_issue_priority():
    branch_tmpl = _make_tmpl("by-branch", branch_pattern="main")
    issue_tmpl = _make_tmpl("by-issue", issue_pattern="#265")
    result = resolve_profile_template(str(_REPO_ROOT), [branch_tmpl, issue_tmpl], branch="main", issue_ref="#265")
    assert result is not None
    assert result.name == "by-issue"


def test_resolve_profile_template_branch_specificity():
    catchall = _make_tmpl("catchall", branch_pattern="*")
    partial = _make_tmpl("partial", branch_pattern="feat/*")
    exact = _make_tmpl("exact", branch_pattern="feat/foo")
    result = resolve_profile_template(str(_REPO_ROOT), [catchall, partial, exact], branch="feat/foo")
    assert result is not None
    assert result.name == "exact"


def test_scene_profile_loader_empty_project():
    with _temp_project_dir() as tmp:
        loader = SceneProfileLoader()
        templates = loader.load_from_project(tmp)
        assert templates == []


def test_scene_profile_loader_from_tide_project_config():
    with _temp_project_dir() as tmp:
        project_data = {
            "name": "test-proj",
            "domain": "miadi",
            "profile": "coding",
            "scenes": [{"name": "main", "branch_pattern": "feat/*", "windows": [{"app": "terminal", "target": "."}]}],
        }
        os.makedirs(os.path.join(tmp, ".miadi"), exist_ok=True)
        with open(os.path.join(tmp, ".miadi", "tide.yaml"), "w", encoding="utf-8") as handle:
            yaml.dump(project_data, handle)
        loader = SceneProfileLoader()
        templates = loader.load_from_project(tmp)
        assert len(templates) == 1
        assert templates[0].name == "main"
        assert templates[0].branch_pattern == "feat/*"


def test_scene_profile_loader_from_legacy_root_config():
    with _temp_project_dir() as tmp:
        project_data = {
            "name": "test-proj",
            "domain": "miadi",
            "profile": "coding",
            "scenes": [{"name": "main", "branch_pattern": "feat/*", "windows": [{"app": "terminal", "target": "."}]}],
        }
        with open(legacy_project_config_path(Path(tmp)), "w", encoding="utf-8") as handle:
            yaml.dump(project_data, handle)
        loader = SceneProfileLoader()
        templates = loader.load_from_project(tmp)
        assert len(templates) == 1
        assert templates[0].name == "main"
        assert templates[0].branch_pattern == "feat/*"
