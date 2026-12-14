"""Phase 2 of jgwill/Miadi#1207: the usage limit after a restore."""
import json
import os
from datetime import datetime, timezone
from pathlib import Path

import pytest

from tide_runtime import scheduled_prompt as prompt
from tide_runtime import usage_limit
from tide_runtime.agent_restore import RestoreStep, limit_watches
from tide_runtime.schedule import ACTIONS, Schedule

# Episode 590's companion pane on gaia, 2026-12-06 21:10 EST, read without a key pressed.
DIALOG_590 = """\
  ⎿  You've hit your 5-hour limit · resets 4pm (America/Toronto)
     /upgrade or /usage-credits to finish what you’re working on.
∷ Usage limit reached · set to continue automatically at 4pm
❯ /rate-limit-options
────────────────────────────────────────────────────────────
  What do you want to do?
  ❯ 1. Stop and wait for limit to reset
    2. Wait here, then continue automatically shortly
    3. Switch to usage credits
    4. Upgrade your plan
  Enter to confirm · Esc to cancel
──────────────────────────────────────────── episode-590-mia-companion ─
"""
# The same words in a reply, higher up, with the prompt empty at the foot.
QUOTED = """\
● The seat sat at "1. Stop and wait for limit to reset" and "Enter to confirm · Esc to cancel".
  ❯ 1. Stop and wait for limit to reset
  Enter to confirm · Esc to cancel
● Done.
✻ Baked for 1m 9s
─────────────────────────────────────────────── t8 ─
❯ 
────────────────────────────────────────────────────
  ⏵⏵ bypass permissions on (shift+tab to cycle)
  ▸ one
  ▸ two
  ▸ three
  ▸ four
  ▸ five
  ▸ six
"""


def epoch(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()


def limit_entry(at, text="You've hit your 5-hour limit · resets 9pm (America/Toronto)"):
    return {"type": "assistant", "timestamp": at, "isApiErrorMessage": True, "error": "rate_limit",
            "message": {"role": "assistant", "content": [{"type": "text", "text": text}]}}


def reply(at, text="done"):
    return {"type": "assistant", "timestamp": at, "message": {"role": "assistant",
                                                             "content": [{"type": "text", "text": text}]}}


def user(at, text="continue"):
    return {"type": "user", "timestamp": at, "message": {"role": "user", "content": text}}


def write(path, *entries, mtime=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(entry) + "\n" for entry in entries))
    if mtime is not None:
        os.utime(path, (mtime, mtime))
    return path


@pytest.mark.parametrize(("text", "at", "reset"), [
    ("You've hit your 5-hour limit · resets 9pm (America/Toronto)", "2026-12-07T00:14:42Z", "2026-12-07T02:00:00Z"),
    ("You've hit your 5-hour limit · resets 4pm (America/Toronto)", "2026-12-06T20:43:30Z", "2026-12-06T21:00:00Z"),
    ("You've hit your 5-hour limit · resets 6:20am (America/Toronto)", "2026-11-15T09:15:14Z", "2026-11-15T11:20:00Z"),
    ("You've hit your 5-hour limit · resets 1am (America/Toronto)", "2026-11-15T04:53:26Z", "2026-11-15T06:00:00Z"),
    ("You've hit your weekly limit · resets Dec 9, 4pm (America/Toronto)", "2026-12-06T20:00:00Z", "2026-12-09T21:00:00Z"),
])
def test_resets_at_reads_claude_codes_words(text, at, reset):
    assert usage_limit.resets_at(text, epoch(at)) == epoch(reset)


def test_resets_at_without_a_time_holds_five_hours():
    assert usage_limit.resets_at("You've hit your limit", 1000.0) == 1000.0 + 5 * 3600


