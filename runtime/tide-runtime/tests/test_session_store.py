# Ref: jgwill/Miadi#265
"""Tests for SessionStore — create/resume/archive semantics."""

from __future__ import annotations

import pytest

from hermes_navigator.session_store import SessionStore


@pytest.fixture
def store(tmp_path):
    return SessionStore(tmp_path / "test.db")


# ---------------------------------------------------------------------------
# create_session
# ---------------------------------------------------------------------------


async def test_create_session_returns_session(store: SessionStore) -> None:
    s = await store.create_session("my-session")
    assert s.name == "my-session"
    assert s.status == "active"
    assert s.session_id


async def test_create_duplicate_active_raises(store: SessionStore) -> None:
    await store.create_session("dup")
    with pytest.raises(ValueError, match="already exists"):
        await store.create_session("dup")


async def test_create_after_archive_succeeds(store: SessionStore) -> None:
    """Archived sessions do not block re-creation with the same name."""
    s1 = await store.create_session("reuse-me")
    await store.archive_session(s1.session_id)
    # Should not raise — archived session doesn't count as 'active'
    s2 = await store.create_session("reuse-me")
    assert s2.name == "reuse-me"
    assert s2.session_id != s1.session_id


# ---------------------------------------------------------------------------
# resume_session
# ---------------------------------------------------------------------------


async def test_resume_session_updates_last_active(store: SessionStore) -> None:
    await store.create_session("resumable")
    before = (await store.list_sessions())[0].last_active

    s = await store.resume_session("resumable", channel="telegram")
    assert s is not None
    assert s.last_active >= before
    assert "telegram" in s.channel_history


async def test_resume_nonexistent_returns_none(store: SessionStore) -> None:
    assert await store.resume_session("ghost") is None


async def test_resume_archived_returns_none(store: SessionStore) -> None:
    s = await store.create_session("archive-test")
    await store.archive_session(s.session_id)
    assert await store.resume_session("archive-test") is None


# ---------------------------------------------------------------------------
# list_sessions
# ---------------------------------------------------------------------------


async def test_list_active_only(store: SessionStore) -> None:
    s1 = await store.create_session("a")
    s2 = await store.create_session("b")
    await store.archive_session(s1.session_id)
    sessions = await store.list_sessions()
    names = [s.name for s in sessions]
    assert "b" in names
    assert "a" not in names


async def test_list_include_archived(store: SessionStore) -> None:
    s1 = await store.create_session("x")
    await store.archive_session(s1.session_id)
    await store.create_session("y")
    sessions = await store.list_sessions(include_archived=True)
    names = [s.name for s in sessions]
    assert "x" in names and "y" in names


# ---------------------------------------------------------------------------
# update_session
# ---------------------------------------------------------------------------


async def test_update_session_persists(store: SessionStore) -> None:
    s = await store.create_session("update-me")
    await store.update_session(
        s.session_id,
        context_refs=["snap-1", "snap-2"],
        continuation={"resume_prompt": "continue the analysis"},
    )
    resumed = await store.resume_session("update-me")
    assert resumed is not None
    assert resumed.context_refs == ["snap-1", "snap-2"]
    assert resumed.continuation["resume_prompt"] == "continue the analysis"
