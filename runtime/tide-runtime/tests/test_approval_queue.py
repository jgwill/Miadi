# Ref: jgwill/Miadi#265
"""Tests for ApprovalQueue — state transitions, execution, failure recording."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from tide_runtime.audit import AuditLogger
from tide_runtime.approval_queue import ApprovalQueue
from tide_runtime.models import ProposedAction


@pytest.fixture
def queue(tmp_path):
    return ApprovalQueue(
        tmp_path / "test.db",
        audit_logger=AuditLogger(audit_dir=tmp_path / "audit"),
    )


def _make_action(**kwargs) -> ProposedAction:
    defaults: dict = dict(
        description="test action",
        target_domain="miadi",
        command="echo hello",
    )
    defaults.update(kwargs)
    return ProposedAction(**defaults)


# ---------------------------------------------------------------------------
# propose
# ---------------------------------------------------------------------------


async def test_propose_returns_id(queue: ApprovalQueue) -> None:
    action = _make_action()
    action_id = await queue.propose(action)
    assert action_id == action.id


async def test_proposed_action_is_pending(queue: ApprovalQueue) -> None:
    action = _make_action()
    await queue.propose(action)
    pending = await queue.list_pending()
    assert len(pending) == 1
    assert pending[0].status == "pending"
    assert pending[0].command == "echo hello"


# ---------------------------------------------------------------------------
# approve / execute
# ---------------------------------------------------------------------------


async def test_approve_marks_executed(queue: ApprovalQueue) -> None:
    action = _make_action()
    await queue.propose(action)
    with patch.object(queue, "execute_approved"):
        await queue.approve(action.id)
    pending = await queue.list_pending()
    assert len(pending) == 0


async def test_approve_records_failure(queue: ApprovalQueue) -> None:
    """Execution failure should flip status to 'failed', not leave row as 'pending'."""
    action = _make_action(terminal_id="%99")
    await queue.propose(action)
    with patch.object(queue, "execute_approved", side_effect=RuntimeError("tmux gone")):
        with pytest.raises(RuntimeError):
            await queue.approve(action.id)

    # Check DB directly via list — failed action should not appear as pending
    pending = await queue.list_pending()
    assert len(pending) == 0


async def test_approve_nonexistent_raises(queue: ApprovalQueue) -> None:
    with pytest.raises(ValueError, match="No pending action"):
        await queue.approve("nonexistent-id")


# ---------------------------------------------------------------------------
# reject
# ---------------------------------------------------------------------------


async def test_reject_marks_rejected(queue: ApprovalQueue) -> None:
    action = _make_action()
    await queue.propose(action)
    await queue.reject(action.id, reason="Changed my mind")
    pending = await queue.list_pending()
    assert len(pending) == 0


async def test_reject_already_executed_is_noop(queue: ApprovalQueue) -> None:
    """Rejecting a non-pending action should not raise."""
    action = _make_action()
    await queue.propose(action)
    with patch.object(queue, "execute_approved"):
        await queue.approve(action.id)
    # Should not raise
    await queue.reject(action.id, reason="too late")


# ---------------------------------------------------------------------------
# execute_approved — tmux send-keys correctness
# ---------------------------------------------------------------------------


def test_execute_approved_uses_literal_flag(queue: ApprovalQueue) -> None:
    """execute_approved must use '-l' for literal text, then the actual Enter key."""
    action = _make_action(terminal_id="%1", command="git status")
    calls: list = []

    with patch("subprocess.run") as mock_run:
        mock_run.return_value = MagicMock()
        queue.execute_approved(action)
        calls = [c.args[0] for c in mock_run.call_args_list]

    # First call: ["tmux", "send-keys", "-l", "-t", pane, command]
    assert "-l" in calls[0], f"Expected -l flag in first call: {calls[0]}"
    assert action.command in calls[0]
    # Ctrl-M is not Enter when a TUI enables tmux extended keys.
    assert calls[1] == ["tmux", "send-keys", "-t", action.terminal_id, "Enter"]


def test_execute_approved_subprocess_no_shell(queue: ApprovalQueue) -> None:
    """Fallback subprocess path uses shlex.split, not shell=True."""
    import subprocess

    action = _make_action(terminal_id=None, command="echo hello")
    with patch("subprocess.run") as mock_run:
        mock_run.return_value = MagicMock(returncode=0)
        queue.execute_approved(action)
        _, kwargs = mock_run.call_args
        assert not kwargs.get("shell", False)
