# Ref: jgwill/Miadi#850
"""Which agent subscriptions this local account is signed in with, and how much of each is used.

Each agent program answers for the account it runs in, with no model turn and no tokens (measured on gaia,
2026-12-21):

- Claude Code: ``claude auth status --json`` gives the plan, and ``claude -p /usage`` gives the use of the
  five hours and of the week with their resets. Hooks, MCP servers, settings and session files are off, so a
  look leaves no session behind.
- Codex: ``codex app-server`` answers ``account/read`` and ``account/rateLimits/read`` with the same facts.

An account that is signed in is listed by itself. A program that is there and signed out says the command
that signs it in: only the person can do that. No address, token or organisation id leaves this module. Two
accounts signed in with one subscription share its limit, and carry the same ``shared_key``.

The daemon looks every quarter hour, every five minutes near the limit, and right after a reset, and keeps the answer in
``<state root>/subscriptions.json``.
"""
from __future__ import annotations

import fcntl
import hashlib
import json
import os
import pwd
import re
import select
import subprocess
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from .account import local_account
from .paths import get_config_dir
from .usage_limit import resets_at

LOOK_EVERY = 900.0
NEAR_LIMIT_LOOK_EVERY = 300.0
NEAR_LIMIT_PERCENT = 70.0
AFTER_RESET = 60.0
TIMEOUT = 40.0
LOADED_TIMEOUT = 120.0
_WINDOW = re.compile(r"^Current (session|week)(?: \(([^)]+)\))?: (\d+(?:\.\d+)?)% used\b(.*)$", re.M)
CLAUDE_QUIET = ["--output-format", "json", "--no-session-persistence", "--strict-mcp-config",
                "--setting-sources", "", "--settings", '{"disableAllHooks":true}']


def find_program(name: str, home: Path | None = None) -> Path | None:
    """The program as this account runs it. A daemon's PATH is short, so its usual folders are read too."""
    home = home or Path.home()
    folders = [Path(part) for part in os.environ.get("PATH", "").split(os.pathsep) if part]
    folders += [home / ".local" / "bin", *sorted(home.glob(".nvm/versions/node/*/bin"), reverse=True),
                Path("/usr/local/bin"), Path("/usr/bin")]
    for folder in folders:
        path = folder / name
        if path.is_file() and os.access(path, os.X_OK):
            return path
    return None


def _environment(program: Path) -> dict[str, str]:
    """The account's own, and nothing of the session this may run in: no key, no token, no session id."""
    keep = {key: os.environ[key] for key in ("HOME", "USER", "LOGNAME", "LANG", "XDG_RUNTIME_DIR", "TZ")
            if key in os.environ}
    keep.setdefault("HOME", str(Path.home()))
    return {**keep, "PATH": os.pathsep.join([str(program.parent), "/usr/local/bin", "/usr/bin", "/bin"])}


def look_timeout() -> float:
    """Allow a slow process on a loaded host to finish, without increasing the poll rate."""
    return LOADED_TIMEOUT if os.getloadavg()[0] >= max(4, os.cpu_count() or 1) else TIMEOUT


def _run_json(argv: list[str]) -> dict:
    with tempfile.TemporaryDirectory(prefix="tide-usage-") as empty:
        result = subprocess.run(argv, capture_output=True, text=True, timeout=look_timeout(), cwd=empty,
                                stdin=subprocess.DEVNULL, env=_environment(Path(argv[0])))
    data = json.loads(result.stdout)
    if not isinstance(data, dict):
        raise ValueError("the answer is not an object")
    return data


def _iso(epoch: float | None) -> str | None:
    return datetime.fromtimestamp(epoch, timezone.utc).isoformat(timespec="seconds") if epoch else None


def _shared_key(provider: str, identity: object) -> str | None:
    return hashlib.sha256(f"{provider}:{identity}".encode()).hexdigest()[:12] if identity else None


