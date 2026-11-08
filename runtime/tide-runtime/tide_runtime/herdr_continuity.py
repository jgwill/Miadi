# Ref: jgwill/Miadi#470
"""Agents come back after a herdr restart, with the launcher that started them.

tmux needs tmux-resurrect and ``tide agents restore`` to bring panes and agents back. herdr
(0.9.2 and later) does both itself: when its server starts again it rebuilds the workspaces,
tabs, panes and their folders, and in each pane whose agent reported a resume command it types
that command into the pane's shell. An agent that exited released the pane, so nothing starts
there: a session left exited does not start again by itself, as with tmux.

What herdr does not know is how Miadi launched the agent. Its own Claude integration reports
the session id and herdr resumes with ``claude --resume <id>``, without the alias that loaded
the agent's plugins and MCP configs. This module reports tide's resume command instead
(``launchers.resume_argv``, the command ``tide agents restore`` types in tmux).

A reporter must hold the pane, through a state report, before herdr keeps its resume command,
and the holder's states replace herdr's screen detection for that pane. So the Claude hooks
(``herdr_claude_hook.sh``) report the agent's state on each turn, and ``report_session`` sends
the resume command with the latest state. herdr's own Claude integration, when it reports
first, keeps the pane from being held: ``integrate_claude`` uninstalls it (tested on herdr
0.9.5, 2026-11-07).

Observed on herdr 0.9.5: the command is typed into the pane's interactive shell, so a launch
alias is a valid first word. Herdr refuses a first word that is a path, any word holding an
apostrophe or a control character, more than 64 words and more than 8 KiB.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import time
from typing import Callable, Optional

from tide_runtime.herdr import HerdrResult, HerdrRunner, _default_runner
from tide_runtime.launchers import Launcher, resume_argv
from tide_runtime.pane_agents import CLAUDE_SESSIONS_DIR, _cmdline, _environ_value, _read_json, running_agent

SOURCE = "miadi-tide"
AGENT = "claude"
STATES = ("idle", "working", "blocked")
MAX_WORDS = 64
MAX_BYTES = 8 * 1024
HOOK_NAME = "miadi-herdr-agent.sh"
HOOK_MARK = "miadi-herdr-agent.sh"
MIN_VERSION = (0, 9, 2)  # resume_argv


def herdr_bin(env: Optional[dict] = None) -> str:
    """The herdr that owns this pane (``HERDR_BIN_PATH``), else ``TIDE_HERDR_BIN``, else PATH."""
    env = os.environ if env is None else env
    return (env.get("HERDR_BIN_PATH") or env.get("TIDE_HERDR_BIN") or "").strip() or "herdr"


def herdr_resume(argv: list[str], which: Callable[[str], Optional[str]] = shutil.which) -> tuple[list[str], str]:
    """``argv`` as herdr accepts it, and why not when it does not (then the list is empty)."""
    if not argv:
        return [], "no resume command"
    first = argv[0]
    if "/" in first:
        name = Path(first).name
        if not name or which(name) is None:
            return [], f"first word is a path and {name or first} is not on PATH"
        argv = [name, *argv[1:]]
    for word in argv:
        if "'" in word:
            return [], "a word holds an apostrophe"
        if any(ord(char) < 32 or ord(char) == 127 for char in word):
            return [], "a word holds a control character"
    if len(argv) > MAX_WORDS:
        return [], f"{len(argv)} words, herdr keeps at most {MAX_WORDS}"
    if sum(len(word.encode()) for word in argv) > MAX_BYTES:
        return [], "longer than 8 KiB"
    return list(argv), ""


def state_dir(env: Optional[dict] = None) -> Path:
    """Where the hooks keep each pane's last reported state: the same path the hook script uses."""
    env = os.environ if env is None else env
    base = env.get("XDG_RUNTIME_DIR") or "/tmp"
    return Path(base) / f"miadi-herdr-{os.getuid()}"


