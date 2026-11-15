# Ref: jgwill/Miadi#1025
"""The factory judges the drafts flagged for its judgment: asked once, run at the bar, held otherwise."""

from __future__ import annotations

import io
import json
import urllib.error

from click.testing import CliRunner
import pytest

from tide_runtime import draft_judge, pane_drafts
from tide_runtime.cli import main
from tide_runtime.draft_judge import (BAR, JevError, Seat, World, ask_jev, band, build_state, judge, last_judgments,
                                      load_timer, part_of_day, read_ledger, read_noul, resolve_provider, set_timer, tick)
from tide_runtime.pane_drafts import DraftStore, PaneView, observe, prompt_pattern, ready, run

PROMPT = prompt_pattern()
P = "(base) mia@gaia:/a/src/Miadi-18$ "
WORDS = "the primer says plum-orchard"
LINE = f"mctgo T8 t8-loom-cockpit '@miadi/tide miadi-chronicle://568 jgwill/Miadi#691 {WORDS}'"
STARTED = 1793000000.0
FACTORY = "node:agent:1:factory"
NOW = 1794740100.0


@pytest.fixture(autouse=True)
def _no_capability_map_of_this_host(monkeypatch) -> None:
    monkeypatch.setattr(pane_drafts, "_capability_root", lambda path: "")
    pane_drafts._capability_maps.clear()


def _view(in_view: bool = False, command: str = "bash") -> PaneView:
    return PaneView("mctgo-2611130417", 0, 0, "%1", command, "/a/src/Miadi-18", in_view)


class _Host:
    """One judged draft at its prompt, the world around it, and what was pressed or asked."""

    def __init__(self, tmp_path, line: str = LINE) -> None:
        self.store = DraftStore(tmp_path / "state")
        self.ledger = tmp_path / "decisions" / "draft-judge.jsonl"
        self.line, self.keys, self.asked = line, [], []
        observe(self.store, server_started=STARTED, panes={"%1": _view()}, read_screen=self.screen, now=1.0,
                prompt=PROMPT, session_id_of=lambda view: "")
        (draft,) = self.store.read()
        self.id = draft.id
        ready(self.store, self.id, judged=True, now=2.0, by="person-guillaume")
        self.answers: dict | Exception = {"now": 0.9, "same_work_running": 0.05}

    def screen(self, pane_id: str, lines: int) -> str:
        return f"{P}{self.line}\n"

    def world(self, in_view: bool = False, sessions: tuple[str, ...] = (), seats: tuple[Seat, ...] = (),
              started: float = STARTED, focused: set | None = None) -> World:
        return World(started, {"%1": _view(in_view)}, {"mctgo-2611130417", *sessions}, list(seats),
                     set() if focused is None else focused, NOW - 7 * 3600)

    def ask(self, request: dict) -> dict:
        self.asked.append(request)
        if isinstance(self.answers, Exception):
            raise self.answers
        return {"answers": {name: {"type": "noul", "noul": value} for name, value in self.answers.items()},
                "model": "jev-1.14.0", "service": "jev-ai.pro",
                "billing": {"paid_input_tokens_used": "1100", "run_id": "run-1"}}

    def act(self, store, ref, **kw):
        return run(store, ref, server_started=STARTED, panes={"%1": _view()}, read_screen=self.screen,
                   guard=lambda pane_id: 0, press=lambda pane_id: self.keys.append("Enter"),
                   sleep=lambda seconds: None, now=NOW, prompt=PROMPT, **kw)

    def judge(self, world: World | None = None, **kw) -> list[dict]:
        kw.setdefault("by", FACTORY)
        return judge(self.store, world=world or self.world(), ask=self.ask, act=self.act, read_screen=self.screen,
                     guard=lambda pane_id: 0, now=kw.pop("now", NOW), prompt=PROMPT, ledger=self.ledger, **kw)

    def events(self, name: str) -> list[dict]:
        lines = [json.loads(line) for line in self.store.events_path.read_text().splitlines()]
        return [e for e in lines if e["event_type"] == f"tide.draft.{name}"]