def claude_windows(words: str, now: float) -> list[dict]:
    """The windows in what ``/usage`` prints: "Current session: 7% used · 10m of 5h · resets Dec 21, 7:20pm
    (America/Toronto)". The session is the five-hour window."""
    windows = []
    for kind, scope, used, rest in _WINDOW.findall(words or ""):
        name = "5h" if kind == "session" else "week"
        if scope and scope != "all models":
            name += f" ({scope})"
        windows.append({"name": name, "used_percent": float(used),
                        "resets_at": _iso(resets_at(rest, now)) if "resets" in rest else None})
    return windows


def read_claude(program: Path, now: float, run: Callable[[list[str]], dict] = _run_json) -> dict:
    status = run([str(program), "auth", "status", "--json"])
    if "loggedIn" not in status:
        raise ValueError("Claude Code did not answer the account question")
    if not status.get("loggedIn"):
        return {"state": "signed-out", "connect": "claude auth login"}
    found = {"state": "signed-in", "plan": status.get("planTier") or status.get("subscriptionType"),
             "signed_in_with": status.get("authMethod"),
             "shared_key": _shared_key("anthropic", status.get("orgId")),
             "login_expires_at": status.get("loginExpiresAt"), "windows": []}
    if status.get("authMethod") == "claude.ai":
        found["windows"] = claude_windows(str(run([str(program), "-p", "/usage", *CLAUDE_QUIET]).get("result")), now)
        if not found["windows"]:
            raise ValueError("Claude Code did not answer the usage question")
    return found