def test_account_limit_is_the_newest_limit_until_its_reset_or_a_later_reply(tmp_path):
    now = epoch("2026-12-07T01:00:00Z")
    write(tmp_path / "a" / "one.jsonl", user("2026-12-07T00:14:40Z"), limit_entry("2026-12-07T00:14:42Z"), mtime=now)
    write(tmp_path / "b" / "two.jsonl", reply("2026-12-07T00:10:00Z"), mtime=now)
    write(tmp_path / "c" / "old.jsonl", limit_entry("2026-12-01T00:00:00Z"), mtime=now - 3 * 86400)
    assert usage_limit.account_limit(now, tmp_path) == epoch("2026-12-07T02:00:00Z")
    assert usage_limit.account_limit(epoch("2026-12-07T02:00:01Z"), tmp_path) is None
    write(tmp_path / "b" / "two.jsonl", reply("2026-12-07T00:30:00Z"), mtime=now + 1)
    assert usage_limit.account_limit(now, tmp_path) is None  # usage credits, or a reset sooner than said


def test_after_reads_what_a_session_recorded_since_the_restore(tmp_path):
    since = epoch("2026-12-07T00:12:00Z")
    path = tmp_path / "s.jsonl"
    write(path, reply("2026-12-07T00:05:00Z"), user("2026-12-07T00:13:00Z"))
    assert usage_limit.after(path, since) == ("nothing", 0.0)
    write(path, reply("2026-12-07T00:05:00Z"), user("2026-12-07T00:13:00Z"), limit_entry("2026-12-07T00:14:42Z"))
    assert usage_limit.after(path, since) == ("limited", epoch("2026-12-07T02:00:00Z"))
    write(path, user("2026-12-07T00:13:00Z"), limit_entry("2026-12-07T00:14:42Z"), reply("2026-12-07T02:00:30Z"))
    assert usage_limit.after(path, since)[0] == "replied"
    overloaded = {**limit_entry("2026-12-07T00:14:42Z"), "error": "overloaded"}
    write(path, user("2026-12-07T00:13:00Z"), overloaded)
    assert usage_limit.after(path, since)[0] == "error"


def test_limit_dialog_is_read_at_the_foot_of_the_pane():
    assert usage_limit.limit_dialog("%0", DIALOG_590)
    assert not usage_limit.limit_dialog("%0", QUOTED)


# Claude Code 2.1.346, Episode 587's companion on gaia, 2026-12-14 (jgwill/Miadi#1285).
DIALOG_2_1_346 = """  ⎿  You've hit your weekly limit · resets Dec 14, 4am (America/Toronto)
  What do you want to do?
  ❯ 1. Stop and wait for limit to reset
    2. Wait here, then continue automatically shortly
    3. Switch to usage credits
    4. Upgrade your plan
  enter to confirm · esc to cancel
"""


def test_limit_dialog_reads_the_lowercase_confirm_line():
    assert usage_limit.limit_dialog("%0", DIALOG_2_1_346)


@pytest.fixture
def seat(monkeypatch):
    calls = []
    monkeypatch.setattr(prompt, "_recipient", lambda target: prompt.Recipient("s", "claude", "id", "%7"))
    monkeypatch.setattr(prompt, "_ready", lambda pane: "")
    monkeypatch.setattr(usage_limit, "close_dialog", lambda pane: calls.append(("close", pane)) or True)
    return calls


def test_a_prompt_after_the_limit_closes_the_dialog_only_once_the_limit_has_reset(seat, monkeypatch):
    payload = {"target": {"agent": "claude", "session_id": "id"}, "text": "wake", "after_limit": True}
    monkeypatch.setattr(usage_limit, "limit_dialog", lambda pane: True)
    monkeypatch.setattr(usage_limit, "account_limit", lambda now=None: epoch("2026-12-07T02:00:00Z"))
    pane, reason = prompt.prepare(payload)
    assert pane is None and reason.startswith("waiting for the usage limit to reset at ") and seat == []
    monkeypatch.setattr(usage_limit, "account_limit", lambda now=None: None)
    assert prompt.prepare(payload) == ("%7", "") and seat == [("close", "%7")]
    seat.clear()
    assert prompt.prepare({**payload, "after_limit": False})[0] == "%7" and seat == []


def watch(tmp_path, *entries):
    since = epoch("2026-12-07T00:12:00Z")
    path = write(tmp_path / "s.jsonl", *entries)
    return {"target": {"agent": "claude", "session_id": "id", "session": "s", "pane": "%7"},
            "text": "go on", "transcript": str(path), "since": since, "expires": since + 12 * 3600}