def test_at_the_bar_the_draft_is_run_as_the_agent_and_the_decision_is_an_event(tmp_path) -> None:
    host = _Host(tmp_path)
    (record,) = host.judge()
    assert record["decision"] == "run" and record["now"] == 0.9 and record["bar"] == BAR and record["sent"] is True
    assert host.keys == ["Enter"]
    (scheduled,) = host.events("scheduled")
    assert scheduled["actor"] == {"kind": "agent", "id": FACTORY}
    payload = scheduled["payload"]
    assert payload["decision"] == "run" and payload["score"] == 0.9 and payload["bar"] == BAR and payload["asked"] is True
    assert payload["flagged_by"] == "person-guillaume" and payload["scheduler"] == "judged"
    assert payload["decision_id"] == record["id"] and "dry_run" not in payload and "next_look_at" not in payload
    assert payload["reasons"] == {"same_work_running": 0.05} and payload["model"] == "jev-1.14.0"
    (ran,) = host.events("run")
    assert ran["actor"] == {"kind": "agent", "id": FACTORY} and ran["payload"]["sent"] is True
    (kept,) = read_ledger(host.ledger)
    assert kept["id"] == record["id"] and kept["event"] == scheduled["id"] and kept["paid_input_tokens"] == "1100"


def test_under_the_bar_it_waits_says_why_and_when_it_looks_again(tmp_path) -> None:
    host = _Host(tmp_path)
    host.answers = {"now": 0.55, "same_work_running": 0.1}
    (record,) = host.judge(next_look=NOW + 3600)
    assert record["decision"] == "wait" and "now 0.55 is under the bar 0.8" in record["why"]
    assert record["next_look_at"] == pane_drafts._now_iso(NOW + 3600) and "sent" not in record
    assert host.keys == [] and host.events("run") == []
    payload = host.events("scheduled")[0]["payload"]
    assert payload["decision"] == "wait" and payload["reason"] == record["why"] and payload["next_look_at"] == record["next_look_at"]
    assert host.store.read()[0].state == "ready"


def test_a_reason_to_wait_holds_whatever_now_says_and_so_does_one_left_unanswered(tmp_path) -> None:
    host = _Host(tmp_path)
    host.answers = {"now": 0.95, "same_work_running": 0.45}  # in the unsure band
    (record,) = host.judge()
    assert record["decision"] == "wait" and record["holding"] == ["same_work_running"] and host.keys == []
    assert "same_work_running 0.45 is a reason to wait" in record["why"] and "named most like it" not in record["why"]
    named = host.world(seats=(Seat("t8-cockpit-prepared", "T8", "waiting"), Seat("t8-loom-other", "T3", "working")))
    (record,) = host.judge(world=named, now=NOW + 30)
    assert record["why"].endswith("(the running session named most like it: t8-cockpit-prepared)")
    host.answers = {"now": 0.95}
    (record,) = host.judge(now=NOW + 60)
    assert record["decision"] == "wait" and "same_work_running was not answered" in record["why"] and host.keys == []


def test_a_dry_run_judges_and_sends_nothing(tmp_path) -> None:
    host = _Host(tmp_path)
    (record,) = host.judge(dry_run=True, by="")
    assert record["decision"] == "run" and record["dry_run"] is True and "sent" not in record
    assert host.keys == [] and host.events("run") == [] and len(host.asked) == 1
    (scheduled,) = host.events("scheduled")
    assert scheduled["payload"]["dry_run"] is True and scheduled["actor"]["kind"] == "agent"
    assert scheduled["actor"]["id"].startswith("tide-drafts-judge@")
    assert host.store.read()[0].state == "ready"


def test_a_draft_the_act_would_refuse_is_held_without_a_call_and_written_once(tmp_path) -> None:
    host = _Host(tmp_path)
    (record,) = host.judge(world=host.world(in_view=True))
    assert record["decision"] == "wait" and record["asked"] is False and "focused terminal" in record["why"]
    assert host.asked == [] and host.keys == []
    (again,) = host.judge(world=host.world(in_view=True), now=NOW + 60)
    assert again["unchanged"] is True and again["id"] == record["id"]
    assert len(host.events("scheduled")) == 1 and len(read_ledger(host.ledger)) == 1
    (named,) = host.judge(world=host.world(sessions=("t8-loom-cockpit",)), now=NOW + 120)
    assert named["why"] == "a session named t8-loom-cockpit already runs" and "unchanged" not in named
    (older,) = host.judge(world=host.world(started=STARTED + 5), now=NOW + 180)
    assert "earlier tmux server" in older["why"] and host.asked == []
    payload = host.events("scheduled")[-1]["payload"]
    assert payload["asked"] is False and "score" not in payload and "questions_version" not in payload


