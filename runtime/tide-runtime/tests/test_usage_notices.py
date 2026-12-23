"""Threshold and stale-reading notices, independent of model turns (#850)."""
from copy import deepcopy
from pathlib import Path

import pytest
from click.testing import CliRunner

from tide_runtime import subscriptions as subs, usage_notices as notices
from tide_runtime import session_message
from tide_runtime.schedule import Schedule
from tide_runtime.usage_cli import usage

NOW = 1798000000
TARGET = "miadi-tmux://mia@gaia:coordinator"


def reading(percent=75, now=NOW, reset=NOW + 3600, error=None):
    item = {"program": "claude", "title": "Claude Code", "state": "signed-in",
            "shared_key": "private-key", "observed_at": subs._iso(now),
            "windows": [{"name": "5h", "used_percent": percent, "resets_at": subs._iso(reset)}]}
    if error:
        item["error"] = error
    return {"account": {"user": "jgi", "host": "gaia"}, "looked_at": subs._iso(now),
            "subscriptions": [item]}


@pytest.fixture
def watch(tmp_path, monkeypatch):
    delivered = []
    monkeypatch.setattr(session_message, "host", lambda: "gaia")
    monkeypatch.setattr(notices, "store_path", lambda: tmp_path / "notices.json")
    monkeypatch.setattr(notices, "session_stamp", lambda user, session: "1:123")
    monkeypatch.setattr(notices.time, "time", lambda: NOW)
    monkeypatch.setattr(notices, "send", lambda watch, event: delivered.append(event["text"]))
    notices.subscribe(TARGET, [80, 95], NOW + 86400, now=NOW)
    return delivered


def test_marks_once_per_window_and_reopen(watch):
    notices.tick(reading(75), NOW)
    assert watch == []
    notices.tick(reading(81, NOW + 10), NOW + 10)
    notices.tick(reading(80, NOW + 20), NOW + 20)
    notices.tick(reading(98, NOW + 30), NOW + 30)
    notices.tick(reading(98, NOW + 30), NOW + 31)
    assert len(watch) == 2
    assert "80%" in watch[0] and "81%" in watch[0]
    assert "95%" in watch[1] and "98%" in watch[1]
    assert all("jgi" in text and "Claude Code" in text and "5h" in text
               and "private-key" not in text and "\n" not in text for text in watch)
    notices.tick(reading(0, NOW + 3601, None), NOW + 3601)
    notices.tick(reading(0, NOW + 3602, None), NOW + 3602)
    notices.tick(reading(85, NOW + 3610, NOW + 21600), NOW + 3610)
    assert len(watch) == 4
    assert "reopened" in watch[2] and "0%" in watch[2]
    assert "80%" in watch[3]


def test_leap_over_both_marks_and_restart(watch):
    notices.tick(reading(99), NOW)
    notices.tick(reading(99), NOW + 1)
    assert len(watch) == 2
    assert "80%" in watch[0] and "95%" in watch[1]


def test_failed_look_never_sends_old_mark_and_warns_once(watch):
    broken = reading(98, error="TimeoutExpired")
    notices.tick(broken, NOW + 1799)
    assert not watch
    notices.tick(broken, NOW + 1801)
    notices.tick(broken, NOW + 1900)
    assert len(watch) == 1
    assert "30 min" in watch[0] and "old" in watch[0] and "last" in watch[0]
    notices.tick(reading(98, NOW + 2000), NOW + 2000)
    assert len(watch) == 3
    assert "80%" in watch[1] and "95%" in watch[2]


def test_unread_provider_warns_after_thirty_minutes(watch):
    unread = reading()
    unread["subscriptions"][0].update(state="unread", observed_at=None, windows=[],
                                      error="TimeoutExpired", error_since=subs._iso(NOW))
    notices.tick(unread, NOW + 1799)
    notices.tick(unread, NOW + 1801)
    notices.tick(unread, NOW + 2000)
    assert len(watch) == 1 and "no successful reading for 30 min" in watch[0]