def state_key(pane_id: str, socket_path: str) -> str:
    """One file per pane and herdr socket. Two herdr sessions both have a ``w1:p1``."""
    checksum = subprocess.run(["cksum"], input=socket_path.encode(), capture_output=True).stdout.split()
    return f"{checksum[0].decode() if checksum else '0'}-{pane_id}"


def last_state(pane_id: str, socket_path: str, env: Optional[dict] = None) -> str:
    try:
        state = (state_dir(env) / f"{state_key(pane_id, socket_path)}.state").read_text().strip()
    except OSError:
        return "idle"
    return state if state in STATES else "idle"


def find_claude(session_id: str, pid: int = 0, sessions_dir: Path = CLAUDE_SESSIONS_DIR,
                proc: Path = Path("/proc")) -> dict:
    """The agent behind a hook: its registered session when found, else its command line."""
    agent = running_agent(pid, sessions_dir, proc) if pid else None
    if agent is None and session_id:
        for path in sorted(sessions_dir.glob("*.json")):
            data = _read_json(path)
            if data and data.get("sessionId") == session_id and path.stem.isdigit():
                agent = running_agent(int(path.stem), sessions_dir, proc)
                break
    if agent is None:
        agent = {"kind": AGENT, "state": "running", "session_id": session_id, "name": "",
                 "argv": _cmdline(pid, proc) if pid else [],
                 "launch_alias": _environ_value(pid, "MIADI_LAUNCH_ALIAS", proc) if pid else ""}
    agent["session_id"] = session_id or agent.get("session_id", "")  # after /clear the hook is right
    return agent


@dataclass
class Report:
    ok: bool
    pane_id: str
    session_id: str
    state: str
    resume: list[str] = field(default_factory=list)
    how: str = ""
    refused: str = ""  # why no resume command was sent
    error: str = ""
    command: list[str] = field(default_factory=list)


def report_session(
    hook: dict,
    pane_id: str,
    *,
    pid: int = 0,
    env: Optional[dict] = None,
    runner: Optional[HerdrRunner] = None,
    launchers: Callable[[], list[Launcher]] = lambda: [],
    sessions_dir: Path = CLAUDE_SESSIONS_DIR,
    proc: Path = Path("/proc"),
    which: Callable[[str], Optional[str]] = shutil.which,
) -> Report:
    """Report the session of a Claude SessionStart hook and the command that resumes it."""
    env = os.environ if env is None else env
    session_id = str(hook.get("session_id") or "")
    agent = find_claude(session_id, pid, sessions_dir, proc)
    argv, how = resume_argv(agent, launchers())
    resume, refused = herdr_resume(argv, which)
    state = last_state(pane_id, env.get("HERDR_SOCKET_PATH", ""), env)
    command = [herdr_bin(env), "pane", "report-agent", pane_id, "--source", SOURCE, "--agent", AGENT,
               "--state", state, "--seq", str(time.time_ns())]
    if session_id:
        command += ["--agent-session-id", session_id]
    transcript = str(hook.get("transcript_path") or "")
    if transcript:
        command += ["--agent-session-path", transcript]
    if resume:
        command += ["--", *resume]
    report = Report(ok=False, pane_id=pane_id, session_id=session_id, state=state, resume=resume,
                    how=how, refused=refused, command=command)
    try:
        result = (runner or _default_runner)(command)
    except (OSError, subprocess.SubprocessError) as error:
        report.error = str(error)
        return report
    detail = (result.stdout or "") + (result.stderr or "")
    if result.returncode != 0 or '"error"' in detail:
        report.error = detail.strip() or f"herdr exited {result.returncode}"
        return report
    report.ok = True
    return report


def log_report(report: Report, log: Path) -> None:
    """One line per report. The resume command's first word and length, never its words."""
    log.parent.mkdir(parents=True, exist_ok=True)
    line = {"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "pane": report.pane_id,
            "session": report.session_id[:8], "state": report.state, "ok": report.ok, "how": report.how,
            "resume": f"{report.resume[0]} +{len(report.resume) - 1}" if report.resume else "",
            "refused": report.refused, "error": report.error[:300]}
    with log.open("a") as handle:
        handle.write(json.dumps(line) + "\n")


