# Ref: jgwill/Miadi#470
"""tide reports the launch-alias resume command to herdr, and the Claude hooks report state.

No live herdr: an injected runner stands in for the CLI, a fake /proc and a fake Claude
sessions folder stand in for the agent, and the hook script runs against a stub herdr.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import time

from tide_runtime.herdr import HerdrResult
from tide_runtime.herdr_continuity import (
    HOOK_MARK, HOOKS, herdr_agents, herdr_resume, hook_script, integrate_claude, last_state,
    merge_settings, report_session, saved_resumes, state_dir, state_key,
)
from tide_runtime.launchers import Launcher

SID = "d250f85c-4a91-4afe-9c37-cd0e2b20991c"
ALIAS = Launcher(name="claudeyolo", prefix=("claude", "--plugin-dir", "/kit/plugins"), suffix=())


class Runner:
    def __init__(self, answers: dict[str, HerdrResult] | None = None) -> None:
        self.calls: list[list[str]] = []
        self.answers = answers or {}

    def __call__(self, command: list[str]) -> HerdrResult:
        self.calls.append(list(command))
        for key, answer in self.answers.items():
            if key in " ".join(command):
                return answer
        return HerdrResult(0, '{"id":"cli","result":{"type":"ok"}}', "")


def fake_agent(tmp: Path, pid: int = 4242, argv: tuple[str, ...] = ("claude", "--plugin-dir", "/kit/plugins"),
               alias: str = "claudeyolo") -> tuple[Path, Path]:
    proc, sessions = tmp / "proc", tmp / "sessions"
    (proc / str(pid)).mkdir(parents=True)
    (proc / str(pid) / "stat").write_text(f"{pid} (claude) S 1 1")
    (proc / str(pid) / "cmdline").write_bytes(b"\0".join(a.encode() for a in argv) + b"\0")
    (proc / str(pid) / "environ").write_bytes(f"MIADI_LAUNCH_ALIAS={alias}\0HOME=/h\0".encode())
    sessions.mkdir()
    (sessions / f"{pid}.json").write_text(json.dumps({"sessionId": SID, "name": "herdr-parity"}))
    return proc, sessions


def env_for(tmp: Path) -> dict[str, str]:
    return {"XDG_RUNTIME_DIR": str(tmp / "run"), "HERDR_SOCKET_PATH": "/h/.config/herdr/herdr.sock",
            "HERDR_BIN_PATH": "/opt/herdr/herdr", "XDG_CONFIG_HOME": str(tmp / "config")}


# --- the resume command herdr accepts -------------------------------------------------------


def test_an_alias_is_a_valid_first_word() -> None:
    assert herdr_resume(["claudeyolo", "--resume", SID, "two words"]) == (["claudeyolo", "--resume", SID, "two words"], "")


def test_a_path_becomes_its_name_when_the_name_is_on_path() -> None:
    assert herdr_resume(["/usr/bin/claude", "--resume", SID], which=lambda name: "/usr/bin/" + name)[0][0] == "claude"
    resume, why = herdr_resume(["/opt/x/claude", "--resume", SID], which=lambda name: None)
    assert resume == [] and "path" in why


def test_words_herdr_refuses_send_no_resume_command() -> None:
    assert herdr_resume(["claude", "--name", "it's"])[1] == "a word holds an apostrophe"
    assert herdr_resume(["claude", "a\nb"])[1] == "a word holds a control character"
    assert "64" in herdr_resume(["claude"] + ["-x"] * 64)[1]
    assert "8 KiB" in herdr_resume(["claude", "y" * 8200])[1]
    assert herdr_resume([])[0] == []


# --- the SessionStart report ----------------------------------------------------------------


def test_report_sends_the_launch_alias_with_the_last_state(tmp_path: Path) -> None:
    proc, sessions = fake_agent(tmp_path)
    env = env_for(tmp_path)
    folder = state_dir(env)
    folder.mkdir(parents=True)
    (folder / f"{state_key('w1:p3', env['HERDR_SOCKET_PATH'])}.state").write_text("working\n")
    runner = Runner()
    report = report_session({"session_id": SID, "transcript_path": "/t.jsonl", "source": "startup"}, "w1:p3",
                            pid=4242, env=env, runner=runner, launchers=lambda: [ALIAS],
                            sessions_dir=sessions, proc=proc)
    assert report.ok and report.how == "launch alias" and report.state == "working"
    command = runner.calls[0]
    assert command[:4] == ["/opt/herdr/herdr", "pane", "report-agent", "w1:p3"]
    assert command[command.index("--source") + 1] == "miadi-tide"
    assert command[command.index("--state") + 1] == "working"
    assert command[command.index("--agent-session-id") + 1] == SID
    assert command[command.index("--agent-session-path") + 1] == "/t.jsonl"
    assert command[command.index("--") + 1:] == ["claudeyolo", "--resume", SID]


def test_report_finds_the_agent_by_session_id_without_a_pid(tmp_path: Path) -> None:
    proc, sessions = fake_agent(tmp_path)
    runner = Runner()
    report = report_session({"session_id": SID}, "w1:p1", pid=0, env=env_for(tmp_path), runner=runner,
                            launchers=lambda: [ALIAS], sessions_dir=sessions, proc=proc)
    assert report.resume == ["claudeyolo", "--resume", SID]
    assert report.state == "idle"  # no state file yet


def test_a_refused_command_still_reports_the_session(tmp_path: Path) -> None:
    proc, sessions = fake_agent(tmp_path, argv=("claude", "--plugin-dir", "/kit/plugins", "--name", "it's"))
    runner = Runner()
    report = report_session({"session_id": SID}, "w1:p1", pid=4242, env=env_for(tmp_path), runner=runner,
                            launchers=lambda: [ALIAS], sessions_dir=sessions, proc=proc)
    assert report.ok and report.resume == [] and "apostrophe" in report.refused
    assert "--" not in runner.calls[0] and SID in runner.calls[0]


def test_a_herdr_error_is_reported(tmp_path: Path) -> None:
    proc, sessions = fake_agent(tmp_path)
    refused = HerdrResult(0, '{"error":{"code":"resume_not_accepted","message":"hold the pane"}}', "")
    report = report_session({"session_id": SID}, "w1:p1", pid=4242, env=env_for(tmp_path),
                            runner=Runner({"report-agent": refused}), launchers=lambda: [ALIAS],
                            sessions_dir=sessions, proc=proc)
    assert not report.ok and "resume_not_accepted" in report.error


# --- inventory ------------------------------------------------------------------------------


def saved_session(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"version": 3, "workspaces": [{
        "id": "w1", "public_pane_numbers": {"1": 1, "2": 5},
        "tabs": [{"panes": {
            "1": {"cwd": "/a", "agent_resume": {"source": "miadi-tide", "agent": "claude",
                                                "argv": ["claudeyolo", "--resume", SID]}},
            "2": {"cwd": "/b"}}}]}]}))


def test_saved_resumes_use_the_public_pane_numbers(tmp_path: Path) -> None:
    saved_session(tmp_path / "session.json")
    found = saved_resumes(tmp_path / "session.json")
    assert list(found) == ["w1:p1"] and found["w1:p1"]["source"] == "miadi-tide"
    assert saved_resumes(tmp_path / "missing.json") == {}


def test_herdr_agents_joins_the_live_pane_its_agent_and_its_saved_command(tmp_path: Path) -> None:
    proc, sessions = fake_agent(tmp_path)
    env = env_for(tmp_path)
    saved_session(Path(env["XDG_CONFIG_HOME"]) / "herdr" / "session.json")
    panes = {"result": {"panes": [
        {"pane_id": "w1:p1", "workspace_id": "w1", "tab_id": "w1:t1", "cwd": "/a", "agent": "claude",
         "agent_status": "working"},
        {"pane_id": "w1:p5", "workspace_id": "w1", "tab_id": "w1:t1", "cwd": "/b", "agent_status": "unknown"}]}}
    info = {"result": {"process_info": {"foreground_processes": [{"pid": 4242}]}}}
    runner = Runner({"pane list": HerdrResult(0, json.dumps(panes), ""),
                     "--pane w1:p1": HerdrResult(0, json.dumps(info), ""),
                     "--pane w1:p5": HerdrResult(0, '{"result":{"process_info":{}}}', "")})
    available, rows = herdr_agents(env=env, runner=runner, sessions_dir=sessions, proc=proc)
    assert available
    assert rows[0]["agent"]["session_id"] == SID and rows[0]["status"] == "working"
    assert rows[0]["resume"] == ["claudeyolo", "--resume", SID]
    assert rows[1]["agent"] is None and rows[1]["resume"] is None


def test_no_herdr_server_is_unavailable(tmp_path: Path) -> None:
    assert herdr_agents(env=env_for(tmp_path), runner=Runner({"pane list": HerdrResult(1, "", "no server")})) == (False, [])


# --- install --------------------------------------------------------------------------------


def test_merge_adds_each_hook_once_and_keeps_the_others() -> None:
    theirs = {"type": "command", "command": "bash /x/capture.sh"}
    settings = {"model": "opus", "hooks": {"Stop": [{"hooks": [theirs]}]}}
    script = Path("/h/.claude/hooks/miadi-herdr-agent.sh")
    once = merge_settings(settings, script)
    twice = merge_settings(once, script)
    assert once == twice and once["model"] == "opus"
    assert {"hooks": [theirs]} in once["hooks"]["Stop"]
    ours = [hook["command"] for entries in once["hooks"].values() for entry in entries
            for hook in entry["hooks"] if HOOK_MARK in hook["command"]]
    assert len(ours) == len(HOOKS)
    removed = merge_settings(once, script, remove=True)
    assert removed == settings


def test_merge_takes_ours_out_of_a_shared_entry() -> None:
    shared = {"hooks": [{"type": "command", "command": "sh /h/miadi-herdr-agent.sh stop"},
                        {"type": "command", "command": "bash /x/other.sh"}]}
    result = merge_settings({"hooks": {"Stop": [shared]}}, Path("/h/miadi-herdr-agent.sh"), remove=True)
    assert result["hooks"]["Stop"] == [{"hooks": [{"type": "command", "command": "bash /x/other.sh"}]}]


def test_integrate_writes_the_hook_and_uninstalls_herdrs_claude_hook(tmp_path: Path) -> None:
    env = {"CLAUDE_CONFIG_DIR": str(tmp_path / "claude"), "HERDR_BIN_PATH": "herdr"}
    (tmp_path / "claude").mkdir()
    (tmp_path / "claude" / "settings.json").write_text('{"theme": "dark"}')
    status = HerdrResult(0, "pi: not installed (x)\nclaude: installed v11 (y)\n", "")
    runner = Runner({"integration status": status})
    done = integrate_claude("/usr/bin/tide", env=env, runner=runner)
    settings = json.loads((tmp_path / "claude" / "settings.json").read_text())
    assert settings["theme"] == "dark" and "SessionStart" in settings["hooks"]
    assert (tmp_path / "claude" / "settings.json.before-miadi-herdr").read_text() == '{"theme": "dark"}'
    script = (tmp_path / "claude" / "hooks" / "miadi-herdr-agent.sh").read_text()
    assert "tide=/usr/bin/tide" in script and os.access(tmp_path / "claude" / "hooks" / "miadi-herdr-agent.sh", os.X_OK)
    assert ["herdr", "integration", "uninstall", "claude"] in runner.calls
    again = integrate_claude("/usr/bin/tide", env=env, runner=Runner())
    assert again.actions == []
    integrate_claude("/usr/bin/tide", remove=True, env=env, runner=Runner())
    assert json.loads((tmp_path / "claude" / "settings.json").read_text()) == {"theme": "dark"}
    assert not (tmp_path / "claude" / "hooks" / "miadi-herdr-agent.sh").exists()


def test_integrate_dry_run_and_keep_change_nothing(tmp_path: Path) -> None:
    env = {"CLAUDE_CONFIG_DIR": str(tmp_path / "claude")}
    runner = Runner({"integration status": HerdrResult(0, "claude: installed v11 (y)\n", "")})
    done = integrate_claude("/usr/bin/tide", dry_run=True, env=env, runner=runner)
    assert done.actions and not (tmp_path / "claude").exists()
    assert not any("uninstall" in call for call in runner.calls)
    integrate_claude("/usr/bin/tide", keep_herdr_claude=True, env=env, runner=runner)
    assert not any("uninstall" in call for call in runner.calls)


# --- the hook script ------------------------------------------------------------------------


def hook_env(tmp: Path) -> tuple[Path, dict[str, str], Path]:
    log = tmp / "herdr.log"
    stub = tmp / "herdr"
    stub.write_text(f'#!/bin/sh\nprintf "%s\\n" "$*" >> {log}\n')
    stub.chmod(0o755)
    tide = tmp / "tide"
    tide.write_text(f'#!/bin/sh\nprintf "%s\\n" "$*" >> {tmp / "tide.log"}\n')
    tide.chmod(0o755)
    script = tmp / "miadi-herdr-agent.sh"
    script.write_text(hook_script(str(tide)))
    env = {"PATH": os.environ["PATH"], "HOME": str(tmp), "HERDR_ENV": "1", "HERDR_PANE_ID": "w1:p2",
           "HERDR_BIN_PATH": str(stub), "HERDR_SOCKET_PATH": "/s/herdr.sock", "XDG_RUNTIME_DIR": str(tmp / "run")}
    return script, env, log


def run_hook(script: Path, env: dict, event: str, payload: dict | None = None) -> None:
    subprocess.run(["sh", str(script), event], input=json.dumps(payload or {}), env=env, text=True,
                   check=True, timeout=10)


def lines(log: Path) -> list[str]:
    return log.read_text().splitlines() if log.exists() else []


def test_the_hook_does_nothing_outside_herdr(tmp_path: Path) -> None:
    script, env, log = hook_env(tmp_path)
    for name in ("HERDR_ENV", "HERDR_PANE_ID"):
        quiet = {key: value for key, value in env.items() if key != name}
        run_hook(script, quiet, "prompt")
    assert lines(log) == []


def test_the_hook_reports_each_turn_and_hands_the_state_to_tide(tmp_path: Path) -> None:
    script, env, log = hook_env(tmp_path)
    run_hook(script, env, "prompt")
    assert "--state working" in lines(log)[-1] and "--source miadi-tide --agent claude" in lines(log)[-1]
    assert last_state("w1:p2", "/s/herdr.sock", env) == "working"
    run_hook(script, env, "tool")
    assert len(lines(log)) == 1  # not blocked: nothing to report
    run_hook(script, env, "blocked")
    assert "--state blocked" in lines(log)[-1] and "needs a decision" in lines(log)[-1]
    run_hook(script, env, "tool")
    assert "--state working" in lines(log)[-1]
    run_hook(script, env, "stop")
    assert "--state idle" in lines(log)[-1]


def test_session_start_claims_the_pane_and_starts_tide(tmp_path: Path) -> None:
    script, env, log = hook_env(tmp_path)
    run_hook(script, env, "session-start", {"session_id": SID, "source": "startup"})
    assert "--state idle" in lines(log)[0]
    tide_log = tmp_path / "tide.log"
    for _ in range(50):
        if tide_log.exists():
            break
        time.sleep(0.1)
    called = tide_log.read_text()
    assert called.startswith("herdr report --pane w1:p2 --pid ") and "--hook " in called
    hook_file = Path(called.split("--hook ")[1].strip())
    assert json.loads(hook_file.read_text())["session_id"] == SID


def test_compaction_reports_no_state(tmp_path: Path) -> None:
    script, env, log = hook_env(tmp_path)
    run_hook(script, env, "session-compact", {"session_id": SID, "source": "compact"})
    assert lines(log) == []


def test_the_pane_is_released_only_when_the_person_quits(tmp_path: Path) -> None:
    script, env, log = hook_env(tmp_path)
    run_hook(script, env, "prompt")
    run_hook(script, env, "end", {"reason": "other"})
    assert not any("release-agent" in line for line in lines(log))
    assert last_state("w1:p2", "/s/herdr.sock", env) == "working"
    run_hook(script, env, "end", {"hook_event_name": "SessionEnd", "reason": "prompt_input_exit"})
    assert "release-agent w1:p2 --source miadi-tide --agent claude" in lines(log)[-1]
    assert last_state("w1:p2", "/s/herdr.sock", env) == "idle"  # the state file is gone