def test_the_watch_ends_untyped_when_the_seat_replied_or_met_another_error(tmp_path, seat):
    payload = watch(tmp_path, user("2026-12-07T00:13:00Z"), reply("2026-12-07T00:13:30Z"))
    with pytest.raises(prompt.Settled, match="replied"):
        prompt.prepare_continue(payload, now=epoch("2026-12-07T00:20:00Z"))
    payload = watch(tmp_path, user("2026-12-07T00:13:00Z"), {**limit_entry("2026-12-07T00:13:05Z"), "error": "x"})
    with pytest.raises(prompt.Settled, match="API error"):
        prompt.prepare_continue(payload, now=epoch("2026-12-07T00:20:00Z"))
    with pytest.raises(prompt.Settled, match="expired"):
        prompt.prepare_continue(payload, now=payload["expires"] + 1)


def test_the_watch_waits_out_the_limit_closes_the_dialog_then_tells_the_seat_once(tmp_path, seat, monkeypatch):
    payload = watch(tmp_path, user("2026-12-07T00:13:00Z"), limit_entry("2026-12-07T00:14:42Z"))
    reset = epoch("2026-12-07T02:00:00Z")
    dialog = [True]
    monkeypatch.setattr(usage_limit, "limit_dialog", lambda pane: dialog[0])
    monkeypatch.setattr(usage_limit, "account_limit", lambda now=None: reset if now < reset else None)
    pane, reason = prompt.prepare_continue(payload, now=reset - 60)
    assert pane is None and "reset at" in reason and seat == []
    pane, reason = prompt.prepare_continue(payload, now=reset + 10)
    assert pane is None and "dialog closed" in reason and seat == [("close", "%7")]
    dialog[0] = False
    pane, reason = prompt.prepare_continue(payload, now=reset + 20)
    assert pane is None and "own continue" in reason
    assert prompt.prepare_continue(payload, now=reset + prompt.CONTINUE_GRACE_SECONDS + 1) == ("%7", "")


def test_a_seat_that_never_answered_its_briefing_is_told_after_a_while(tmp_path, seat, monkeypatch):
    payload = watch(tmp_path, reply("2026-12-07T00:05:00Z"))
    monkeypatch.setattr(usage_limit, "limit_dialog", lambda pane: False)
    monkeypatch.setattr(usage_limit, "account_limit", lambda now=None: None)
    pane, reason = prompt.prepare_continue(payload, now=payload["since"] + 30)
    assert pane is None and "first answer" in reason
    assert prompt.prepare_continue(payload, now=payload["since"] + prompt.SILENT_SECONDS + 1) == ("%7", "")


def test_a_settled_watch_leaves_the_queue_untyped(tmp_path, monkeypatch):
    sent = []

    def settle(payload):
        raise prompt.Settled("the seat replied after the restore")

    from dataclasses import replace
    monkeypatch.setitem(ACTIONS, "continue_after_limit",
                        replace(ACTIONS["continue_after_limit"], prepare=settle, send=lambda *a: sent.append(a)))
    queue = Schedule(tmp_path)
    job = queue.add("continue_after_limit", {"target": {"session": "s"}}, 0)
    queue.tick()
    item = queue.show(job)
    assert (item["status"], item["reason"], sent) == ("settled", "the seat replied after the restore", [])
    assert queue.list() == []


def step(**fields):
    base = dict(action="relaunch", session="s", window=0, pane=0, session_id="abc", name="", state="",
                command="claude", kind="claude", briefing="You were cut off while working on my request.",
                done="relaunched", cwd="/tmp", pane_id="%3")
    return RestoreStep(**{**base, **fields})


def test_the_restore_watches_only_the_seats_it_briefed():
    watched = limit_watches([
        step(session="briefed"),
        step(session="held", held="You were cut off ...", briefing=""),
        step(session="listening", briefing="", listening=True),
        step(session="plan", briefing="/plan You were cut off while your plan was waiting"),
        step(session="typed", done="typed: memory floor"),
        step(session="codex", kind="codex"),
    ], since=100.0)
    assert [w["target"]["session"] for w in watched] == ["briefed"]
    assert watched[0]["text"] == ("The usage limit stopped you after the restart and has reset now. "
                                  "You were cut off while working on my request.")
    assert (watched[0]["since"], watched[0]["expires"]) == (100.0, 100.0 + 12 * 3600)
