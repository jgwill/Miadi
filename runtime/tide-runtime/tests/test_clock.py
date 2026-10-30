# Ref: jgwill/Miadi#824
"""The clock of delayed resolution announces a due delay once, and opens its circle or records it owed."""

from __future__ import annotations

import asyncio
import json
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest
from click.testing import CliRunner

from tide_runtime import clock
from tide_runtime.cli import main
from tide_runtime.clock import (
    DEFAULT_LEAD_MINUTES,
    EVENT_NAME,
    ClockConfig,
    load_clock_config,
    open_circle,
    parse_date,
    read_delays,
    tick,
)

NOW = datetime(2026, 10, 25, 12, 0, tzinfo=timezone.utc)
EPISODE = "2026-07-24-episode-297-mino-bimaadizi-daa-stc-bot-ceremony"


def _step(name: str, resolve_by: str, *, session: str | None = None, ended: bool = False,
          completed: bool = False, prompt: str | None = None) -> dict:
    delay: dict = {"chosenAt": "2026-10-20T00:00:00Z", "chosenBy": "test", "resolveBy": resolve_by,
                   "reason": f"reason of {name}", "wakeOn": [f"cue of {name}"]}
    if session:
        delay["session"] = {"sessionId": session, "resumeCommand": f"claude --resume {session}"}
    if prompt:
        delay["followUpPrompt"] = {"address": prompt, "composedAt": "2026-10-25T00:00:00Z"}
    if ended:
        delay.update(endedAt="2026-10-24T00:00:00Z", endedBy="test", outcome="released")
    return {"type": "entity", "name": name, "entityType": "action_step", "observations": [f"title of {name}"],
            "metadata": {"completionStatus": completed, "delayedResolution": delay}}


def _store(tmp_path: Path, *records: dict) -> Path:
    path = tmp_path / EPISODE / "stc" / "delays.jsonl"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r) + "\n" for r in records))
    return path


def _suspended(folder: Path, session: str, resume_by: str | None, *, status: str = "suspended") -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{session}.json"
    path.write_text(json.dumps({
        "session_id": session, "status": status, "tmux_session_name": f"tmux-{session}",
        "suspension": {"resume_by": resume_by, "wake_when": f"wake of {session}", "first_step": "first",
                       "resume": {"cwd": "/x", "command": f"cd /x && claude --resume {session}"},
                       "follow_up_prompt": {"address": f"miadi-tracing:ceremony/prompt/{session}@1",
                                            "short": f"miadi-prompt:ceremony/{session}@1"}},
    }))
    return path


def _config(tmp_path: Path, stores: list[Path] = (), inventory: list[Path] = (), **kwargs) -> ClockConfig:
    return ClockConfig(stores=list(stores), session_inventory=list(inventory), state_dir=tmp_path / "clock",
                       witness_seat="witness", witness_inbox=tmp_path / "inbox" / "witness.jsonl", **kwargs)


def _owed(url: str, token: str | None, body: dict) -> dict:
    return {"status": "owed", "reason": "no credential that carries create_circles"}


def test_a_delay_inside_the_lead_time_is_announced_once(tmp_path: Path) -> None:
    store = _store(tmp_path, _step("s1", "2026-10-25T12:30:00Z", prompt="miadi-prompt:ceremony/s1@1"))
    config = _config(tmp_path, [store])
    logged: list[tuple[str, dict]] = []

    first = tick(config, now=NOW, log=lambda name, **e: logged.append((name, e)), opener=_owed)
    second = tick(config, now=NOW + timedelta(minutes=1), log=lambda name, **e: logged.append((name, e)), opener=_owed)

    assert [e["delay"] for e in first] == [f"{store}#s1"]
    assert first[0]["due"] == "due" and first[0]["minutes_to_date"] == 30.0
    assert first[0]["follow_up_prompt"]["address"] == "miadi-prompt:ceremony/s1@1"
    assert first[0]["episode_path"] == EPISODE
    assert second == []
    assert [name for name, _ in logged] == [EVENT_NAME]
    inbox = [json.loads(line) for line in (tmp_path / "inbox" / "witness.jsonl").read_text().splitlines()]
    assert [r["event_id"] for r in inbox] == [first[0]["event_id"]]