# --- inventory ----------------------------------------------------------------------------


def config_dir(session: str = "", env: Optional[dict] = None) -> Path:
    env = os.environ if env is None else env
    base = Path(env.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "herdr"
    return base / "sessions" / session if session else base


def saved_resumes(session_file: Path) -> dict[str, dict]:
    """The resume command each pane holds in herdr's saved session, by pane id (``w1:p3``)."""
    data = _read_json(session_file)
    found: dict[str, dict] = {}
    for workspace in (data or {}).get("workspaces") or []:
        numbers = workspace.get("public_pane_numbers") or {}
        for tab in workspace.get("tabs") or []:
            for key, pane in (tab.get("panes") or {}).items():
                resume = pane.get("agent_resume") if isinstance(pane, dict) else None
                if isinstance(resume, dict) and resume.get("argv"):
                    found[f"{workspace.get('id')}:p{numbers.get(key, key)}"] = resume
    return found


def _json(runner: HerdrRunner, command: list[str]) -> Optional[dict]:
    try:
        result = runner(command)
        if result.returncode != 0:
            return None
        return json.loads(result.stdout).get("result")
    except (OSError, subprocess.SubprocessError, ValueError, AttributeError):
        return None


def herdr_agents(
    *,
    session: str = "",
    env: Optional[dict] = None,
    runner: Optional[HerdrRunner] = None,
    sessions_dir: Path = CLAUDE_SESSIONS_DIR,
    proc: Path = Path("/proc"),
) -> tuple[bool, list[dict]]:
    """Each herdr pane, the agent it runs, and the command herdr will resume it with."""
    run = runner or _default_runner
    base = [herdr_bin(env)] + (["--session", session] if session else [])
    listed = _json(run, base + ["pane", "list"])
    if listed is None:
        return False, []
    saved = saved_resumes(config_dir(session, env) / "session.json")
    rows = []
    for pane in listed.get("panes") or []:
        pane_id = str(pane.get("pane_id") or "")
        agent = None
        info = _json(run, base + ["pane", "process-info", "--pane", pane_id]) or {}
        for process in (info.get("process_info") or {}).get("foreground_processes") or []:
            pid = int(process.get("pid") or 0)
            agent = running_agent(pid, sessions_dir, proc) if pid else None
            if agent:
                agent = {key: agent[key] for key in ("kind", "state", "session_id", "name", "pid")}
                break
        resume = saved.get(pane_id) or {}
        rows.append({
            "provider": "herdr", "pane_id": pane_id, "workspace_id": pane.get("workspace_id"),
            "tab_id": pane.get("tab_id"), "cwd": pane.get("cwd"), "agent_label": pane.get("agent"),
            "status": pane.get("agent_status"), "agent": agent,
            "resume": resume.get("argv"), "resume_source": resume.get("source"),
        })
    return True, rows


# --- install ------------------------------------------------------------------------------


def claude_dir(env: Optional[dict] = None) -> Path:
    env = os.environ if env is None else env
    return Path(env.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")


# (event, matcher, hook argument). Notification matchers name the notification type.
HOOKS: tuple[tuple[str, str, str], ...] = (
    ("SessionStart", "^(startup|resume|clear|fork)$", "session-start"),
    ("SessionStart", "^compact$", "session-compact"),
    ("UserPromptSubmit", "", "prompt"),
    ("PostToolUse", "", "tool"),
    ("Notification", "^(permission_prompt|elicitation_dialog)$", "blocked"),
    ("Notification", "^idle_prompt$", "idle"),
    ("Stop", "", "stop"),
    ("SessionEnd", "", "end"),
)


def hook_script(tide_bin: str) -> str:
    template = (Path(__file__).with_name("herdr_claude_hook.sh")).read_text()
    return template.replace("@TIDE_BIN@", shlex.quote(tide_bin))


def _without_ours(entries: list) -> list:
    """The entries with tide's herdr hooks taken out. An entry left with no hook goes."""
    kept = []
    for entry in entries:
        hooks = entry.get("hooks") if isinstance(entry, dict) else None
        if not isinstance(hooks, list):
            kept.append(entry)
            continue
        others = [hook for hook in hooks if HOOK_MARK not in str((hook or {}).get("command", ""))]
        if len(others) == len(hooks):
            kept.append(entry)
        elif others:
            kept.append({**entry, "hooks": others})
    return kept


def merge_settings(settings: dict, script: Path, remove: bool = False) -> dict:
    """``settings`` with tide's herdr hooks, once each, and every other hook as it was."""
    hooks = dict(settings.get("hooks") or {})
    for event in list(hooks):
        hooks[event] = _without_ours(list(hooks[event] or []))
        if not hooks[event]:
            del hooks[event]
    if not remove:
        for event, matcher, argument in HOOKS:
            entry: dict = {"hooks": [{"type": "command", "command": f"sh {shlex.quote(str(script))} {argument}",
                                      "timeout": 10}]}
            if matcher:
                entry = {"matcher": matcher, **entry}
            hooks.setdefault(event, []).append(entry)
    result = dict(settings)
    if hooks:
        result["hooks"] = hooks
    else:
        result.pop("hooks", None)
    return result


@dataclass
class Integration:
    script: Path
    settings: Path
    actions: list[str] = field(default_factory=list)


def herdr_claude_installed(runner: HerdrRunner, env: Optional[dict] = None) -> bool:
    try:
        result = runner([herdr_bin(env), "integration", "status"])
    except (OSError, subprocess.SubprocessError):
        return False
    for line in (result.stdout or "").splitlines():
        if line.startswith("claude:"):
            return "not installed" not in line
    return False


def integrate_claude(
    tide_bin: str,
    *,
    remove: bool = False,
    keep_herdr_claude: bool = False,
    dry_run: bool = False,
    env: Optional[dict] = None,
    runner: Optional[HerdrRunner] = None,
) -> Integration:
    """Install (or remove) tide's Claude hooks for herdr in the user's Claude settings."""
    run = runner or _default_runner
    base = claude_dir(env)
    done = Integration(script=base / "hooks" / HOOK_NAME, settings=base / "settings.json")
    try:
        settings = json.loads(done.settings.read_text()) if done.settings.exists() else {}
    except ValueError as error:
        raise ValueError(f"{done.settings} is not JSON: {error}") from error
    merged = merge_settings(settings, done.script, remove=remove)
    if merged != settings:
        done.actions.append(f"{'removed' if remove else 'wrote'} the tide herdr hooks in {done.settings}")
        if not dry_run:
            done.settings.parent.mkdir(parents=True, exist_ok=True)
            backup = done.settings.with_name("settings.json.before-miadi-herdr")
            if done.settings.exists() and not backup.exists():
                backup.write_text(done.settings.read_text())
            temporary = done.settings.with_name(".settings.json.miadi-herdr")
            temporary.write_text(json.dumps(merged, indent=2) + "\n")
            os.replace(temporary, done.settings)
    if remove:
        if done.script.exists():
            done.actions.append(f"deleted {done.script}")
            if not dry_run:
                done.script.unlink()
        return done
    text = hook_script(tide_bin)
    if not done.script.exists() or done.script.read_text() != text:
        done.actions.append(f"wrote {done.script}")
        if not dry_run:
            done.script.parent.mkdir(parents=True, exist_ok=True)
            done.script.write_text(text)
            done.script.chmod(0o755)
    if not keep_herdr_claude and herdr_claude_installed(run, env):
        done.actions.append("uninstalled herdr's own claude integration: when it reports first, "
                            "herdr keeps no resume command from tide for that pane")
        if not dry_run:
            run([herdr_bin(env), "integration", "uninstall", "claude"])
    return done


def herdr_version(runner: HerdrRunner, env: Optional[dict] = None) -> Optional[tuple[int, ...]]:
    try:
        result = runner([herdr_bin(env), "--version"])
    except (OSError, subprocess.SubprocessError):
        return None
    words = (result.stdout or "").split()
    try:
        return tuple(int(part) for part in words[-1].split(".")[:3]) if words else None
    except ValueError:
        return None