def test_expired_window_and_temporary_signout_do_not_repeat_marks(watch):
    notices.tick(reading(81), NOW)
    signed_out = reading(0, NOW + 10)
    signed_out["subscriptions"][0].update(state="signed-out", windows=[])
    notices.tick(signed_out, NOW + 10)
    notices.tick(reading(81, NOW + 20), NOW + 20)
    assert len(watch) == 1
    expired = reading(98, NOW + 3601)
    notices.tick(expired, NOW + 3601)
    notices.tick(reading(81, NOW + 3603, NOW + 5000), NOW + 3603)
    assert len(watch) == 3
    assert "reopened" in watch[1] and "80%" in watch[2]


def test_cached_reading_from_before_reset_is_not_a_current_mark(watch):
    notices.tick(reading(75), NOW)
    notices.tick(reading(98, NOW + 3590), NOW + 3601)
    assert not watch
    notices.tick(reading(0, NOW + 3610, None), NOW + 3610)
    assert len(watch) == 1 and "reopened" in watch[0]


def test_missing_session_or_expired_removes_subscription(watch, monkeypatch):
    monkeypatch.setattr(notices, "session_stamp", lambda user, session: None)
    notices.tick(reading(98), NOW)
    assert not notices.list_watches()
    assert not watch
    monkeypatch.setattr(notices, "session_stamp", lambda user, session: "1:123")
    notices.subscribe(TARGET, [80], NOW + 1, now=NOW)
    notices.tick(reading(98, NOW + 2), NOW + 2)
    assert not notices.list_watches()


def test_delivery_failure_retries_same_event(watch, monkeypatch):
    attempted = []
    def fail(watch, event):
        attempted.append(deepcopy(event))
        raise OSError("unavailable")

    monkeypatch.setattr(notices, "send", fail)
    notices.tick(reading(81), NOW)
    monkeypatch.setattr(notices, "send", lambda watch, event: attempted.append(deepcopy(event)))
    notices.tick(reading(82, NOW + 60), NOW + 60)
    assert len(attempted) == 2
    assert attempted[0] == attempted[1]


def test_look_more_often_near_limit():
    assert not subs.look_is_due(reading(70), NOW + 300)
    assert subs.look_is_due(reading(71), NOW + 300)
    assert not subs.look_is_due(reading(71), NOW + 299)


def test_loaded_probe_has_more_time(monkeypatch):
    monkeypatch.setattr(subs.os, "cpu_count", lambda: 6)
    monkeypatch.setattr(subs.os, "getloadavg", lambda: (50, 50, 50))
    assert subs.look_timeout() == 120
    monkeypatch.setattr(subs.os, "getloadavg", lambda: (1, 1, 1))
    assert subs.look_timeout() == 40


def test_durable_queue_id_is_idempotent(tmp_path):
    queue = Schedule(tmp_path)
    payload = {"target": {"session": "coordinator"}, "from": {"kind": "tide"}, "text": "mark"}
    job = "0" * 32
    assert queue.add(session_message.KIND, payload, NOW, job_id=job) == job
    assert queue.add(session_message.KIND, payload, NOW + 1, job_id=job) == job
    assert len(queue.list(all_jobs=True)) == 1
    with pytest.raises(ValueError):
        queue.add(session_message.KIND, dict(payload, text="different"), NOW, job_id=job)


def test_cross_account_notice_passes_the_same_job_id(monkeypatch):
    calls = []
    monkeypatch.setattr(session_message, "account", lambda: "jgi")
    monkeypatch.setattr(session_message, "run_in", lambda account, args, text:
                        calls.append((account, args, text)) or "receipt")
    notices.send({"user": "mia", "session": "coordinator"}, {"id": "0" * 32, "text": "mark"})
    account, args, text = calls[0]
    assert account == "mia" and text == "mark"
    assert args[args.index("--job-id") + 1] == "0" * 32
    assert args[args.index("--session") + 1] == "coordinator"


def test_account_reads_report_permission_denied(monkeypatch):
    class Home:
        pw_dir = "/home/other"

    monkeypatch.setattr(subs.pwd, "getpwnam", lambda name: Home())
    def denied(self):
        raise PermissionError("private")
    monkeypatch.setattr(Path, "read_text", denied)
    data = subs.read_account("other")
    assert data["account"]["user"] == "other"
    assert data["error"] == "permission denied"


def test_cli_manage_watch(watch):
    runner = CliRunner()
    assert TARGET in runner.invoke(usage, ["notify", "list"]).output
    assert runner.invoke(usage, ["notify", "remove", "--to", TARGET]).exit_code == 0
    assert not notices.list_watches()
