"""A live seat the usage limit stopped goes on at the reset (jgwill/Miadi#850)."""
import json
import os
from datetime import datetime

import pytest

from tide_runtime import limit_watch, usage_limit
from tide_runtime.schedule import Schedule
from tide_runtime.scheduled_prompt import Recipient

RULE = "─" * 60
# Episode 587's companion on gaia, 2026-12-21, Claude Code 2.1.353.
WAITING = f"{RULE}\n❯\xa0\n{RULE}\n  ⚠ Usage limit reached · limit resets 2:30pm · clau.de/wrap-up\n    Continuing automatically at 2:30pm · esc to cancel\n  ⏵⏵ bypass permissions on\n"
STOPPED = f"{RULE}\n❯\xa0\n{RULE}\n  ⚠ Usage limit reached · limit resets 2:30pm · clau.de/wrap-up\n  ⏵⏵ bypass permissions on\n"
SMALL = f"● Done.\n{RULE}\n❯\xa0\n"


def epoch(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()


REPLY = {"type": "assistant", "timestamp": "2026-12-21T18:08:14Z", "message": {"content": [{"type": "text", "text": "I stop here."}]}}
NOTICE = {"type": "system", "subtype": "informational", "timestamp": "2026-12-21T18:09:22Z",
          "content": "Usage limit reached · set to continue automatically at 2:30pm"}
RESET = {"type": "system", "subtype": "informational", "timestamp": "2026-12-21T19:32:52Z",
         "content": "Usage limit reset · Continuing automatically"}
NOW = epoch("2026-12-21T18:30:00Z")
AT = epoch("2026-12-21T19:30:00Z")


@pytest.fixture(autouse=True)
def toronto(monkeypatch):
    import time
    monkeypatch.setenv("TZ", "America/Toronto")
    time.tzset()
    yield
    monkeypatch.undo()
    time.tzset()


@pytest.fixture
def world(tmp_path):
    path = tmp_path / "projects" / "a" / "sid.jsonl"
    path.parent.mkdir(parents=True)

    def write(*entries, mtime=NOW):
        path.write_text("".join(json.dumps(entry) + "\n" for entry in entries))
        os.utime(path, (mtime, mtime))

    queue = Schedule(tmp_path / "state")

    def look(text, settings=None, now=NOW, agent="claude"):
        return limit_watch.look(queue, now, settings=settings or {"on": True, "off": []},
                                seats=lambda: [Recipient("mia", agent, "sid", "%16")],
                                projects=tmp_path / "projects", pane_text=lambda pane: text)

    write(REPLY, NOTICE)
    return write, queue, look, path


def test_the_notice_of_a_turn_that_ended_on_its_grace_allowance_is_the_limit(world):
    write, _, _, path = world
    assert usage_limit.stopped(path) == (epoch(NOTICE["timestamp"]), AT)
    assert usage_limit.account_limit(NOW, path.parent.parent) == AT
    assert usage_limit.after(path, epoch("2026-12-21T18:00:00Z")) == ("limited", AT)
    write(REPLY, NOTICE, RESET, mtime=NOW + 1)
    assert usage_limit.stopped(path) is None
    assert usage_limit.account_limit(NOW, path.parent.parent) is None
    assert usage_limit.after(path, epoch("2026-12-21T18:00:00Z")) == ("replied", 0.0)


def test_a_waiting_seat_is_enrolled_once_and_withdrawn_when_a_person_stops_it(world):
    _, queue, look, path = world
    assert look(WAITING) == [("mia", "watched")]
    assert look(WAITING) == []
    job, = queue.list()
    assert (job["kind"], job["due"], job["payload"]["transcript"]) == ("continue_after_limit", AT, str(path))
    assert look(SMALL) == []  # the foot is out of sight: nothing says a person stopped it
    assert look(STOPPED) == [("mia", "withdrawn")]
    assert queue.list() == []


def test_a_seat_a_person_stopped_or_that_replied_or_is_past_its_reset_is_left(world):
    write, queue, look, _ = world
    assert look(STOPPED) == [] and look(SMALL) == []
    assert look(WAITING, agent="pi") == []
    assert look(WAITING, now=AT + 1) == []
    write(REPLY, NOTICE, RESET)
    assert look(WAITING) == []
    assert queue.list() == []


def test_the_switch_covers_the_account_or_one_session(world, tmp_path):
    _, queue, look, _ = world
    assert look(WAITING, {"on": False, "off": []}) == []
    assert look(WAITING, {"on": True, "off": ["mia"]}) == []
    look(WAITING)
    assert look(WAITING, {"on": True, "off": ["mia"]}) == [("mia", "withdrawn")]
    path = tmp_path / "limit-watch.json"
    assert limit_watch.load_settings(path) == {"on": True, "off": []}
    limit_watch.switch(False, "mia", path)
    assert limit_watch.load_settings(path) == {"on": True, "off": ["mia"]}
    limit_watch.switch(True, "mia", path)
    assert limit_watch.switch(False, None, path) == {"on": False, "off": []}


def test_a_restores_own_watch_on_the_seat_is_not_doubled_nor_withdrawn(world):
    _, queue, look, _ = world
    queue.add("continue_after_limit", {"target": {"session": "mia", "agent": "claude", "session_id": "sid"}}, AT)
    assert look(WAITING) == [] and look(STOPPED) == []
    assert len(queue.list()) == 1


# Codex on gaia, 2026-09-06, as its rollout records it.
CODEX_REPLY = {"type": "response_item", "timestamp": "2026-12-21T18:08:14Z", "payload": {"type": "message", "role": "assistant", "content": []}}
CODEX_LIMIT = {"type": "event_msg", "timestamp": "2026-12-21T18:09:22Z", "payload": {"type": "task_complete", "last_agent_message": None, "error": {
    "message": "You've hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro) or try again at Dec 21st, 2026 2:30 PM.",
    "codex_error_info": "usage_limit_exceeded"}}}


def test_a_codex_seat_is_told_to_go_on_when_its_own_limit_resets(world, monkeypatch):
    from tide_runtime import scheduled_prompt, subscriptions
    write, queue, _, path = world
    write(CODEX_REPLY, CODEX_LIMIT)
    seat = Recipient("orpheus", "codex", "sid", "%7")
    look = lambda now=NOW: limit_watch.look(queue, now, settings={"on": True, "off": []}, seats=lambda: [seat],
                                            rollout=lambda session_id: path, pane_text=lambda pane: "")
    assert look() == [("orpheus", "watched")] and look() == []
    payload = queue.list()[0]["payload"]
    monkeypatch.setattr(scheduled_prompt, "_recipient", lambda target: seat)
    monkeypatch.setattr(scheduled_prompt, "_ready", lambda pane: "")
    monkeypatch.setattr(usage_limit, "limit_dialog", lambda pane: False)
    # Claude Code's limit on the same account says nothing of Codex.
    monkeypatch.setattr(usage_limit, "account_limit", lambda now: now + 9999)
    stored = {"subscriptions": []}
    monkeypatch.setattr(subscriptions, "load", lambda path=None: stored)
    assert scheduled_prompt.prepare_continue(payload, NOW)[0] is None
    assert scheduled_prompt.prepare_continue(payload, AT + 5) == ("%7", "")
    stored["subscriptions"] = [{"program": "codex", "windows": [{"used_percent": 100, "resets_at": "2026-12-22T19:30:00+00:00"}]}]
    assert scheduled_prompt.prepare_continue(payload, AT + 5)[0] is None  # its week is all used too
    write(CODEX_REPLY, CODEX_LIMIT, {**CODEX_REPLY, "timestamp": "2026-12-21T19:31:00Z"})
    with pytest.raises(scheduled_prompt.Settled):
        scheduled_prompt.prepare_continue(payload, AT + 90)


def test_codex_words_give_the_reset_on_the_same_day_or_on_a_date():
    def reset(words):
        entry = {**CODEX_LIMIT, "payload": {**CODEX_LIMIT["payload"], "error": {"codex_error_info": "usage_limit_exceeded", "message": words}}}
        return usage_limit.resets_at(usage_limit._limit_text(entry), NOW)
    assert reset("You've hit your usage limit or try again at 2:30 PM.") == AT
    assert reset("You've hit your usage limit or try again at Dec 26th, 2026 5:34 PM.") == epoch("2026-12-26T22:34:00Z")


def test_the_guard_holds_a_pane_too_small_to_show_its_box():
    import subprocess
    from tide_runtime.scheduled_prompt import GUARD

    def guard(screen):
        return subprocess.run(["bash", str(GUARD), "-", "--quiet"], input=screen, text=True).returncode

    assert guard(f"● Done.\n\n{RULE}\n❯\xa0Mia, before you merge this\n") == 1
    assert guard(f"● Done.\n\n{RULE}\n") == 1
    assert guard(f"● Done.\n\n{RULE}\n❯\xa0\n{RULE}\n") == 0
    assert guard(WAITING) == 0
