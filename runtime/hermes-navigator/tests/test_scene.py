# Ref: jgwill/Miadi#250
"""Tests for SceneStore — activate/snapshot/resume/list semantics."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from hermes_navigator.models import SceneProfile
from hermes_navigator.scene import SceneLauncher, SceneStore, SceneWindow, WorkspaceStore


@pytest.fixture
def store(tmp_path):
    return SceneStore(tmp_path / "scenes.db")


# ---------------------------------------------------------------------------
# activate_scene
# ---------------------------------------------------------------------------


async def test_activate_scene_creates_scene(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), profile=SceneProfile.CODING)
    assert sc.scene_id
    assert sc.workspace_id == sc.scene_id
    assert sc.project_path == str(tmp_path)
    assert sc.profile == SceneProfile.CODING
    assert sc.status == "active"
    assert sc.windows  # default windows should be populated


async def test_workspace_aliases_use_scene_store_compatibly(tmp_path) -> None:
    store = WorkspaceStore(tmp_path / "workspaces.db")

    workspace = await store.activate_workspace(project_path=str(tmp_path), name="ws")
    snapshot = await store.snapshot_workspace(workspace_id=workspace.workspace_id)
    resumed = await store.resume_workspace("ws")
    workspaces = await store.list_workspaces()

    assert workspace.scene_id == workspace.workspace_id
    assert snapshot is not None
    assert resumed is not None
    assert [item.name for item in workspaces] == ["ws"]


async def test_activate_scene_default_name_is_dirname(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path))
    assert sc.name == tmp_path.name


async def test_activate_scene_explicit_name(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), name="my-scene")
    assert sc.name == "my-scene"


async def test_activate_scene_with_issue_ref(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(
        project_path=str(tmp_path),
        issue_ref="jgwill/Miadi#250",
    )
    assert sc.issue_ref == "jgwill/Miadi#250"


async def test_activate_scene_updates_existing(store: SceneStore, tmp_path) -> None:
    sc1 = await store.activate_scene(project_path=str(tmp_path), name="shared")
    sc2 = await store.activate_scene(project_path=str(tmp_path), name="shared",
                                      profile=SceneProfile.REVIEW)
    assert sc1.scene_id == sc2.scene_id  # same record updated
    assert sc2.profile == SceneProfile.REVIEW


async def test_activate_scene_custom_windows(store: SceneStore, tmp_path) -> None:
    custom = [SceneWindow(app="terminal", target=str(tmp_path), role="main")]
    sc = await store.activate_scene(project_path=str(tmp_path), windows=custom)
    assert len(sc.windows) == 1
    assert sc.windows[0].app == "terminal"


# ---------------------------------------------------------------------------
# snapshot_scene
# ---------------------------------------------------------------------------


async def test_snapshot_latest_active(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="snap-me")
    sc = await store.snapshot_scene()
    assert sc is not None
    assert sc.status == "snapshot"


async def test_snapshot_by_name(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="by-name")
    sc = await store.snapshot_scene(name="by-name")
    assert sc is not None
    assert sc.status == "snapshot"


async def test_snapshot_nonexistent_returns_none(store: SceneStore) -> None:
    sc = await store.snapshot_scene(name="does-not-exist")
    assert sc is None


async def test_snapshot_stores_context_id(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="ctx-snap")
    sc = await store.snapshot_scene(name="ctx-snap", context_snapshot_id="snap-abc")
    assert sc is not None
    assert sc.context_snapshot_id == "snap-abc"


# ---------------------------------------------------------------------------
# resume_scene
# ---------------------------------------------------------------------------


async def test_resume_active_scene(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="resumable")
    sc = await store.resume_scene("resumable")
    assert sc is not None
    assert sc.status == "active"
    assert sc.last_activated is not None


async def test_resume_snapshot_scene(store: SceneStore, tmp_path) -> None:
    """Resuming a snapshot should restore it to active status."""
    await store.activate_scene(project_path=str(tmp_path), name="snapped")
    await store.snapshot_scene(name="snapped")
    sc = await store.resume_scene("snapped")
    assert sc is not None
    assert sc.status == "active"


async def test_resume_nonexistent_returns_none(store: SceneStore) -> None:
    sc = await store.resume_scene("ghost")
    assert sc is None


# ---------------------------------------------------------------------------
# list_scenes
# ---------------------------------------------------------------------------


async def test_list_scenes_empty(store: SceneStore) -> None:
    scenes = await store.list_scenes()
    assert scenes == []


async def test_list_scenes_returns_active_and_snapshot(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="a")
    await store.activate_scene(project_path=str(tmp_path), name="b")
    await store.snapshot_scene(name="b")
    scenes = await store.list_scenes()
    names = {s.name for s in scenes}
    assert names == {"a", "b"}


async def test_list_excludes_archived_by_default(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), name="archived-one")
    await store.archive_scene(sc.scene_id)
    scenes = await store.list_scenes()
    assert all(s.name != "archived-one" for s in scenes)


async def test_list_includes_archived_when_flagged(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), name="arch")
    await store.archive_scene(sc.scene_id)
    scenes = await store.list_scenes(include_archived=True)
    assert any(s.name == "arch" for s in scenes)


# ---------------------------------------------------------------------------
# get_scene
# ---------------------------------------------------------------------------


async def test_get_scene_found(store: SceneStore, tmp_path) -> None:
    await store.activate_scene(project_path=str(tmp_path), name="find-me")
    sc = await store.get_scene("find-me")
    assert sc is not None
    assert sc.name == "find-me"


async def test_get_scene_not_found(store: SceneStore) -> None:
    sc = await store.get_scene("nope")
    assert sc is None


# ---------------------------------------------------------------------------
# Profile default windows
# ---------------------------------------------------------------------------


async def test_coding_profile_has_terminal_and_editor(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), profile=SceneProfile.CODING)
    apps = {w.app for w in sc.windows}
    assert "terminal" in apps
    assert "editor" in apps


async def test_research_profile_has_browser(store: SceneStore, tmp_path) -> None:
    sc = await store.activate_scene(project_path=str(tmp_path), profile=SceneProfile.RESEARCH)
    apps = {w.app for w in sc.windows}
    assert "browser" in apps


def test_scene_launcher_prefers_terminator_for_terminal(tmp_path) -> None:
    launcher = SceneLauncher()
    with (
        patch("hermes_navigator.scene.shutil.which",
              side_effect=lambda cmd: f"/usr/bin/{cmd}" if cmd == "terminator" else None),
        patch("hermes_navigator.scene.subprocess.Popen") as popen,
    ):
        popen.return_value = MagicMock()
        err = launcher._open_terminal(str(tmp_path))

    assert err is None
    popen.assert_called_once_with(
        ["terminator", "--working-directory", str(tmp_path)],
        cwd=str(tmp_path),
    )
