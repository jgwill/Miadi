# Ref: jgwill/Miadi#1287
"""The whole text of an agent's input box, when its screen shows only part of it.

Claude Code folds a paste into "[Pasted text #1 +44 lines]" and scrolls a box of more rows than fit. It keeps
the words in memory until they are sent, so a reboot took them, and a draft could hold only the placeholder.
Its own Ctrl-G hands the box's whole text, in a file, to the editor ``VISUAL`` names, and takes the box back
unchanged when the editor changed nothing: the placeholder stays, and keys typed meanwhile land after it
(measured on 2.1.347, idle and mid-turn, 2026-12-15).

``tide agents box-editor on`` writes a small editor of tide's and names it in the ``env`` of Claude Code's user
settings. When tide asked for that pane, the editor copies the file for tide and ends. Otherwise it starts the
person's own editor, so their Ctrl-G is what it was. Claude Code reads the variable when it starts: tide presses
Ctrl-G only in an agent started after that, since in an older one it would open the person's editor.

Codex does the same with its own Ctrl-G (``codex_box``). It reads ``VISUAL`` from the ``.env`` file of its home,
so the same command names the editor there too, and the same rule holds: only a Codex started after it is asked."""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import time
from typing import Callable

from tide_runtime.paths import get_config_dir

EDITOR_VARIABLE = "VISUAL"
BOX_QUIET_SECONDS = 5.0  # the box must not have changed for this long: the person is not writing in it
ANSWER_SECONDS = 3.0
ASK_FRESH_SECONDS = 10
_PLACEHOLDER = re.compile(r"\[(?:Pasted text|Image) #\d+[^\]]*\]|\[Pasted Content \d+ chars\](?: #\d+)?")
_ENV_LINE = re.compile(rf"\s*(?:export\s+)?{EDITOR_VARIABLE}\s*=")

_SCRIPT = r'''#!/bin/sh
# Written by `tide agents box-editor on`: the editor an agent's Ctrl-G starts (tide_runtime/box_editor.py).
# tide asked for this pane: copy the box's text for it and end, the box unchanged.
# Nobody asked: the person pressed Ctrl-G. Their own editor opens.
dir=@DIR@
person=@PERSON@
for last in "$@"; do :; done
server=${TMUX#*,}; server=${server%%,*}
ask="$dir/$server-${TMUX_PANE#%}.ask"
if [ -n "${TMUX:-}" ] && [ -f "$ask" ]; then
	read -r asked < "$ask" || asked=0
	rm -f "$ask"
	if [ $(($(date +%s) - ${asked:-0})) -le @FRESH@ ]; then
		umask 077
		cp -- "$last" "$ask.part" && mv -- "$ask.part" "${ask%.ask}.txt"
		exit 0
	fi
fi
[ -n "$person" ] || person=${EDITOR:-}
if [ -n "$person" ]; then exec sh -c "$person \"\$@\"" editor "$@"; fi
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v code >/dev/null 2>&1; then exec code -w "$last"; fi
for editor in vi nano; do
	if command -v "$editor" >/dev/null 2>&1; then exec "$editor" "$last"; fi
done
echo "no editor found: set EDITOR" >&2
exit 1
'''


def editor_dir() -> Path:
    return get_config_dir() / "box-editor"


def settings_file() -> Path:
    return Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude") / "settings.json"


def _read(path: Path) -> dict:
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _write(path: Path, data: dict, mode: int | None = None) -> None:
    path = Path(os.path.realpath(path))  # a linked settings file stays a link
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if mode is None:
        mode = path.stat().st_mode & 0o777 if path.exists() else 0o600
    part = path.with_name(path.name + ".tide-part")
    fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        handle.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    os.chmod(part, mode)
    os.replace(part, path)


def _named(settings: dict) -> str:
    env = settings.get("env")
    return str(env.get(EDITOR_VARIABLE) or "") if isinstance(env, dict) else ""