def test_a_delay_outside_the_lead_time_waits_for_it(tmp_path: Path) -> None:
    config = _config(tmp_path, [_store(tmp_path, _step("s1", "2026-10-25T14:00:00Z"))], lead_minutes=60)

    assert tick(config, now=NOW, opener=_owed) == []
    assert len(tick(config, now=NOW + timedelta(hours=1, minutes=1), opener=_owed)) == 1


def test_an_ended_delay_and_a_completed_step_are_never_announced(tmp_path: Path) -> None:
    store = _store(tmp_path, _step("ended", "2026-10-22T14:00:00Z", ended=True),
                   _step("done", "2026-10-22T14:00:00Z", completed=True))

    assert tick(_config(tmp_path, [store]), now=NOW, opener=_owed) == []


def test_a_past_date_never_announced_is_announced_as_owed(tmp_path: Path) -> None:
    """2026-10-22: two suspended sessions passed their date and nothing happened."""
    config = _config(tmp_path, [_store(tmp_path, _step("s1", "2026-10-22T14:00:00Z"))])

    [event] = tick(config, now=NOW, opener=_owed)

    assert event["due"] == "owed" and event["minutes_to_date"] < 0


def test_a_delay_chosen_again_with_a_new_date_is_a_new_announcement(tmp_path: Path) -> None:
    config = _config(tmp_path, [_store(tmp_path, _step("s1", "2026-10-25T12:30:00Z"))])
    assert len(tick(config, now=NOW, opener=_owed)) == 1

    _store(tmp_path, _step("s1", "2026-10-27T12:30:00Z"))

    assert tick(config, now=NOW, opener=_owed) == []
    assert len(tick(config, now=datetime(2026, 10, 27, 12, 0, tzinfo=timezone.utc), opener=_owed)) == 1


def test_a_chart_step_and_its_suspended_session_are_one_delay(tmp_path: Path) -> None:
    store = _store(tmp_path, _step("s1", "2026-10-22T14:00:00Z", session="abc"))
    inventory = tmp_path / "inventory"
    record = _suspended(inventory, "abc", "2026-10-22")
    _suspended(inventory, "no-date", None)
    _suspended(inventory, "resumed", "2026-10-22", status="closed")

    [delay] = read_delays(_config(tmp_path, [store], [inventory]))

    assert delay.key == "session:abc"
    assert delay.resolve_by == datetime(2026, 10, 22, 14, 0, tzinfo=timezone.utc)  # the date with a time wins
    assert delay.follow_up_prompt == {"address": "miadi-prompt:ceremony/abc@1"}
    assert delay.sources == [f"{store}#s1", str(record)]
    assert delay.wake_on == ["cue of s1", "wake of abc"]
    assert delay.session["resume_command"] == "claude --resume abc"


def test_the_wheel_spelling_is_read_too(tmp_path: Path) -> None:
    store = tmp_path / "wheel.jsonl"
    store.write_text(json.dumps({"name": "w1", "metadata": {"delayed_resolution": {
        "resolve_by": "2026-10-25T12:30:00Z", "reason": "r",
        "follow_up_prompt": {"address": "miadi-prompt:ceremony/w1@2", "composed_by": "seat"}}}}) + "\n")

    [delay] = read_delays(_config(tmp_path, [store]))

    assert delay.follow_up_prompt == {"address": "miadi-prompt:ceremony/w1@2", "composed_by": "seat"}


def test_a_bare_date_is_local_midnight() -> None:
    when, precise = parse_date("2026-10-22")

    assert not precise
    assert when == datetime(2026, 10, 22).astimezone()