def test_when_jev_gives_no_answer_the_draft_waits(tmp_path) -> None:
    host = _Host(tmp_path)
    host.answers = JevError("402 from https://jev-ai.pro/api/v1/systemone (insufficient balance, or spending is paused)")
    (record,) = host.judge()
    assert record["decision"] == "wait" and record["why"].startswith("Jev gave no answer: 402") and host.keys == []


def test_what_jev_reads_holds_labels_names_and_facts_and_no_word_of_the_draft(tmp_path) -> None:
    host = _Host(tmp_path)
    seats = (Seat("t8-night-conductor", "T8", "waiting"), Seat("t8-terms-of-use", "t8", "working"),
             Seat("t3-mino-sharedspark", "T3", "working"))
    host.judge(world=host.world(seats=seats), dry_run=True)
    (request,) = host.asked
    sent = json.dumps(request)
    assert "plum-orchard" not in sent and "primer" not in sent and "/a/src" not in sent
    assert request["model"] == "jev-1.14.0" and set(request["questions"]) == {"now", "same_work_running"}
    state = request["state"]
    assert state["draft"]["team"] == "T8" and state["draft"]["session"] == "t8-loom-cockpit"
    assert state["draft"]["touches"] == ["miadi-chronicle://568", "jgwill/Miadi#691", "@miadi/tide", "jgwill/Miadi"]
    assert state["running"] == [{"session": "t8-terms-of-use", "agent": "working"},
                                {"session": "t8-night-conductor", "agent": "waiting"}]
    assert state["moment"]["team_load"].startswith("T8 has 2 sessions with an agent running. 1 of them work")
    assert state["moment"]["person"] == "The person is at no terminal: none has focus. The last key pressed at a terminal was 7 hours ago."
    assert read_ledger(host.ledger)[0]["state"] == state


def test_the_person_and_the_hour_are_stated_as_words() -> None:
    assert [part_of_day(h) for h in (3, 6, 9, 13, 19, 23)] == ["night", "early morning", "morning", "afternoon", "evening", "late evening"]
    draft = pane_drafts.Draft("abc", "mctgo T8 t8-x 'go'", "ready", STARTED, "%1", "mctgo-1", 0, 0)
    at_terminal = build_state(draft, World(STARTED, focused={"$1"}), NOW)
    assert at_terminal["moment"]["person"] == "The person is at a terminal now: a terminal has focus."
    unknown = build_state(draft, World(STARTED, focused=None), NOW, flagged=NOW - 45 * 3600)
    assert unknown["moment"]["person"].startswith("Unknown") and unknown["draft"]["flagged"] == "45 hours ago"
    assert unknown["running"] == [] and "touches" not in unknown["draft"]
    assert unknown["moment"]["team_load"] == "T8 has no session with an agent running."


def test_of_many_running_sessions_those_named_like_the_draft_are_named_first() -> None:
    draft = pane_drafts.Draft("abc", "mctgo T8 t8-loomino-cockpit-2611130417 'go'", "ready", STARTED, "%1", "mctgo-1", 0, 0)
    seats = [Seat(f"t8-aaa-{n:02d}-2611150620", "T8", "waiting") for n in range(20)]
    seats += [Seat("t8-zz-cockpit-prepared-2611142245", "T8", "waiting"), Seat("t8-zz-other-2611150620", "T8", "working")]
    state = build_state(draft, World(STARTED, seats=seats, focused=set()), NOW)
    named = [seat["session"] for seat in state["running"]]
    assert named[:2] == ["t8-zz-cockpit-prepared-2611142245", "t8-zz-other-2611150620"] and len(named) == draft_judge.MAX_RUNNING
    assert draft_judge.name_words("t8-loomino-cockpit-2611130417") == {"loomino", "cockpit"}
    assert "`running` names 12 of them" in state["moment"]["team_load"]


def test_only_a_draft_flagged_judged_is_judged_and_a_real_judgment_names_who_judges(tmp_path) -> None:
    host = _Host(tmp_path)
    with pytest.raises(LookupError, match="name who judges"):
        host.judge(by="")
    pane_drafts.unready(host.store, host.id, now=3.0)
    assert host.judge() == []
    with pytest.raises(LookupError, match="not flagged judged"):
        host.judge(only=host.id)
    assert host.asked == []