def turn_on(root: Path | None = None, settings: Path | None = None, environ: dict | None = None,
            now: float | None = None) -> dict:
    """Write the editor and name it in Claude Code's user settings. The person's own editor, from those
    settings or their shell, is kept: it opens when they press Ctrl-G themselves."""
    root, settings = root or editor_dir(), settings or settings_file()
    environ = dict(os.environ) if environ is None else environ
    if settings.exists() and not _read(settings) and settings.read_text().strip() not in ("", "{}"):
        raise ValueError(f"{settings} is not a JSON object tide can read; nothing was changed")
    current, script = _read(settings), str(root / "editor.sh")
    state = _read(root / "state.json")
    named = _named(current)
    if named != script:
        state = {"since": time.time() if now is None else now, "named_before": named,
                 "person": named or next((value for value in (environ.get(EDITOR_VARIABLE, ""), codex_named())
                                          if value and value != script), "")}
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    (root / "editor.sh").write_text(_SCRIPT.replace("@DIR@", shlex.quote(str(root)))
                                    .replace("@PERSON@", shlex.quote(str(state.get("person") or "")))
                                    .replace("@FRESH@", str(ASK_FRESH_SECONDS)))
    (root / "editor.sh").chmod(0o700)
    _write(root / "state.json", state, 0o600)
    if named != script:
        env = current.get("env") if isinstance(current.get("env"), dict) else {}
        _write(settings, {**current, "env": {**env, EDITOR_VARIABLE: script}})
    return state


def turn_off(root: Path | None = None, settings: Path | None = None) -> bool:
    """Take the editor out of the settings again, what they named before put back. The script stays for the
    agents that run with it: without it their Ctrl-G would open nothing."""
    root, settings = root or editor_dir(), settings or settings_file()
    current = _read(settings)
    if _named(current) != str(root / "editor.sh"):
        return False
    env = dict(current["env"])
    before = str(_read(root / "state.json").get("named_before") or "")
    if before:
        env[EDITOR_VARIABLE] = before
    else:
        del env[EDITOR_VARIABLE]
    _write(settings, {**{key: value for key, value in current.items() if key != "env"}, **({"env": env} if env else {})})
    return True


def on_since(root: Path | None = None, settings: Path | None = None) -> float | None:
    """When Claude Code's settings began to name tide's editor, or None while they do not."""
    root, settings = root or editor_dir(), settings or settings_file()
    script = root / "editor.sh"
    if _named(_read(settings)) != str(script) or not os.access(script, os.X_OK):
        return None
    since = _read(root / "state.json").get("since")
    return float(since) if isinstance(since, (int, float)) else None


def codex_env() -> Path:
    from tide_runtime.codex_box import home_of

    return home_of() / ".env"


def _env_lines(path: Path) -> list[str]:
    try:
        return path.read_text().splitlines()
    except OSError:
        return []


def codex_named(env: Path | None = None) -> str:
    """The editor Codex's ``.env`` names, or "". The last line counts, as Codex reads it."""
    lines = [line for line in _env_lines(env or codex_env()) if _ENV_LINE.match(line)]
    return lines[-1].partition("=")[2].strip().strip("'\"") if lines else ""


def _write_env(path: Path, lines: list[str]) -> None:
    path = Path(os.path.realpath(path))
    mode = path.stat().st_mode & 0o777 if path.exists() else 0o600
    part = path.with_name(path.name + ".tide-part")
    fd = os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        handle.write("".join(f"{line}\n" for line in lines))
    os.chmod(part, mode)
    os.replace(part, path)


def codex_turn_on(root: Path | None = None, env: Path | None = None, now: float | None = None) -> bool:
    """Name tide's editor (``turn_on`` wrote it) in Codex's ``.env``, every other line kept. False on an account
    without a Codex."""
    root, env = root or editor_dir(), env or codex_env()
    if not env.parent.is_dir():
        return False
    script = str(root / "editor.sh")
    if codex_named(env) == script:
        return True
    lines = _env_lines(env)
    _write(root / "codex.json", {"since": time.time() if now is None else now,
                                 "before": [line for line in lines if _ENV_LINE.match(line)]}, 0o600)
    _write_env(env, [line for line in lines if not _ENV_LINE.match(line)] + [f"{EDITOR_VARIABLE}={shlex.quote(script)}"])
    return True


