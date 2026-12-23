"""The account's agent subscriptions, as each program tells them (jgwill/Miadi#850)."""
import json
from datetime import datetime
from pathlib import Path

import pytest
from click.testing import CliRunner

from tide_runtime import subscriptions as subs
from tide_runtime.usage_cli import lines, usage

NOW = datetime.fromisoformat("2026-12-21T19:31:00+00:00").timestamp()
# Claude Code 2.1.353 on gaia, 2026-12-21.
USAGE = """You are currently using your subscription to power your Claude Code usage

Current session: 7% used · 10m of 5h · resets Dec 21, 7:20pm (America/Toronto)
Current week (all models): 8% used · day 2 of 7 · resets Dec 26, 8pm (America/Toronto)

What's contributing to your usage?
Last 24h · 20 requests · 1 session
  62%  Start fresh when you switch tasks · run /clear
"""
STATUS = {"loggedIn": True, "authMethod": "claude.ai", "email": "someone@example.org", "orgId": "org-1",
          "orgName": "Someone", "subscriptionType": "pro", "planTier": "pro", "loginExpiresAt": None}
CODEX = {
    1: {"id": 1, "result": {"account": {"type": "chatgpt", "email": "someone@example.org", "planType": "plus"},
                            "workspaceRouting": {"chatgptAccountId": "acc-1"}}},
    2: {"id": 2, "result": {"rateLimits": {
        "primary": {"usedPercent": 3, "windowDurationMins": 300, "resetsAt": 1797882010},
        "secondary": {"usedPercent": 17, "windowDurationMins": 10080, "resetsAt": 1798324492}, "planType": "plus"}}},
}


def claude(status=STATUS, words=USAGE):
    asked = []

    def run(argv):
        asked.append(argv)
        return status if "auth" in argv else {"result": words, "num_turns": 0}

    return subs.read_claude(Path("/x/claude"), NOW, run), asked


def test_claude_code_says_its_plan_and_both_windows():
    found, asked = claude()
    assert (found["state"], found["plan"]) == ("signed-in", "pro")
    assert found["windows"] == [
        {"name": "5h", "used_percent": 7.0, "resets_at": "2026-12-22T00:20:00+00:00"},
        {"name": "week", "used_percent": 8.0, "resets_at": "2026-12-27T01:00:00+00:00"}]
    quiet = asked[1]
    assert "--no-session-persistence" in quiet and '{"disableAllHooks":true}' in quiet and "--strict-mcp-config" in quiet


def test_a_window_not_started_yet_and_one_model_of_its_own():
    words = "Current session: 0% used\nCurrent week (all models): 9% used · resets Dec 26, 8pm (America/Toronto)\n" \
            "Current week (Opus): 12.5% used · resets Dec 26, 8pm (America/Toronto)"
    assert [(w["name"], w["used_percent"], bool(w["resets_at"])) for w in subs.claude_windows(words, NOW)] == [
        ("5h", 0.0, False), ("week", 9.0, True), ("week (Opus)", 12.5, True)]


def test_codex_says_its_plan_and_both_windows():
    found = subs.read_codex(Path("/x/codex"), NOW, lambda program: CODEX)
    assert (found["state"], found["plan"]) == ("signed-in", "plus")
    assert [(w["name"], w["used_percent"]) for w in found["windows"]] == [("5h", 3.0), ("week", 17.0)]


def test_partial_probe_is_a_failure_instead_of_a_fresh_empty_reading():
    with pytest.raises(ValueError):
        subs.read_codex(Path("/x/codex"), NOW, lambda program: {1: CODEX[1]})
    with pytest.raises(ValueError):
        subs.read_codex(Path("/x/codex"), NOW, lambda program: {1: CODEX[1], 2: {"result": {}}})
    with pytest.raises(ValueError):
        claude(words="no usage answer")


def test_a_signed_out_program_says_what_the_person_runs():
    assert claude({"loggedIn": False})[0] == {"state": "signed-out", "connect": "claude auth login"}
    assert subs.read_codex(Path("/x"), NOW, lambda p: {1: {"id": 1, "result": {"account": None}}}) == {
        "state": "signed-out", "connect": "codex login"}


def test_nothing_that_names_a_person_leaves_and_a_shared_subscription_shows():
    found, _ = claude()
    codex = subs.read_codex(Path("/x"), NOW, lambda p: CODEX)
    said = json.dumps([found, codex])
    assert "example.org" not in said and "org-1" not in said and "acc-1" not in said and "Someone" not in said
    assert found["shared_key"] == claude({**STATUS, "email": "other@example.org"})[0]["shared_key"]
    assert found["shared_key"] != claude({**STATUS, "orgId": "org-2"})[0]["shared_key"]


def test_a_program_that_does_not_answer_keeps_what_it_last_said():
    def fail(program, now):
        raise ValueError("no answer")

    first = subs.look(None, NOW, find=lambda name: Path("/x/claude"),
                      providers={"claude": ("anthropic", "Claude Code", lambda p, n: claude()[0])})
    again = subs.look(first, NOW + 900, find=lambda name: Path("/x/claude"),
                      providers={"claude": ("anthropic", "Claude Code", fail)})
    item = again["subscriptions"][0]
    assert item["error"] == "ValueError" and item["windows"] == first["subscriptions"][0]["windows"]
    assert item["observed_at"] == first["subscriptions"][0]["observed_at"]
    never = subs.look(None, NOW, find=lambda name: Path("/x"), providers={"claude": ("a", "Claude Code", fail)})
    assert never["subscriptions"][0]["state"] == "unread"
    assert subs.look(None, NOW, find=lambda name: None)["subscriptions"] == []


def test_the_next_look_is_a_quarter_hour_on_or_just_after_a_reset():
    data = {"looked_at": subs._iso(NOW), "subscriptions": [{"windows": [{"resets_at": subs._iso(NOW + 300)}]}]}
    assert subs.look_is_due(None, NOW)
    assert not subs.look_is_due(data, NOW + 300)
    assert subs.look_is_due(data, NOW + 361)
    assert subs.look_is_due(data, NOW + 900)
    data["looked_at"] = subs._iso(NOW + 361)
    assert not subs.look_is_due(data, NOW + 400)


def test_tide_usage_prints_the_stored_answer(monkeypatch):
    data = {"account": {"host": "gaia", "user": "mia"}, "looked_at": subs._iso(NOW), "subscriptions": [
        {"program": "claude", "title": "Claude Code", **claude()[0], "observed_at": subs._iso(NOW)},
        {"program": "codex", "title": "Codex", "state": "signed-out", "connect": "codex login"}]}
    monkeypatch.setattr(subs, "refresh", lambda force=False: data)
    result = CliRunner().invoke(usage, [])
    assert result.exit_code == 0
    assert result.output.splitlines()[0].startswith("mia@gaia") and "5h 7% used, resets" in result.output
    assert "run `codex login` in this account" in result.output
    assert json.loads(CliRunner().invoke(usage, ["--json"]).output) == data
    assert "no Claude Code or Codex" in "\n".join(lines({"account": None, "subscriptions": []}))