def test_the_band_and_a_noul_read_from_an_answer() -> None:
    assert band(0.8, {"same_work_running": 0.39})[0] == "run"
    assert band(0.79, {"same_work_running": 0.0})[0] == "wait"
    assert band(0.99, {"same_work_running": 0.4})[:2] == ("wait", ["same_work_running"])
    assert band(None, {})[2] == "Jev did not answer whether now is the moment"
    assert read_noul({"type": "noul", "noul": 0.7}) == 0.7
    assert read_noul({"type": "noul", "noul": 1.2}) is None and read_noul({"type": "choice", "choice": "a"}) is None
    assert read_noul({"type": "noul", "noul": True}) is None and read_noul(None) is None


def test_the_timer_is_off_until_turned_on_and_looks_once_per_interval(tmp_path) -> None:
    host = _Host(tmp_path)
    host.answers = {"now": 0.3, "same_work_running": 0.0}
    kw = dict(world=host.world(), ask=host.ask, act=host.act, read_screen=host.screen, guard=lambda pane_id: 0,
              prompt=PROMPT, ledger=host.ledger)
    assert load_timer(host.store).enabled is False
    assert tick(host.store, now=NOW, **kw) == [] and host.asked == []
    with pytest.raises(LookupError, match="name who judges"):
        set_timer(host.store, True, now=NOW)
    set_timer(host.store, True, every_minutes=30, by=FACTORY, now=NOW)
    (record,) = tick(host.store, now=NOW + 1, **kw)
    assert record["by"] == FACTORY and record["decision"] == "wait"
    assert record["next_look_at"] == pane_drafts._now_iso(NOW + 1 + 1800)
    assert tick(host.store, now=NOW + 1700, **kw) == [] and len(host.asked) == 1
    assert len(tick(host.store, now=NOW + 1802, **kw)) == 1 and len(host.asked) == 2
    assert set_timer(host.store, False).enabled is False
    assert tick(host.store, now=NOW + 9000, **kw) == [] and len(host.asked) == 2 and host.keys == []


def test_the_list_shows_the_last_judgment_without_what_jev_read(tmp_path) -> None:
    host = _Host(tmp_path)
    host.answers = {"now": 0.2, "same_work_running": 0.0}
    host.judge(dry_run=True)
    host.judge(now=NOW + 60, next_look=NOW + 3660)
    judgment = last_judgments(host.ledger)[host.id]
    assert judgment["decision"] == "wait" and judgment["now"] == 0.2 and judgment["bar"] == BAR
    assert judgment["next_look_at"] == pane_drafts._now_iso(NOW + 3660) and "state" not in judgment
    assert judgment["dry_run"] is False and judgment["by"] == FACTORY


async def test_the_daemon_looks_when_the_timer_says_and_a_failing_look_never_stops_it(tmp_path, monkeypatch) -> None:
    import asyncio

    from tide_runtime.config import NavigatorConfig
    from tide_runtime.daemon import NavigatorDaemon

    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    looks: list[int] = []

    def look(store, **kwargs):
        looks.append(1)
        if len(looks) == 1:
            raise RuntimeError("tmux unreadable")
        return [{"id": "dj-1", "draft": "draft:abc", "decision": "wait", "now": 0.3, "why": "now 0.30 is under the bar 0.8",
                 "state": {"never": "logged"}}]

    monkeypatch.setattr(draft_judge, "tick", look)
    daemon = NavigatorDaemon(NavigatorConfig(domains_config_path=tmp_path / "domains.yml"))
    task = asyncio.create_task(daemon._run_judge(interval=0))
    await asyncio.sleep(2.5)
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)

    assert len(looks) >= 2
    logged = [json.loads(line) for line in (tmp_path / "audit" / "daemon.ndjson").read_text().splitlines()]
    assert logged[0]["event"] == "drafts.judge_error" and logged[0]["error"] == "RuntimeError: tmux unreadable"
    assert logged[1]["event"] == "drafts.judged" and logged[1]["decisions"][0]["decision"] == "wait"
    assert "state" not in logged[1]["decisions"][0]


class _Response:
    def __init__(self, body: dict, headers: dict | None = None) -> None:
        self._body, self.headers = json.dumps(body).encode(), headers or {}

    def read(self) -> bytes:
        return self._body

    def __enter__(self) -> "_Response":
        return self

    def __exit__(self, *exc: object) -> None:
        return None


def _refusal(code: int, headers: dict | None = None) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("https://jev.test/v1/systemone", code, "refused", headers or {},  # type: ignore[arg-type]
                                  io.BytesIO(b'{"error":{"message":"said why"}}'))