def _codex_answers(program: Path) -> dict[int, dict]:
    """The answers of ``codex app-server`` to the two account questions, by request id."""
    process = subprocess.Popen([str(program), "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, env=_environment(program), cwd=tempfile.gettempdir())
    answers: dict[int, dict] = {}
    pending = b""
    deadline = time.monotonic() + look_timeout()

    def ask(*messages: dict) -> None:
        process.stdin.write(b"".join(json.dumps(message).encode() + b"\n" for message in messages))
        process.stdin.flush()

    try:
        ask({"id": 0, "method": "initialize",
             "params": {"clientInfo": {"name": "tide", "title": "tide", "version": "1"}}})
        while not {1, 2} <= answers.keys():
            ready, _, _ = select.select([process.stdout], [], [], max(0.0, deadline - time.monotonic()))
            chunk = os.read(process.stdout.fileno(), 65536) if ready else b""
            if not chunk:
                break
            *lines, pending = (pending + chunk).split(b"\n")
            for line in lines:
                try:
                    message = json.loads(line)
                except ValueError:
                    continue
                if message.get("id") == 0:
                    ask({"method": "initialized"}, {"id": 1, "method": "account/read", "params": {}},
                        {"id": 2, "method": "account/rateLimits/read"})
                elif message.get("id") in (1, 2):
                    answers[message["id"]] = message
    finally:
        process.kill()
        process.communicate()
    return answers


def read_codex(program: Path, now: float, ask: Callable[[Path], dict[int, dict]] = _codex_answers) -> dict:
    answers = ask(program)
    who = answers.get(1, {}).get("result")
    if not isinstance(who, dict) or "account" not in who:
        raise ValueError("codex app-server did not answer")
    if not who.get("account"):
        return {"state": "signed-out", "connect": "codex login"}
    result = answers.get(2, {}).get("result")
    if not isinstance(result, dict):
        raise ValueError("codex app-server did not answer the usage question")
    limits = result.get("rateLimits")
    if who["account"].get("type") == "chatgpt" and not isinstance(limits, dict):
        raise ValueError("codex app-server returned no subscription limits")
    limits = limits or {}
    windows = []
    for part in (limits.get("primary"), limits.get("secondary")):
        if not part or part.get("usedPercent") is None:
            continue
        minutes = part.get("windowDurationMins") or 0
        name = {300: "5h", 10080: "week"}.get(minutes, f"{round(minutes / 60)}h")
        windows.append({"name": name, "used_percent": float(part["usedPercent"]),
                        "resets_at": _iso(part.get("resetsAt"))})
    routing = who.get("workspaceRouting") or {}
    return {"state": "signed-in", "plan": who["account"].get("planType") or limits.get("planType"),
            "signed_in_with": who["account"].get("type"),
            "shared_key": _shared_key("openai", routing.get("chatgptAccountId")),
            "login_expires_at": None, "windows": windows}


PROVIDERS: dict[str, tuple[str, str, Callable[[Path, float], dict]]] = {
    "claude": ("anthropic", "Claude Code", read_claude),
    "codex": ("openai", "Codex", read_codex),
}


def store_path() -> Path:
    return get_config_dir() / "subscriptions.json"


def load(path: Path | None = None) -> dict | None:
    try:
        data = json.loads((path or store_path()).read_text())
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def read_account(user: str) -> dict:
    """Read another local account's cache with this process's existing permissions."""
    account = {"user": user, "host": (local_account() or {}).get("host", "?")}
    try:
        path = Path(pwd.getpwnam(user).pw_dir) / ".miadi" / "navigator" / "subscriptions.json"
        data = json.loads(path.read_text())
        if not isinstance(data, dict) or data.get("account") != account:
            raise ValueError("invalid account cache")
        return data
    except KeyError:
        error = "unknown account"
    except PermissionError:
        error = "permission denied"
    except FileNotFoundError:
        error = "no stored reading"
    except (OSError, ValueError):
        error = "cannot read stored usage"
    return {"account": account, "error": error, "subscriptions": []}


def look(previous: dict | None = None, now: float | None = None, *,
         find: Callable[[str], Path | None] = find_program,
         providers: dict[str, tuple[str, str, Callable[[Path, float], dict]]] | None = None) -> dict:
    """Ask each program now. One that does not answer keeps what it last said, with ``error`` beside it."""
    now = time.time() if now is None else now
    before = {item.get("program"): item for item in (previous or {}).get("subscriptions", [])}
    found = []
    for name, (provider, title, read) in (PROVIDERS if providers is None else providers).items():
        program = find(name)
        if program is None and name not in before:
            continue
        item = {"program": name, "provider": provider, "title": title}
        try:
            if program is None:
                raise FileNotFoundError("program no longer found")
            item.update(read(program, now), observed_at=_iso(now))
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
            item = {**before.get(name, {**item, "state": "unread", "windows": [], "observed_at": None}),
                    "error": type(error).__name__}
            item.setdefault("error_since", _iso(now))
        found.append(item)
    return {"account": local_account(), "looked_at": _iso(now), "subscriptions": found}


def save(data: dict, path: Path | None = None) -> None:
    path = path or store_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    handle, name = tempfile.mkstemp(dir=path.parent, prefix=".subscriptions-")
    with os.fdopen(handle, "w") as out:
        json.dump(data, out, indent=2)
    os.replace(name, path)


def _epoch(text: object) -> float:
    try:
        return datetime.fromisoformat(str(text)).timestamp()
    except ValueError:
        return 0.0


def look_is_due(stored: dict | None, now: float) -> bool:
    looked = _epoch((stored or {}).get("looked_at"))
    windows = [window for item in (stored or {}).get("subscriptions", [])
               for window in item.get("windows") or []]
    near_limit = any(w.get("name") == "5h" and w.get("used_percent", 0) > NEAR_LIMIT_PERCENT for w in windows)
    if not stored or now - looked >= (NEAR_LIMIT_LOOK_EVERY if near_limit else LOOK_EVERY):
        return True
    resets = [_epoch(window.get("resets_at")) for window in windows if window.get("resets_at")]
    return any(looked < reset + AFTER_RESET <= now for reset in resets)


def spent_until(program: str, now: float, stored: dict | None = None) -> float | None:
    """Until when a window of this program is all used, as last read, None when none is."""
    items = (stored or load() or {}).get("subscriptions", [])
    resets = [_epoch(window.get("resets_at")) for item in items if item.get("program") == program
              for window in item.get("windows") or [] if window.get("used_percent", 0) >= 100]
    return max((reset for reset in resets if reset > now), default=None)


def refresh(force: bool = False, now: float | None = None) -> dict:
    """The stored answer, looked up again when it is due or ``force``."""
    path = store_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with path.with_suffix(".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        now = time.time() if now is None else now
        stored = load()
        if stored and not force and not look_is_due(stored, now):
            return stored
        data = look(stored, now)
        save(data)
        return data