def test_an_owed_circle_keeps_the_request_that_opens_it(tmp_path: Path) -> None:
    config = _config(tmp_path, [_store(tmp_path, _step("s1", "2026-10-25T12:30:00Z", prompt="miadi-prompt:ceremony/s1@1"))])

    [event] = tick(config, now=NOW, opener=_owed)

    [owed] = [json.loads(line) for line in (tmp_path / "clock" / "circles-owed.jsonl").read_text().splitlines()]
    assert event["circle"]["status"] == "owed"
    assert owed["event_id"] == event["event_id"]
    assert owed["request"]["permission"] == "create_circles"
    body = owed["request"]["body"]
    assert body["episode_path"] == EPISODE and body["circle_type"] == "one_time"
    assert "miadi-prompt:ceremony/s1@1" in body["intention"]


def test_without_a_credential_the_circle_is_owed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("MIADI_CLOCK_TOKEN", raising=False)

    assert open_circle("http://127.0.0.1:9", None, {"name": "n", "intention": "i"})["status"] == "owed"


class _Circles(BaseHTTPRequestHandler):
    answer = (201, {"circle": {"id": "circle:1:abc", "name": "n"}})
    seen: list[dict] = []

    def do_POST(self) -> None:  # noqa: N802 (http.server's name)
        length = int(self.headers["content-length"])
        type(self).seen.append({"path": self.path, "auth": self.headers["authorization"],
                                "body": json.loads(self.rfile.read(length))})
        status, body = type(self).answer
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def log_message(self, *args: object) -> None:
        pass


@pytest.fixture
def circles():
    _Circles.seen = []
    server = HTTPServer(("127.0.0.1", 0), _Circles)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_port}"
    server.shutdown()