PROVIDER = {"service": "jev.test", "key": "sk-never-printed", "url": "https://jev.test/v1/systemone"}
REQUEST = {"state": {}, "model": "jev-1.14.0", "questions": {"now": {"type": "noul", "instructions": "?"}}}


def test_one_call_carries_the_key_to_its_service_and_returns_the_answers_and_the_cost() -> None:
    calls = []

    def opener(call, timeout):
        calls.append(call)
        return _Response({"answers": {"now": {"type": "noul", "noul": 0.9}}, "model": "jev-1.14.0"},
                         {"x-jev-run-id": "run-9", "x-jev-paid-input-tokens-used": "1112"})

    result = ask_jev(REQUEST, provider=PROVIDER, opener=opener)
    assert result["answers"]["now"]["noul"] == 0.9 and result["billing"] == {"run_id": "run-9", "paid_input_tokens_used": "1112"}
    (call,) = calls
    assert call.full_url == PROVIDER["url"] and call.get_header("Authorization") == "Bearer sk-never-printed"
    assert json.loads(call.data) == REQUEST


def test_a_confirmed_failure_is_resent_and_an_uncertain_one_never_is() -> None:
    outcomes = [_refusal(503, {"retry-after": "2"}), _Response({"answers": {}, "model": "m"})]
    slept, calls = [], []

    def opener(call, timeout):
        calls.append(call)
        outcome = outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    assert ask_jev(REQUEST, provider=PROVIDER, opener=opener, sleep=slept.append)["answers"] == {}
    assert len(calls) == 2 and slept == [2.0]

    def lost(call, timeout):
        calls.append(call)
        raise urllib.error.URLError("timed out")

    with pytest.raises(JevError, match="outcome is uncertain"):
        ask_jev(REQUEST, provider=PROVIDER, opener=lost, sleep=slept.append)
    assert len(calls) == 3

    def refused(call, timeout):
        calls.append(call)
        raise _refusal(401)

    with pytest.raises(JevError) as caught:
        ask_jev(REQUEST, provider=PROVIDER, opener=refused, sleep=slept.append)
    assert len(calls) == 4 and "401" in str(caught.value) and "said why" in str(caught.value)
    assert "sk-never-printed" not in str(caught.value)


def test_the_key_is_read_from_the_environment_then_from_one_literal_line_of_the_env_file(tmp_path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("OTHER=1\nexport JEV_AI_API_KEY='from-file'\n")
    found = resolve_provider({"TYPESAFE_ENV_FILE": str(env_file)})
    assert found == {"service": "jev-ai.pro", "key": "from-file", "url": "https://jev-ai.pro/api/v1/systemone"}
    found = resolve_provider({"TYPESAFE_API_KEY": "from-env", "TYPESAFE_ENV_FILE": str(env_file)})
    assert found["service"] == "typesafe.ai" and found["key"] == "from-env"
    assert resolve_provider({"TYPESAFE_ENV_FILE": str(tmp_path / "none")}) is None


def test_without_a_key_nothing_is_sent(monkeypatch) -> None:
    monkeypatch.setattr(draft_judge, "resolve_provider", lambda env=None: None)
    calls = []
    with pytest.raises(JevError, match="no JEV_AI_API_KEY"):
        ask_jev(REQUEST, opener=lambda call, timeout: calls.append(call))
    assert calls == []


def test_the_commands_say_where_the_timer_stands_and_judge_nothing_when_no_draft_is_flagged(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    monkeypatch.setenv(draft_judge.LEDGER_ENV, str(tmp_path / "ledger.jsonl"))
    monkeypatch.delenv(draft_judge.FACTORY_ENV, raising=False)
    runner = CliRunner()
    assert runner.invoke(main, ["drafts", "judge-timer"]).output.startswith("off:")
    refused = runner.invoke(main, ["drafts", "judge-timer", "on"])
    assert refused.exit_code != 0 and "name who judges" in refused.output
    on = runner.invoke(main, ["drafts", "judge-timer", "on", "--every", "30m", "--by", FACTORY])
    assert on.exit_code == 0 and on.output.startswith(f"on: every 30 minutes, as {FACTORY}")
    assert runner.invoke(main, ["drafts", "judge-timer", "off"]).output.startswith("off:")
    nothing = runner.invoke(main, ["drafts", "judge", "--dry-run"])
    assert nothing.exit_code == 0 and nothing.output.strip() == "no draft is flagged judged"
    refused = runner.invoke(main, ["drafts", "judge"])
    assert refused.exit_code != 0 and "name who judges" in refused.output