def codex_turn_off(root: Path | None = None, env: Path | None = None) -> bool:
    """Take the editor out of Codex's ``.env`` again and put back the line that was there."""
    root, env = root or editor_dir(), env or codex_env()
    if codex_named(env) != str(root / "editor.sh"):
        return False
    lines = [line for line in _env_lines(env) if not _ENV_LINE.match(line)] + list(_read(root / "codex.json").get("before") or [])
    if lines:
        _write_env(env, lines)
    else:
        env.unlink()  # tide made it, for this line alone
    return True


def codex_on_since(root: Path | None = None, env: Path | None = None) -> float | None:
    """When Codex's ``.env`` began to name tide's editor, or None while it does not."""
    root, env = root or editor_dir(), env or codex_env()
    script = root / "editor.sh"
    if codex_named(env) != str(script) or not os.access(script, os.X_OK):
        return None
    since = _read(root / "codex.json").get("since")
    return float(since) if isinstance(since, (int, float)) else None


def process_started(pid: int, proc: Path = Path("/proc")) -> float | None:
    """When a process started, in seconds since the epoch, read from /proc."""
    try:
        ticks = int((proc / str(pid) / "stat").read_text().rsplit(")", 1)[1].split()[19])
        boot = next(int(line.split()[1]) for line in (proc / "stat").read_text().splitlines() if line.startswith("btime"))
    except (OSError, IndexError, ValueError, StopIteration):
        return None
    return boot + ticks / os.sysconf("SC_CLK_TCK")


def _squashed(text: str) -> str:
    return re.sub(r"\s+", "", text)


def holds(whole: str, shown: str) -> bool:
    """Whether the text the agent handed over is the box's: every word its rows show is in it."""
    text, at = _squashed(whole), 0
    for piece in _PLACEHOLDER.split(shown):
        piece = _squashed(piece)
        found = text.find(piece, at)
        if found < 0:
            return False
        at = found + len(piece)
    return True


def read_whole(
    pane_id: str,
    shown: str,
    words: str,
    *,
    agent_pid: int | None,
    tmux: Callable[..., str],
    root: Path | None = None,
    since: Callable[[], float | None] | None = None,
    started: Callable[[int], float | None] = process_started,
    now: Callable[[], float] = time.time,
    sleep: Callable[[float], None] = time.sleep,
    quiet: float = BOX_QUIET_SECONDS,
) -> str | None:
    """The whole text of the box in ``pane_id``, or None when it cannot be read now.

    ``shown`` is what the screen shows of the box, ``words`` its rows alone. Asked once for each ``shown``, after
    the box kept it for ``quiet`` seconds. A box that gave no answer is not asked again until it changes."""
    root = root or editor_dir()
    begun = (since or (lambda: on_since(root)))()
    if begun is None or not agent_pid:
        return None
    born = started(agent_pid)
    if born is None or born <= begun + 1:  # /proc counts from the boot in ticks: a second of doubt
        return None
    try:
        server, in_mode = tmux("display-message", "-p", "-t", pane_id, "#{pid} #{pane_in_mode}").split()
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
        return None
    if in_mode != "0":
        return None  # scrolling back through the pane: the key would go to tmux
    key, digest = f"{server}-{pane_id.lstrip('%')}", hashlib.sha256(shown.encode()).hexdigest()[:16]
    looks_path = root / "looks.json"
    looks = {name: look for name, look in _read(looks_path).items() if name.startswith(f"{server}-")}
    look = looks.get(key)
    if not isinstance(look, dict) or look.get("shown") != digest:
        looks[key] = {"shown": digest, "at": now()}
        _write(looks_path, looks, 0o600)
        return None
    if look.get("asked") or now() - float(look.get("at") or 0) < quiet:
        return None
    looks[key] = {**look, "asked": now()}
    _write(looks_path, looks, 0o600)  # before the key: whatever happens next, it is pressed once
    ask, answer = root / f"{key}.ask", root / f"{key}.txt"
    answer.unlink(missing_ok=True)
    ask.write_text(f"{int(now())}\n")
    text = None
    try:
        tmux("send-keys", "-t", pane_id, "C-g")
        for _ in range(int(ANSWER_SECONDS / 0.05)):
            if answer.exists():
                text = answer.read_text(errors="replace")
                break
            sleep(0.05)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        text = None
    finally:
        ask.unlink(missing_ok=True)
        answer.unlink(missing_ok=True)
    return text if text and holds(text, words) else None