def test_a_credential_opens_the_circle(circles: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MIADI_CLOCK_TOKEN", "t0ken")
    _Circles.answer = (201, {"circle": {"id": "circle:1:abc", "name": "n"}})
    config = _config(tmp_path, [_store(tmp_path, _step("s1", "2026-10-25T12:30:00Z"))], circle_url=circles)

    [event] = tick(config, now=NOW)

    assert event["circle"] == {"status": "opened", "id": "circle:1:abc", "name": "n"}
    assert _Circles.seen[0]["path"] == "/api/circles" and _Circles.seen[0]["auth"] == "Bearer t0ken"
    assert not (tmp_path / "clock" / "circles-owed.jsonl").exists()


def test_a_refused_credential_leaves_the_circle_owed(circles: str) -> None:
    _Circles.answer = (403, {"error": "Your role (agent) does not carry create_circles"})

    result = open_circle(circles, "t0ken", {"name": "n", "intention": "i"})

    assert result == {"status": "owed", "reason": "Miadi answered 403",
                      "error": "Your role (agent) does not carry create_circles"}


def test_the_config_file_names_the_stores_and_the_lead_time(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    assert load_clock_config().stores == []
    assert load_clock_config().lead_minutes == DEFAULT_LEAD_MINUTES

    (tmp_path / "clock.yml").write_text(
        "lead_minutes: 90\nstores: [/a/b.jsonl]\nsession_inventory: [/inv]\n"
        "circle: {url: 'http://h:1/', token_env: OTHER}\nwitness: {seat: mino}\n")
    config = load_clock_config()

    assert config.lead_minutes == 90
    assert config.stores == [Path("/a/b.jsonl")] and config.session_inventory == [Path("/inv")]
    assert config.circle_url == "http://h:1" and config.token_env == "OTHER"
    assert config.witness_inbox == tmp_path / "clock" / "inbox" / "mino.jsonl"


def test_tide_clock_tick_and_list(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    monkeypatch.delenv("MIADI_CLOCK_TOKEN", raising=False)
    soon = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    store = _store(tmp_path, _step("s1", soon, prompt="miadi-prompt:ceremony/s1@1"))
    (tmp_path / "clock.yml").write_text(f"stores: ['{store}']\ncircle: {{url: 'http://127.0.0.1:9'}}\n")
    runner = CliRunner()

    first = runner.invoke(main, ["clock", "tick"])
    second = runner.invoke(main, ["clock", "tick"])
    listed = runner.invoke(main, ["clock", "list", "--json"])

    assert first.exit_code == 0, first.output
    assert json.loads(first.output)["circle"]["status"] == "owed"
    assert second.output == ""
    assert json.loads(listed.output)["announced"] is True
    daemon_log = (tmp_path / "audit" / "daemon.ndjson").read_text().splitlines()
    assert [json.loads(line)["event"] for line in daemon_log] == [EVENT_NAME]


def test_an_unconfigured_clock_touches_nothing(tmp_path: Path) -> None:
    assert tick(ClockConfig(state_dir=tmp_path / "clock"), now=NOW) == []
    assert not (tmp_path / "clock").exists()


async def test_a_failing_tick_never_stops_the_daemon(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from tide_runtime.config import NavigatorConfig
    from tide_runtime.daemon import NavigatorDaemon

    monkeypatch.setenv("MIADI_HOME", str(tmp_path))
    (tmp_path / "clock.yml").write_text("interval_seconds: 0\nstores: [/nowhere.jsonl]\n")
    ticks: list[int] = []

    def failing(*args: object, **kwargs: object) -> list:
        ticks.append(1)
        raise RuntimeError("store unreadable")

    monkeypatch.setattr(clock, "tick", failing)
    daemon = NavigatorDaemon(NavigatorConfig(domains_config_path=tmp_path / "domains.yml"))
    task = asyncio.create_task(daemon._run_clock())
    await asyncio.sleep(2.5)
    task.cancel()
    await asyncio.gather(task, return_exceptions=True)

    assert len(ticks) >= 2
    errors = [json.loads(line) for line in (tmp_path / "audit" / "daemon.ndjson").read_text().splitlines()]
    assert {e["event"] for e in errors} == {"clock.error"}
    assert errors[0]["error"] == "RuntimeError: store unreadable"


def test_one_session_holding_two_steps_gives_two_delays(tmp_path: Path) -> None:
    # A seat delayed two steps of its own: the second was read as the first and never announced.
    store = _store(tmp_path, _step("later", "2026-10-30T14:00:00Z", session="abc"),
                   _step("earlier", "2026-10-29T14:00:00Z", session="abc"))
    config = _config(tmp_path, [store])

    earlier, later = read_delays(config)

    assert (earlier.key, later.key) == ("session:abc", f"{store}#later")
    assert later.session["session_id"] == "abc"
    tick(config, now=datetime(2026, 10, 29, 13, 30, tzinfo=timezone.utc), opener=_owed)
    [event] = tick(config, now=datetime(2026, 10, 30, 13, 30, tzinfo=timezone.utc), opener=_owed)
    assert event["delay"] == f"{store}#later"

    # The earlier step ends, so the later one takes the session's key: it is not announced again.
    store.write_text(json.dumps(_step("later", "2026-10-30T14:00:00Z", session="abc")) + "\n")
    [delay] = read_delays(config)
    assert delay.key == "session:abc"
    assert tick(config, now=datetime(2026, 10, 30, 15, 0, tzinfo=timezone.utc), opener=_owed) == []


def test_a_suspension_older_than_its_ended_chart_delay_is_that_ended_delay(tmp_path: Path) -> None:
    ended = _step("s1", "2026-10-22T14:00:00Z", session="abc", ended=True)  # ended 2026-10-24
    store = _store(tmp_path, ended)
    inventory = tmp_path / "inventory"
    record = _suspended(inventory, "abc", "2026-10-22")
    data = json.loads(record.read_text())
    data["suspension"]["at"] = "2026-10-19T21:03:57+00:00"
    record.write_text(json.dumps(data))
    config = _config(tmp_path, [store], [inventory])

    assert read_delays(config) == []

    data["suspension"].update(at="2026-10-24T12:00:00+00:00", resume_by="2026-10-30")  # suspended again
    record.write_text(json.dumps(data))

    assert [d.key for d in read_delays(config)] == ["session:abc"]
