# Ref: jgwill/Miadi#691, jgwill/gaia#90
"""The unsent line at a shell prompt: kept while it waits, typed back after a restore.

A person drafts a command at a shell prompt and leaves it unsent while they think. The
case that asked for this (2026-10-30): a long ``mctgo <team> <session> '<primer>`` typed in a
tmux session of its own, ``mctgo-<yyMMddHHmm>``, on a machine that had been crashing. The
shell keeps that line in memory only, so a crash takes it. tmux's save keeps the screen,
which shows the words but gives no prompt to continue them at.

tide asks the shell for that line (``shell_line``): bash hands over ``READLINE_LINE``, the words it
holds. A shell that cannot answer, one started without ``shell/line.bash`` or one that is no bash, is read
from the pane's screen: the text after the last prompt there is the draft. A screen is a drawing, and
readline draws a long line again over its old rows when the pane changes size, so a reading that could be
such a drawing never replaces the words tide holds (``doubtful``). Before 2026-12-20 every line was read
from the screen: a draft of 3,050 characters was read as 4,703 from a phone, and typed back so after 16
reboots (draft:f5b09b3112ea, jgwill/Miadi#1319). An agent's input box is read from the screen too:
in a pane that runs Claude Code, the text between the last two rules after its ``❯`` is what the
person typed and has not sent, kept as a draft of kind ``agent`` with the agent's session id.
After a restore resumes that agent, its words are typed back into the box, never with Enter. An
agent draft never travels: it writes no ``versioned`` event and carries no labels (2026-11-04,
from Guillaume's draft 47c20735a816, Episode 548 PT1). A draft is in one of these states:

- typing: it changed within ``idle`` seconds and its pane is in view: the active pane of the
  active window of a session a client with terminal focus shows (``focused`` in tmux's
  ``client_flags``). On a server where no client has ever reported focus, an attached session
  stands in for it.
- parked: unchanged for ``idle`` seconds, or its pane is out of view. The person is doing
  something else and has not sent it.
- sent: the prompt is empty again and the draft is on the screen as a command that ran. A line
  that starts a session (a ``mctgo`` line naming its session) is not done then: it is
  ``launching``, still open and kept for a restore, until ``started`` (its session runs an agent)
  completes it into a session. When no session starts within 600 s, ``unstarted`` gives it back
  as ``parked``, its words kept, detached from the prompt it ran from: the person can withdraw
  it, and ``tide drafts restore`` types it back (Episode 548, D11; Guillaume, 2026-10-31: "this
  command should actually trigger an event that ... this makes the draft process completed").
  Any other line is closed as sent. A program in the pane's foreground decides nothing: on
  2026-10-31 a bin-scripts reload ran ``npm install -g`` in the foreground while readline kept
  Guillaume's 1170-character draft, and tide closed it as sent (found by the T2 seat). The draft
  waits until the prompt comes back, and what the prompt then shows decides.
- cleared: the prompt is empty again and the draft did not run. Words tide typed back into an agent's
  box are cleared only by a person: when the box is empty and no key was pressed in that session since,
  the draft stays ``parked`` and tide types it once more (``retype_lost``). At the restart of 2026-12-15
  10:23 the box of Episode 587's companion lost its words within 34 s, with nobody attached, and they
  were recorded as cleared (jgwill/Miadi#1300).
  A picture in the box is kept beside the draft (``images``) and pasted back with its words.
- abandoned: its pane closed with the draft unsent.
- restored: tmux started again and the restore typed it back, without Enter, at the prompt
  of the pane at the same address, created when the tmux save had missed it. The draft keeps
  its id across the restart.
- expired: it waited 7 days for a restore that never came.
- dismissed: not a person's draft. A line tide typed itself for an agent (the pane option
  ``@miadi-typed``, set when a restore types a resume command without Enter) or the pane's own
  resume note (``@miadi-resume``) is never a draft; one already kept is dismissed. From 2026-10-31
  01:52 tide had kept 24 such lines and typed them back after each boot as if they were the
  person's (seen by t1-ori and Guillaume: 25 drafts typed back at 08:29, 3 of them his).
- withdrawn: the person decided it will not be sent (``tide drafts withdraw``, Episode 548 H3). A
  restore never types it back, and the same words still at the prompt are not a new draft until
  they change.
- ready: the person flagged this text to be sent later (``tide drafts ready``, Episode 548 R1). The
  flag is consent for one text: it holds while the words on the screen keep the flagged digest,
  across a restore, and a change ends it (``unreadied``). At its ``send_at`` tide presses Enter,
  the only Enter it ever presses, and only when the pane still shows that text, runs a shell, the
  pane-write-guard says clear and no focused terminal shows the pane: the person who has the draft
  in front of them sends it themselves (R2). Every look at the moment writes ``due``, sent or held
  and why; a send not made within its window ends the flag.

While the restore types a draft back it holds it (``restoring``) on its new pane, so the observer
does not open a second draft from the typed text. After the reboot of 2026-10-31 01:46 it did, six
times, and a mctgo draft was versioned again under a new id; such a pair is closed now, keeping
the draft that was carried across the restart.

One more event follows a sent ``mctgo`` draft: ``tide.draft.started``, once the session it names
exists with an agent running in it (the pane's process tree or its binding line), carrying the
agent's session id, its ``causation_id`` the sent event. A draft opened by ``mctdraft`` has its
agent's session id before it is sent (``MIADI_DRAFT_SESSION_ID`` in its tmux session, which
``mct new`` gives Claude Code as ``--session-id``): every event of the draft carries it as
``session_id``, and ``started`` finds the agent by it before trying the name (Episode 548, D7). That is the event a subscriber waiting
for a session to start reads.

The session a ``mctgo`` line is drafted in is on the team the line names. ``mct new`` declares the
team on the session it starts (the tmux option ``@miadi-team``), but the drafting session
(``mctgo-<yyMMddHHmm>``, made by ``mctdraft``) had none, so every reader of teams (the cockpit,
the binding line) called it "no team" while its line said ``T8``. An observation now declares
the line's team on its drafting session when the session has no team, and says who did in
``@miadi-team-from`` (``tide draft <id> <team>``). It never replaces a team a person declared: it
changes only a team it declared itself, when the line's team changes. A ``mctgo`` line typed in
any other session declares nothing, because that session already works for its own team.

The store (``<state>/drafts/drafts.json``, mode 0600) holds the words, because they are
typed back exactly. Each change of state is one line in ``<state>/drafts/events.jsonl``, in
the MiadiEventEnvelope shape (``tide.draft.<state>``). These events carry no words: the pane,
the length, a digest keyed with a secret of this host, and for a ``mctgo`` draft the team and
session it names and its ``labels``, the paths, packages, repositories, Miadi addresses and
issues it mentions, and the capabilities those paths and packages name in the capability map
(``.miadi/capabilities.jsonl``) of each repository it touches (jgwill/Miadi#1023).

A ``mctgo`` draft's words travel in one event only, ``tide.draft.versioned``
(``content_included``), written when its text differs from its last version and it parks
(idle, or out of view) or is sent, so the text that started a session is always a version.
Guillaume's decisions D1, D2 and D5 of 2026-10-30, in Episode 548's
``pre-session-draft-event.md``.
"""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
import fcntl
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import socket
import subprocess
import time
import unicodedata
from typing import Callable, Iterator

from tide_runtime import codex_box
from tide_runtime.shell_line import Shells

SHELLS = {"bash", "zsh", "sh", "dash", "fish", "ksh"}
SEARCHING = re.compile(r"\((?:failed )?(?:reverse-)?i-search\)`")
OPEN_STATES = {"typing", "parked", "restored", "restoring", "ready", "launching"}
TYPED_OPTION = "@miadi-typed"  # the line a restore typed for an agent without Enter
RESUME_OPTION = "@miadi-resume"  # the note a restore leaves on a pane whose agent was not running
DEFAULT_WINDOW_SECONDS = 3600.0  # how late after its send_at a ready draft may still be sent
CLAIM_SECONDS = 120.0  # how long a draft the restore is typing back is left to the restore
DEFAULT_IDLE_SECONDS = 300.0  # Episode 548, D2: five minutes without a change parks a draft
DEFAULT_INTERVAL_SECONDS = 20.0
KEEP_CLOSED_SECONDS = 7 * 24 * 3600
START_WINDOW_SECONDS = 600.0  # how long after a mctgo draft is sent its session is waited for
# ``(base) mia@gaia:/a/src/Miadi-18$ ``: optional ``(env)`` prefixes, user@host:path, $ or #.
DEFAULT_PROMPT_PATTERN = r"^(?:\([^()\s]*\) )*[\w.-]+@[\w.-]+:[^$#\n]*[$#] "
PROMPT_ENV = "TIDE_PROMPT_PATTERN"
CONTINUATION = "> "  # bash's PS2
SCREEN_LINES = 200
SENT_SEARCH_LINES = 5000
EVENT_SCHEMA_VERSION = "0.1.0"
DRAFT_SESSION = re.compile(r"^mctgo-\d{10}$")
# A session made to draft a mctgo line in, or one renamed from it: the session whose team a line declares.
DRAFTING_SESSION = re.compile(r"^mctgo-\d{10}(?:-[\w+~.-]*)?$")
TEAM_ID = re.compile(r"^[A-Za-z][\w-]{0,31}$")
TEAM_OPTION = "@miadi-team"
TEAM_FROM_OPTION = "@miadi-team-from"
# Wrappers that start a session on a team: their first two words are the team and the session.
# Those that start an agent make a ``mctgo`` draft; the Code Mode ones are scripts/fn_miadi.sh's
# (jgwill/Miadi#1081): mctgocodemode (mctgocm, mctcode) and mctshcodemode (mctshcm).
AGENT_TEAM_COMMANDS = {"mctgo", "mctgocodemode", "mctgocm", "mctcode"}
TEAM_COMMANDS = AGENT_TEAM_COMMANDS | {"mctsh", "mctshcodemode", "mctshcm"}
_VALUE_OPTIONS = {"--mission", "--authorized-by", "--cwd", "--launch", "--prompt", "--prompt-file", "--model", "--env"}
# What a mctgo draft's labels are read from (D1).
_MENTION = re.compile(r"(?<![\w@])@([\w.-]+(?:/[\w.-]*)*)")
_ABSOLUTE_PATH = re.compile(r"(?<![\w:/.~-])((?:~|\$\w+)?/[\w.-]+(?:/[\w.-]*)+)")
_ADDRESS = re.compile(r"\bmiadi-[a-z]+://[^\s'\"<>()\[\]{}]+")
_REVIEW_URL = re.compile(r"https://miadi-review-service\.vercel\.app/review/([0-9a-f]{8}-[0-9a-f-]{27})")
# A review as the connector writes it, ``miadi-review:<uuid>``; labels carry ``miadi-review://<uuid>``.
_REVIEW_REF = re.compile(r"(?<![\w/:-])miadi-review:(?://)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")
# A ceremony or circle as people type it: ``ceremony:<uuid>``, ``miadi-ceremony:<uuid>``,
# ``circle:<digits>:<id>``; labels carry the reference-ui form, ``miadi-ceremony://<uuid>``.
_CEREMONY = re.compile(r"(?<![\w/:-])(?:miadi-)?ceremony:(?://)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")
_CIRCLE = re.compile(r"(?<![\w/:-])(?:miadi-circle:(?://)?)?(circle:\d+:[a-z0-9]+)")
_ISSUE = re.compile(r"(?<![\w/.-])([\w.-]+/[\w.-]+)#(\d+)\b")
_REPO_IN_PATH = re.compile(r"/repos/([\w.-]+)/([\w.-]+)")
_GITHUB_REPO = re.compile(r"github\.com/([\w.-]+)/([\w.-]+?)(?:\.git)?(?=[/\s'\"]|$)")
NPM_SCOPES = {"miadi", "medicine-wheel"}  # an @mention under one of these scopes is a package
# A repository's capability map (medicine-wheel/repository-capabilities, written by mw-repomap).
CAPABILITY_MAP = os.path.join(".miadi", "capabilities.jsonl")
CAPABILITY_KINDS_BY_PATH = {"package", "skill"}  # a command is named by the package that ships it
MAX_CAPABILITIES = 24  # labels, not an inventory
_CAPABILITY_ADDRESS = re.compile(r"^miadi-capability://[\w.@-]+(?:/[\w.@-]+)+$")
_capability_maps: dict[str, tuple[float, list[dict]]] = {}


def prompt_pattern() -> re.Pattern[str]:
    return re.compile(os.environ.get(PROMPT_ENV) or DEFAULT_PROMPT_PATTERN)


# ---------------------------------------------------------------------------
# Reading the screen
# ---------------------------------------------------------------------------


def _screen_lines(screen: str) -> list[str]:
    lines = screen.split("\n")
    while lines and not lines[-1].strip():
        lines.pop()
    return lines


def draft_from_screen(screen: str, prompt: re.Pattern[str]) -> str | None:
    """The text after the last prompt on the screen, or None when the shell is not at a prompt.

    ``screen`` is ``capture-pane -J``: wrapped lines joined. Lines after the prompt line are
    bash's continuation lines (``> ``), from an Enter pressed inside an open quote; they join
    the draft with newlines. Lines without ``> `` join it too when the prompt line leaves a quote
    open: newlines pasted into readline, as Guillaume's retyped primer of 2026-10-31 had. Any
    other line after the prompt means it is an old prompt."""
    lines = _screen_lines(screen)
    for index in range(len(lines) - 1, -1, -1):
        match = prompt.match(lines[index])
        if not match:
            continue
        first, rest = lines[index][match.end():], lines[index + 1:]
        if not first.strip() and rest and not rest[0].startswith(CONTINUATION):
            # A prompt as wide as the pane: readline ends its row with a newline of its own, and
            # the words start on the next one (a 57-column pane, 2026-10-31).
            first, rest = first + rest[0], rest[1:]
        if all(line.startswith(CONTINUATION) or line == CONTINUATION.strip() for line in rest):
            return "\n".join([first] + [line[len(CONTINUATION):] for line in rest])
        if _quote_open(first):
            # The lines join the draft while its quote stays open. A line after the one that closes it is
            # output below an old prompt: a line at a prompt never holds a newline outside quotes, since
            # Enter there runs it. A line holding a prompt is a later prompt the pattern did not match
            # whole, such as one a resize wrapped: what is above it is no draft (jgwill/Miadi#1299).
            inside = re.compile(prompt.pattern[1:] if prompt.pattern.startswith("^") else prompt.pattern)
            if any(inside.search(line) for line in rest):
                return None
            joined = first
            for index_after, line in enumerate(rest):
                joined += "\n" + line
                if not _quote_open(joined):
                    return joined if index_after == len(rest) - 1 else None
            return joined
        return None
    return None


def _quote_open(line: str) -> bool:
    try:
        shlex.split(line)
    except ValueError:
        return True
    return False


def _open_quote(text: str) -> tuple[str, bool]:
    """The quote bash leaves open at the end of ``text`` (``'``, ``"`` or ""), and whether a
    backslash ends it, which would escape the quote added to close it or make Enter continue."""
    quote, escaped = "", False
    for char in text:
        if escaped:
            escaped = False
        elif quote == "'":
            quote = "" if char == "'" else quote
        elif char == "\\":
            escaped = True
        elif quote == '"':
            quote = "" if char == '"' else quote
        elif char in "'\"":
            quote = char
    return quote, escaped


def _pasted_prompt_end(text: str, prompt: re.Pattern[str]) -> int:
    """Where the last pasted copy of a shell prompt ends, when that copy is followed by the same
    ``mctgo`` line again; 0 when the text holds none. A screen copied with its prompt and pasted at
    the prompt leaves one in the line (draft:dc787a29bde2, 2026-11-13): it ran together with the
    copied words, and an apostrophe of the second copy opened a quote that never closed."""
    head = team_target(text)
    if not head:
        return 0
    inside = re.compile(prompt.pattern.lstrip("^"))
    end = 0
    for match in inside.finditer(text):
        if match.start() > 0 and team_target(text[match.end():]) == head:
            end = match.end()
    return end


def complete_line(text: str, prompt: re.Pattern[str] | None = None) -> tuple[str, list[str]]:
    """The line a scheduler seat sends for a judged draft, and what it changed, as labels.

    A pasted copy of the prompt and what came before it are removed, a backslash at the very end
    is removed, and a quote left open is closed at the end. The words between stay as typed."""
    prompt = prompt or prompt_pattern()
    changes: list[str] = []
    cut = _pasted_prompt_end(text, prompt)
    if cut:
        text = text[cut:]
        changes.append("a pasted copy of the prompt removed")
    quote, escaped = _open_quote(text)
    if escaped:
        text = text[:-1]
        changes.append("a backslash at the end removed")
    if quote:
        text += quote
        changes.append("a single quote closed" if quote == "'" else "a double quote closed")
    return text, changes


def ran_on_screen(screen: str, text: str, prompt: re.Pattern[str]) -> bool:
    """Whether ``text`` is on the screen as a command that ran: after a prompt that is not the last one."""
    return line_that_ran(screen, text, prompt) is not None


def line_that_ran(screen: str, text: str, prompt: re.Pattern[str]) -> str | None:
    """The first line of the command that ran from ``text``, as the screen shows it, or None.

    The person can finish the line between two observations and press Enter: close the quote
    tide would close, or add words at its end. The quote closed counts on any earlier prompt.
    Added words count only on the most recent command, still naming the session the draft
    names, and not interrupted (``^C``). draft:d05e3cce0b77 (2026-11-22) had its quote closed
    and Enter pressed within one observation: it was recorded ``cleared`` while its session
    started, and the cockpit lost the way from the draft to that session.

    The most recent command is the last prompt line that holds one: Enter at an empty prompt runs
    nothing. draft:3e1cea6e0e3c (2026-11-28) had 18 characters added and ran; an Enter on the empty
    prompt came before the next observation, and the empty line read as the most recent command,
    so the draft was recorded ``cleared`` with no ``sent`` (jgwill/Miadi#1126)."""
    first = text.split("\n", 1)[0]
    if not first.strip():
        return None
    completed = complete_line(text, prompt)[0].split("\n", 1)[0]
    lines = _screen_lines(screen)
    ran = [lines[index][prompt.match(lines[index]).end():]  # type: ignore[union-attr]
           for index, line in enumerate(lines) if prompt.match(line)][:-1]
    for line in (first, completed):
        if line in ran:
            return line
    target = team_target(text)
    last = next((line for line in reversed(ran) if line.strip()), "")
    if (target and target["session"] and last.startswith(first) and not last.rstrip().endswith("^C")
            and team_target(last) == target):
        return last
    return None


def team_target(text: str) -> dict | None:
    """The team and session a ``mctgo`` or ``mctsh`` draft (or a Code Mode one) names, read from its first words."""
    words = text.split()
    if not words or words[0] not in TEAM_COMMANDS:
        return None
    positional: list[str] = []
    skip = False
    for word in words[1:]:
        if skip:
            skip = False
            continue
        if word in _VALUE_OPTIONS:
            skip = True
            continue
        if word.startswith("-"):
            continue
        positional.append(word)
        if len(positional) == 2:
            break
    if not positional:
        return None
    return {"command": words[0], "team": positional[0], "session": positional[1] if len(positional) > 1 else ""}


def _capability_root(path: str) -> str:
    """The nearest folder at or above ``path`` that holds a capability map, through symbolic
    links (``/a/src/Miadi`` is ``/a/src/Miadi-18``), or "" when none does."""
    try:
        at = os.path.realpath(path)
    except (OSError, ValueError):
        return ""
    for _ in range(24):
        if os.path.isfile(os.path.join(at, CAPABILITY_MAP)):
            return at
        up = os.path.dirname(at)
        if up == at:
            break
        at = up
    return ""


def _capability_map(root: str) -> list[dict]:
    """The entries of ``root``'s capability map: kind, name, address, and the folders they are
    grounded in, relative to the repository. Read again when the file changes. A line that is not
    an entry, or whose address is not a capability address, is left out."""
    file = os.path.join(root, CAPABILITY_MAP)
    try:
        stat = os.stat(file)
        cached = _capability_maps.get(file)
        if cached and cached[0] == stat.st_mtime:
            return cached[1]
        entries: list[dict] = []
        if stat.st_size <= 4_000_000:
            with open(file, encoding="utf-8") as handle:
                for line in handle:
                    try:
                        row = json.loads(line)
                    except ValueError:
                        continue
                    if not isinstance(row, dict):
                        continue
                    address, grounding = row.get("address"), row.get("grounding")
                    if not isinstance(address, str) or len(address) > 240 or not _CAPABILITY_ADDRESS.match(address):
                        continue
                    homes = [os.path.dirname(item).strip("/") for item in grounding if isinstance(item, str)] if isinstance(grounding, list) else []
                    entries.append({"kind": row.get("kind"), "name": row.get("name"), "address": address, "homes": homes})
    except OSError:
        return []
    _capability_maps[file] = (stat.st_mtime, entries)
    return entries


def draft_capabilities(paths: list[str], packages: list[str], cwd: str = "") -> list[str]:
    """The capabilities a draft's paths and packages name, as ``miadi-capability://`` addresses.

    The repositories it touches are the one its pane is in (``cwd``) and the one each absolute path
    is in, each known by its capability map. A path names a capability when it is the folder that
    capability is grounded in, or lies in it; the deepest such folder wins, and the repository's
    own folder names none. A path with no leading ``/`` (``@packages/tide``) is tried in every
    repository the draft touches. A package names the capability of that name. Nothing is guessed:
    a repository with no map gives no capability."""
    roots: list[str] = []
    found: list[str] = []

    def touch(root: str) -> str:
        if root and root not in roots:
            roots.append(root)
        return root

    def add(address: str) -> None:
        if address not in found:
            found.append(address)

    def by_path(root: str, inside: str) -> None:
        inside = os.path.normpath(inside).strip("/")
        if inside in ("", ".") or inside.startswith(".."):
            return
        depth, best = -1, []
        for entry in _capability_map(root):
            if entry["kind"] not in CAPABILITY_KINDS_BY_PATH:
                continue
            for home in entry["homes"]:
                if home and (inside == home or inside.startswith(home + "/")):
                    if len(home) > depth:
                        depth, best = len(home), [entry["address"]]
                    elif len(home) == depth:
                        best.append(entry["address"])
        for address in best:
            add(address)

    if cwd and os.path.isabs(cwd):
        touch(_capability_root(cwd))
    absolute: list[tuple[str, str]] = []
    relative: list[str] = []
    for path in paths:
        expanded = os.path.expandvars(os.path.expanduser(path))
        if not os.path.isabs(expanded):
            if not path.startswith(("~", "$")):
                relative.append(path)
            continue
        root = touch(_capability_root(expanded))
        if root:
            absolute.append((root, os.path.relpath(os.path.realpath(expanded), root)))
    for root, inside in absolute:
        by_path(root, inside)
    for inside in relative:
        for root in roots:
            by_path(root, inside)
    for package in packages:
        for root in roots:
            for entry in _capability_map(root):
                if entry["kind"] == "package" and entry["name"] == package:
                    add(entry["address"])
    return found[:MAX_CAPABILITIES]


def draft_labels(text: str, team: str = "", cwd: str = "") -> dict:
    """What a mctgo draft is about, as labels, never a sentence (D1): the paths it mentions
    (``@app/tide/``, an absolute path), the ``@miadi/…`` packages, the repositories, the Miadi
    addresses (a review page or ``miadi-review:<uuid>`` reduced to ``miadi-review://<uuid>``,
    ``ceremony:<uuid>`` and ``circle:<id>`` written as ``miadi-ceremony://`` and
    ``miadi-circle://``), the issues, the capabilities its paths and packages name
    (``draft_capabilities``; ``cwd`` is the folder its pane is in), and its team."""
    found: dict[str, list[str]] = {"paths": [], "packages": [], "repositories": [], "addresses": [], "issues": []}

    def add(kind: str, value: str) -> None:
        value = value.rstrip(".,;:")
        if value and value not in found[kind]:
            found[kind].append(value)

    for match in _MENTION.finditer(text):
        parts = match.group(1).split("/")
        if parts[0] in NPM_SCOPES and len(parts) > 1:
            add("packages", f"@{parts[0]}/{parts[1]}")
        else:
            add("paths", match.group(1))
    for match in _ABSOLUTE_PATH.finditer(text):
        add("paths", match.group(1))
    for match in _REVIEW_URL.finditer(text):
        add("addresses", f"miadi-review://{match.group(1)}")
    for match in _ADDRESS.finditer(text):
        add("addresses", match.group(0))
    for match in _REVIEW_REF.finditer(text):
        add("addresses", f"miadi-review://{match.group(1)}")
    for match in _CEREMONY.finditer(text):
        add("addresses", f"miadi-ceremony://{match.group(1)}")
    for match in _CIRCLE.finditer(text):
        add("addresses", f"miadi-circle://{match.group(1)}")
    for match in _ISSUE.finditer(text):
        add("issues", f"{match.group(1)}#{match.group(2)}")
        add("repositories", match.group(1))
    for pattern in (_REPO_IN_PATH, _GITHUB_REPO):
        for match in pattern.finditer(text):
            add("repositories", f"{match.group(1)}/{match.group(2)}")
    labels: dict = {kind: values for kind, values in found.items() if values}
    capabilities = draft_capabilities(found["paths"], found["packages"], cwd)
    if capabilities:
        labels["capabilities"] = capabilities
    if team:
        labels["team"] = team
    return labels


# ---------------------------------------------------------------------------
# The store
# ---------------------------------------------------------------------------


def _now_iso(now: float) -> str:
    return datetime.fromtimestamp(now, timezone.utc).isoformat()




@dataclass
class Draft:
    id: str
    text: str
    state: str
    server_started: float
    pane_id: str
    session: str
    window: int
    pane: int
    cwd: str = ""
    in_view: bool = False
    opened_at: float = 0.0
    changed_at: float = 0.0
    seen_at: float = 0.0
    closed_at: float = 0.0
    reason: str = ""
    restores: int = 0
    sent_event: str = ""
    started_at: float = 0.0
    started_session_id: str = ""
    started_session: str = ""  # the tmux session its agent was found in: the name, once ``$(tlid)`` ran
    version: int = 0
    version_digest: str = ""
    session_id: str = ""  # the agent's id chosen before the send (MIADI_DRAFT_SESSION_ID, D7)
    ready_digest: str = ""  # the flagged text's digest: the consent is for that text only (R1)
    send_at: float = 0.0
    scheduler: str = ""  # "judged": a scheduler seat chooses the moment (R3)
    send_window: float = 0.0  # how late after send_at it may still go
    due_reason: str = ""  # the last reason a timed send was held, so it is written once
    pressed_at: float = 0.0
    ready_by: str = ""  # the person whose flag it is, when a door such as /tide names them
    sent_at: float = 0.0  # when its line ran: the start window counts from here (D11)
    box: str = ""  # the agent whose input box holds it ("claude", "codex"), "" for a shell prompt
    agent_session_id: str = ""  # that agent's session: a restore types the words back into it
    declared_team: str = ""  # the team of its line already declared on its drafting session (or left to a person's)
    box_shown: str = ""  # what the screen showed of a folded box when its whole text was read, "" for one read whole
    lost_at: float = 0.0  # when words tide typed back left the box with nobody at its keys, on this tmux server
    start: str = ""  # the command that starts its agent again when it has no session to resume: a Codex with no prompt yet
    images: dict[str, str] = field(default_factory=dict)  # "[Image #1]" in its words: 1 -> the copy kept in drafts/images/<id>/
    exact: bool = False  # its words came from the shell itself, not from its screen
    doubt: str = ""  # why the last reading of the screen was not taken for its words, "" when it was
    size: str = ""  # the pane's size, "120x34", when its words were last read

    @property
    def address(self) -> str:
        return f"{self.session}:{self.window}.{self.pane}"

    @property
    def target(self) -> dict | None:
        return team_target(self.text)

    @property
    def kind(self) -> str:
        if self.box:
            return "agent"
        return self._prompt_kind()

    def _prompt_kind(self) -> str:
        target = self.target
        if (target and target["command"] in AGENT_TEAM_COMMANDS) or DRAFT_SESSION.match(self.session):
            return "mctgo"
        return "shell"

    @classmethod
    def from_dict(cls, raw: dict) -> "Draft":
        names = cls.__dataclass_fields__.keys()
        return cls(**{key: value for key, value in raw.items() if key in names})


@dataclass
class PaneView:
    """One pane as an observation needs it."""

    session: str
    window: int
    pane: int
    pane_id: str
    command: str
    cwd: str
    in_view: bool
    session_ref: str = ""
    pane_pid: int = 0
    session_created: float = 0.0
    machine: tuple[str, ...] = ()  # lines tide typed or noted for this pane: never a person's draft
    cursor: tuple[int, int] = (-1, -1)  # column and row of the pane's cursor; (-1, -1) unknown
    size: tuple[int, int] = (0, 0)  # columns and rows; (0, 0) unknown
    keys_elsewhere: bool = False  # copy mode, or synchronized panes: a key sent here does not reach this shell alone


class DraftStore:
    """``<state>/drafts/``: drafts.json (the words, 0600) and events.jsonl (labels only)."""

    def __init__(self, state_dir: Path, *, instance: str | None = None) -> None:
        self.root = state_dir / "drafts"
        self.path = self.root / "drafts.json"
        self.events_path = self.root / "events.jsonl"
        self.instance = instance or socket.gethostname()
        self._shells: Shells | None = None

    def shells(self) -> Shells:
        """The shells of the running tmux server that hand their line over, with what they last answered."""
        if self._shells is None:
            self._shells = Shells(self.root, lambda *args: _tmux(*args))
        return self._shells

    def actor(self) -> dict:
        """The person this account acts for once it is bound (``MIADI_ACCOUNT_PERSON`` from
        ``~/.miadi/person.env``, jgwill/Miadi#887), else the local user on this host."""
        person = os.environ.get("MIADI_ACCOUNT_PERSON", "").strip()
        if person:
            return {"kind": "person", "id": person}
        return {"kind": "local-user", "id": f"{os.environ.get('USER', '')}@{self.instance}"}

    def digest(self, text: str) -> str:
        """A digest keyed with this host's secret (``drafts/.key``, 0600): two events of one host can
        say the words are the same, and nobody holding an event can confirm a guess of short words."""
        key_path = self.root / ".key"
        try:
            key = key_path.read_bytes()
        except FileNotFoundError:
            self.root.mkdir(parents=True, exist_ok=True, mode=0o700)
            try:
                fd = os.open(key_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            except FileExistsError:
                key = key_path.read_bytes()
            else:
                key = secrets.token_bytes(32)
                with os.fdopen(fd, "wb") as handle:
                    handle.write(key)
        return hmac.new(key, text.encode(), hashlib.sha256).hexdigest()[:16]

    @contextmanager
    def locked(self) -> Iterator[list[Draft]]:
        """The drafts, read under an exclusive lock and written back when the block ends."""
        self.root.mkdir(parents=True, exist_ok=True, mode=0o700)
        lock_path = self.root / ".lock"
        with open(lock_path, "a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            drafts = self.read()
            yield drafts
            self._write(drafts)

    def read(self) -> list[Draft]:
        try:
            raw = json.loads(self.path.read_text())
        except (OSError, ValueError):
            return []
        return [Draft.from_dict(item) for item in raw.get("drafts", []) if isinstance(item, dict)]

    def _write(self, drafts: list[Draft]) -> None:
        # A crash must not take the newest write: write a temporary file, fsync it, rename it
        # over the store, fsync the folder (2026-10-03, a save pointer named a file never written).
        tmp = self.path.with_suffix(".json.tmp")
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as handle:
            json.dump({"drafts": [asdict(draft) for draft in drafts]}, handle, indent=1)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, self.path)
        directory = os.open(self.root, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)

    def emit(self, draft: Draft, state: str, now: float, causation_id: str | None = None,
             content: bool = False, by: str = "", by_kind: str = "person", **extra: object) -> dict:
        """One ``tide.draft.<state>`` line in the MiadiEventEnvelope shape. Only ``content`` events
        (``versioned``) carry words."""
        at = _now_iso(now)
        event_id = f"tdev:{int(now * 1000)}:{secrets.token_hex(4)}"
        payload: dict[str, object] = {
            "pane": draft.address,
            "chars": len(draft.text),
            "lines": draft.text.count("\n") + 1,
            "digest": self.digest(draft.text),
            "kind": draft.kind,
            "in_view": draft.in_view,
        }
        if draft.agent_session_id:
            payload["agent_session_id"] = draft.agent_session_id
        if draft.target and draft.kind != "agent":
            payload["target_team"] = draft.target["team"]
            payload["target_session"] = draft.target["session"]
        if draft.kind == "mctgo":
            payload["labels"] = draft_labels(draft.text, (draft.target or {}).get("team", ""), draft.cwd)
        if draft.session_id:
            payload["session_id"] = draft.session_id
        if draft.reason:
            payload["reason"] = draft.reason
        payload.update({key: value for key, value in extra.items() if value is not None})
        event = {
            "id": event_id,
            "schema_version": EVENT_SCHEMA_VERSION,
            "event_type": f"tide.draft.{state}",
            "source": {"kind": "terminal", "system": "tide", "instance": self.instance},
            "subject": {"kind": "draft", "id": f"draft:{draft.id}"},
            "occurred_at": at,
            "observed_at": at,
            "actor": {"kind": by_kind, "id": by} if by else self.actor(),
            "correlation_id": f"draft:{draft.id}",
            **({"causation_id": causation_id} if causation_id else {}),
            "idempotency_key": event_id,
            "privacy": {"classification": "internal", "content_included": content},
            "payload": payload,
        }
        self.root.mkdir(parents=True, exist_ok=True, mode=0o700)
        fd = os.open(self.events_path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with os.fdopen(fd, "a") as handle:
            handle.write(json.dumps(event, separators=(",", ":")) + "\n")
        return event


# ---------------------------------------------------------------------------
# Observing
# ---------------------------------------------------------------------------


def _tmux(*args: str, timeout: float = 5.0) -> str:
    result = subprocess.run(["tmux", *args], capture_output=True, text=True, timeout=timeout)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or f"tmux {args[0]} failed")
    return result.stdout


def session_team(session: str) -> tuple[str, str] | None:
    """The team declared on a tmux session and who declared it, ``("", "")`` when none, None when tmux
    could not say."""
    try:
        value = _tmux("show-options", "-qv", "-t", f"={session}:", TEAM_OPTION).strip()
        owner = _tmux("show-options", "-qv", "-t", f"={session}:", TEAM_FROM_OPTION).strip()
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return None
    return value, owner


def declare_session_team(session: str, team: str, by: str) -> None:
    """Declare ``team`` on a tmux session, the way ``mct new`` does, and say who did."""
    _tmux("set-option", "-t", f"={session}:", TEAM_OPTION, team)
    _tmux("set-option", "-t", f"={session}:", TEAM_FROM_OPTION, by)


def _declared_by_tide(value: str, owner: str) -> bool:
    """The session's team is one tide declared from a draft, and nobody has changed it since."""
    words = owner.split()
    return len(words) == 4 and words[:2] == ["tide", "draft"] and words[3] == value


def _declare_draft_teams(drafts: list["Draft"], started: float,
                         read_team: Callable[[str], tuple[str, str] | None],
                         declare: Callable[[str, str, str], None]) -> None:
    """Each open mctgo line's team, declared on the drafting session that holds it (see the module's text)."""
    for draft in drafts:
        if draft.server_started != started or draft.state not in OPEN_STATES or draft.box:
            continue
        target = draft.target
        if not target or target["command"] not in TEAM_COMMANDS:
            continue
        team = target["team"]
        if draft.declared_team == team or not TEAM_ID.match(team) or not DRAFTING_SESSION.match(draft.session):
            continue
        current = read_team(draft.session)
        if current is None:
            continue  # tmux could not say: the next observation asks again
        value, owner = current
        if value == team:
            draft.declared_team = team
            continue
        if not value or _declared_by_tide(value, owner):
            try:
                declare(draft.session, team, f"tide draft {draft.id} {team}")
            except (OSError, RuntimeError, subprocess.SubprocessError):
                continue
        # A person's team stays: the line's team is recorded as handled, so it is not asked again.
        draft.declared_team = team


def tmux_server_started() -> float:
    return float(_tmux("display-message", "-p", "#{start_time}").strip() or 0)


def focused_sessions() -> set[str]:
    """The ids of the sessions shown by a client whose terminal has focus."""
    focused: set[str] = set()
    for line in _tmux("list-clients", "-F", "#{session_id}\t#{client_flags}").splitlines():
        session_id, _, flags = line.partition("\t")
        if "focused" in flags.split(","):
            focused.add(session_id)
    return focused


def in_view(pane_active: bool, window_active: bool, attached: int, session_id: str,
            focused: set[str] | None) -> bool:
    """Whether the person is looking at the pane. ``focused`` is None on a server where no client
    has reported terminal focus, and an attached session stands in for it: with ten clients
    attached on gaia, every attached session's pane counted as in view and a draft left for
    another terminal never parked out of view (measured by the T2 seat, 2026-10-31)."""
    if not (pane_active and window_active):
        return False
    return session_id in focused if focused is not None else attached > 0


def list_panes(focused: set[str] | None = None) -> dict[str, PaneView]:
    fmt = "\t".join(["#{session_name}", "#{window_index}", "#{pane_index}", "#{pane_id}",
                     "#{pane_current_command}", "#{pane_current_path}", "#{pane_active}",
                     "#{window_active}", "#{session_attached}", "#{session_id}", "#{pane_pid}",
                     "#{session_created}", "#{cursor_x}", "#{cursor_y}", "#{pane_width}", "#{pane_height}",
                     "#{?#{||:#{pane_in_mode},#{||:#{pane_synchronized},#{pane_input_off}}},1,0}",
                     "#{" + TYPED_OPTION + "}", "#{" + RESUME_OPTION + "}"])
    panes: dict[str, PaneView] = {}
    for line in _tmux("list-panes", "-a", "-F", fmt).splitlines():
        parts = line.split("\t")
        if len(parts) != 19:
            continue
        try:
            seen = in_view(parts[6] == "1", parts[7] == "1", int(parts[8] or 0), parts[9], focused)
            panes[parts[3]] = PaneView(parts[0], int(parts[1]), int(parts[2]), parts[3], parts[4], parts[5],
                                       seen, parts[9], int(parts[10] or 0), float(parts[11] or 0),
                                       machine_lines(parts[17], parts[18]), (int(parts[12] or -1), int(parts[13] or -1)),
                                       (int(parts[14] or 0), int(parts[15] or 0)), parts[16] == "1")
        except ValueError:
            continue
    return panes


def machine_lines(typed: str, resume_note: str) -> tuple[str, ...]:
    """The lines tide put at this pane's prompt itself: a typed resume, and the resume note's command."""
    lines = [typed.strip()]
    try:
        lines.append(str(json.loads(resume_note).get("command") or "").strip() if resume_note.strip() else "")
    except (ValueError, AttributeError):
        pass
    return tuple(line for line in lines if line)


def focus_for(store: "DraftStore", server_started: float) -> set[str] | None:
    """The focused sessions, or None while no client of this server has ever reported focus.

    Once one has, a moment with none focused means the person is in another application."""
    focused = focused_sessions()
    marker = store.root / "focus-seen"
    if focused:
        store.root.mkdir(parents=True, exist_ok=True, mode=0o700)
        marker.write_text(f"{server_started}\n")
        return focused
    try:
        return focused if float(marker.read_text().strip() or 0) == server_started else None
    except (OSError, ValueError):
        return None


# tmux runs these on the moment a person leaves a terminal or a session. Each touches the wake
# file, and the daemon observes within a second instead of at its next look. Index 61 keeps
# them beside any hook of the person's own; set again whenever the tmux server is a new one.
WAKE_HOOKS = ("client-focus-out", "client-session-changed", "client-detached")
WAKE_HOOK_INDEX = 61


# A session created or closed: the context snapshot is taken again at once (jgwill/Miadi#1082).
SESSION_HOOKS = ("session-created", "session-closed")
SESSION_HOOK_INDEX = 62
# The draft events after which the cockpit's list of panes is out of date: a session is starting or started.
CONTEXT_EVENTS = frozenset({"tide.draft.sent", "tide.draft.started", "tide.draft.unstarted"})


def install_wake_hooks(wake: Path, hooks: tuple[str, ...] = WAKE_HOOKS, index: int = WAKE_HOOK_INDEX) -> None:
    command = f"run-shell -b {shlex.quote('touch ' + shlex.quote(str(wake)))}"
    for hook in hooks:
        _tmux("set-hook", "-g", f"{hook}[{index}]", command)


def wakes_context(events: list[dict]) -> bool:
    """Whether these draft events mean a session is starting or started: the context snapshot is out of date."""
    return any(event.get("event_type") in CONTEXT_EVENTS for event in events)


DRAFT_ID_ENV = "MIADI_DRAFT_SESSION_ID"
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


def draft_session_id(view: PaneView) -> str:
    """The agent's session id ``mctdraft`` chose for this pane's tmux session, or ""."""
    try:
        line = _tmux("show-environment", "-t", view.session_ref or f"={view.session}", DRAFT_ID_ENV).strip()
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return ""
    value = line.partition("=")[2].strip() if line.startswith(f"{DRAFT_ID_ENV}=") else ""
    return value if _UUID.match(value) else ""


def put_back_session_id(pane_id: str, session_id: str) -> None:
    """After a reboot the restored session has lost its environment: give the draft's id back,
    where ``mct new`` reads it when the shell typing the draft does not have it."""
    if _UUID.match(session_id):
        _tmux("set-environment", "-t", pane_id, DRAFT_ID_ENV, session_id)


AGENT_BOXES = {"claude", codex_box.COMMAND}  # foreground commands whose input box tide reads
_RULE = re.compile(r"[─━]{10,}")
_SGR = re.compile(r"\x1b\[([0-9;:]*)m")
_PASTED = re.compile(r"\[Pasted text #\d+")
_MORE_ROWS = re.compile(r"[↑↓] \d+ more")  # in the rule over or under a box with rows out of sight


def _undimmed(line: str) -> str:
    """The line without its colour codes and without dim text, which in Claude Code's box is a
    placeholder or a suggestion, never what the person typed."""
    out, dim, at = [], False, 0
    for match in _SGR.finditer(line):
        if not dim:
            out.append(line[at:match.start()])
        codes = [c for c in match.group(1).replace(":", ";").split(";")] or [""]
        for code in codes:
            if code == "2":
                dim = True
            elif code in {"", "0", "22"}:
                dim = False
        at = match.end()
    if not dim:
        out.append(line[at:])
    return "".join(out)


BOX_MARGIN = 4  # the columns of a Claude Code box that hold no words (measured on 2.1.347 at 120 and 83)
_FIRST_PIECE = re.compile(r"[^\s-]*-+(?=\S)|\S+")  # what a box can break a line after: a word, or its first hyphen


def _cells(text: str) -> int:
    """The columns a text takes in a terminal."""
    return sum(0 if unicodedata.combining(char) else 2 if unicodedata.east_asian_width(char) in "WF" else 1
               for char in text)


def _unwrapped(rows: list[str], width: int) -> str:
    """The words of a box's rows, a row the box broke itself joined to the next. Claude Code breaks a long
    line where its next word does not fit, so a row whose next word would have fitted ends with the
    person's own newline. Read as a newline each, the breaks came back as line ends after a restore."""
    text = rows[0] if rows else ""
    for before, row in zip(rows, rows[1:]):
        piece = _FIRST_PIECE.match(row)
        glue = " "
        if before.endswith("-") and not before.endswith(" -"):
            glue = ""  # broken inside a word, after its hyphen
        elif before and row and _cells(before) >= width and _cells(before.split(" ")[-1] + row.split(" ")[0]) > width:
            glue = ""  # a word longer than the box, broken at its edge
        wrapped = bool(before and piece) and _cells(before) + len(glue) + _cells(piece.group()) > width
        text += (glue if wrapped else "\n") + row
    return text


def _box_rows(screen: str) -> tuple[list[str], str, str] | None:
    """The rows of Claude Code's input box and the rules over and under it, or None when there is none."""
    lines = screen.split("\n")
    plain = [_SGR.sub("", line) for line in lines]
    rules = [index for index, line in enumerate(plain) if _RULE.search(line)]
    if len(rules) < 2 or rules[-1] - rules[-2] < 2:
        return None
    if any(prompt_pattern().match(row) for row in plain[rules[-1] + 1:]):
        # A shell's prompt below the box: the screen tmux saved, the old box on it, and the line that starts
        # the agent, which has not drawn its own box yet. Its old words were read as words someone had
        # typed, and the draft was not typed back (gaia, 2026-12-15 21:53 and 2026-12-16 04:41, jgwill/Miadi#1300).
        return None
    region = [_undimmed(line) for line in lines[rules[-2] + 1:rules[-1]]]
    return region, plain[rules[-2]].rstrip(), plain[rules[-1]].rstrip()


def folded_box(screen: str) -> tuple[str, str] | None:
    """A box whose screen shows only part of what it holds: a paste folded into "[Pasted text #1 +44 lines]",
    or rows scrolled out of sight ("↑ 30 more" in the rule over it). Returns all that is shown, which changes
    when the box does, and the rows alone. None for any other screen."""
    found = _box_rows(screen)
    if found is None:
        return None
    region, over, under = found
    scrolled = [match.group() for match in (_MORE_ROWS.search(over), _MORE_ROWS.search(under)) if match]
    begins = region[0].lstrip(" ").startswith("❯\xa0")
    if not begins and not (scrolled and scrolled[0].startswith("↑") and region[0].startswith("  ")):
        return None
    if any(row.rstrip() and not row.startswith("  ") for row in region[1:]):
        return None
    words = "\n".join([region[0].lstrip(" ")[2:] if begins else region[0][2:], *(row[2:] for row in region[1:])])
    words = words.replace("\xa0", " ").rstrip()
    if not scrolled and not _PASTED.search(words):
        return None
    return "\n".join([*scrolled, words]), words


def read_folded_box(pane_id: str) -> tuple[str, str] | None:
    return folded_box(live_screen(pane_id))


def agent_box(screen: str) -> str | None:
    """The text in Claude Code's input box, from ``capture-pane -e -J``: "" for an empty box, None
    when no input box is on the screen (a menu, a dialog) or it shows only part of its words
    (``folded_box``).

    The box is the region between the last two horizontal rules; its first row opens with ``❯``
    and a no-break space, which is how Claude Code draws the input and not a menu's selection."""
    found = _box_rows(screen)
    if found is None:
        return None
    region, over, under = found
    if _MORE_ROWS.search(over) or _MORE_ROWS.search(under):
        return None  # rows out of sight: what shows is not what the box holds
    first = region[0].lstrip(" ")
    if not first.startswith("❯\xa0") and first.rstrip() != "❯":
        return None
    if any(row.rstrip() and not row.startswith("  ") for row in region[1:]):
        # Claude Code indents every row of its box after the first. A row that is not was printed by
        # something else: a restored pane shows the screen tmux saved, an old box included, and below
        # it the shell's banner and the agent's start, until the agent draws its own box. That was read
        # as the person's words and typed back after every reboot (jgwill/Miadi#1299).
        return None
    rows = [first[2:]] + [row[2:] if row.startswith("  ") else row.lstrip(" ") for row in region[1:]]
    text = _unwrapped([row.replace("\xa0", " ").rstrip() for row in rows],
                      _cells(under) - BOX_MARGIN).strip("\n").rstrip()
    if _PASTED.search(text):
        return None
    return text


def capture_styled(pane_id: str, lines: int = 80) -> str:
    return _tmux("capture-pane", "-p", "-e", "-J", "-t", pane_id, "-S", f"-{lines}")


def live_screen(pane_id: str, lines: int = 80, *, run: Callable[..., str] | None = None) -> str:
    """``capture_styled``, or "" when the last box is in the history above the screen: an agent that starts
    clears the screen tmux saved, and the old box stays above it until the agent draws its own."""
    rows = (run or _tmux)("capture-pane", "-p", "-e", "-J", "-t", pane_id, "-S", f"-{lines}", ";",
                          "display-message", "-p", "-t", pane_id, "#{pane_height}").rstrip("\n").split("\n")
    height = int(rows.pop())
    rules = [index for index, row in enumerate(rows) if _RULE.search(_SGR.sub("", row))]
    return "\n".join(rows) if rules and rules[-1] >= len(rows) - height else ""


def read_agent_box(pane_id: str) -> str | None:
    return agent_box(live_screen(pane_id))


def last_user_prompt(session_id: str, projects: Path | None = None) -> str | None:
    """The last prompt the person sent in a Claude Code session, from the end of its transcript."""
    projects = projects or Path.home() / ".claude" / "projects"
    found = sorted(projects.glob(f"*/{session_id}.jsonl"), key=lambda p: p.stat().st_mtime) if session_id else []
    if not found:
        return None
    path = found[-1]
    with path.open("rb") as handle:
        handle.seek(max(0, path.stat().st_size - 512 * 1024))
        tail = handle.read().decode("utf-8", "replace").splitlines()
    for line in reversed(tail):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if entry.get("type") != "user":
            continue
        content = (entry.get("message") or {}).get("content")
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            texts = [part.get("text", "") for part in content if isinstance(part, dict) and part.get("type") == "text"]
            if texts:
                return "\n".join(texts)
    return None


def _agent_session_reader(server_started: float) -> Callable[[PaneView], str]:
    """The session id of the agent a pane runs, read once per observation through PaneAgentResolver."""
    cache: dict[str, object] = {}

    def read(view: PaneView) -> str:
        if "resolver" not in cache:
            from tide_runtime.pane_agents import PaneAgentResolver

            socket_path = _tmux("display-message", "-p", "#{socket_path}").strip()
            cache["resolver"] = PaneAgentResolver(socket_path, server_started)
        agent = cache["resolver"].agent_for(view.pane_pid, view.session, view.window, view.pane)  # type: ignore[attr-defined]
        return str((agent or {}).get("session_id") or "") if isinstance(agent, dict) else ""

    return read


IMAGE = re.compile(r"\[Image #(\d+)\]")  # how Claude Code shows a pasted picture in its box


def agent_images(session_id: str, root: Path | None = None) -> dict[str, Path]:
    """The pictures pasted in a Claude Code session, by number. Claude Code writes each one to
    ``<tmp>/claude-<uid>/<folder>/<session id>/images/<number>.<ext>`` as soon as it is pasted, as a path
    or from the clipboard, before anything is sent (measured on 2.1.348). A restart empties <tmp>."""
    root = root or Path(os.environ.get("CLAUDE_CODE_TMPDIR") or "/tmp") / f"claude-{os.getuid()}"
    if not session_id:
        return {}
    return {path.stem: path for path in root.glob(f"*/{session_id}/images/*") if path.stem.isdigit()}


def kept_images(store: "DraftStore", draft: "Draft") -> dict[str, Path]:
    """The copies tide holds of the pictures in this draft, by the number its words give them."""
    folder = store.root / "images" / draft.id
    return {number: folder / name for number, name in draft.images.items() if (folder / name).is_file()}


def _codex_images(draft: "Draft", pane_pid: int, numbers: list[str]) -> dict[str, Path] | None:
    """The files of the pictures in a Codex box, ``{}`` when nothing new is known, None when unsure which is which."""
    pid = codex_box.pid_in(pane_pid) if pane_pid else None
    if pid is None:
        return {}
    sent = codex_box.last_prompt(draft.agent_session_id)
    return codex_box.pictures(pid, numbers, max(sent[1] if sent else 0.0, draft.opened_at - PICTURE_BEFORE_SECONDS))


PICTURE_BEFORE_SECONDS = 30.0  # a picture can be the first thing in a box, before the look that opened its draft


def _keep_images(store: "DraftStore", draft: "Draft", pane_pid: int = 0) -> None:
    """Copy the pictures a draft's words name, each once, and drop the copies they no longer name."""
    numbers = dict.fromkeys(IMAGE.findall(draft.text))
    if not numbers and not draft.images:
        return
    held = kept_images(store, draft)
    if not numbers:
        pasted: dict[str, Path] = {}
    elif draft.box == codex_box.COMMAND:
        known = _codex_images(draft, pane_pid, list(numbers))
        pasted, held = known or {}, {} if known is None else held  # never a picture that may be another one
    else:
        pasted = agent_images(draft.agent_session_id)
    folder = store.root / "images" / draft.id
    kept: dict[str, str] = {}
    for number in numbers:
        source, copy = pasted.get(number), held.get(number)
        try:
            if source is not None:
                was, now = copy.stat() if copy else None, source.stat()
                if was is None or (was.st_size, was.st_mtime_ns) != (now.st_size, now.st_mtime_ns):
                    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
                    copy, part = folder / source.name, folder / f".{source.name}.part"
                    shutil.copy2(source, part)
                    part.chmod(0o600)
                    os.replace(part, copy)
        except OSError:  # a picture that cannot be copied never costs the words
            pass
        if copy is not None and copy.is_file():
            kept[number] = copy.name
    draft.images = kept
    for path in folder.glob("*"):
        if path.name not in kept.values():
            path.unlink(missing_ok=True)


def _drop_images(store: "DraftStore", drafts: list["Draft"]) -> None:
    """Delete the pictures of drafts that are no longer open."""
    held = {draft.id for draft in drafts if draft.state in OPEN_STATES}
    for folder in (store.root / "images").glob("*"):
        if folder.name not in held:
            shutil.rmtree(folder, ignore_errors=True)


def _claude_text(view: PaneView, draft: "Draft | None", read_box: Callable[[str], str | None],
                 read_folded: Callable[[str], tuple[str, str] | None],
                 read_whole: Callable[[PaneView, str, str], str | None]) -> tuple[str, str] | None:
    """The whole text of a Claude Code box, and what the screen shows when that is only part of it. None when
    it cannot be read now."""
    text = read_box(view.pane_id)
    if text is not None:
        return text, ""
    folded = read_folded(view.pane_id)
    if folded is None:
        return None  # no box to read now: a menu, a dialog
    if draft is not None and draft.box_shown == folded[0]:
        return draft.text, folded[0]  # its whole text was read while it looked the same
    text = read_whole(view, *folded)
    return (text, folded[0]) if text else None  # not yet, or an agent tide's editor is not in: what is known stays


def _codex_text(view: PaneView, draft: "Draft | None", read: Callable[[str], codex_box.Box | None],
                ask: Callable[..., tuple[str, str] | None]) -> tuple[str, str] | None:
    """The same for Codex. A row as long as Codex makes them can end with a line end of the person's or with a
    break of Codex's own: such a text is kept as it reads, and made exact when Codex can be asked for it."""
    box = read(view.pane_id)
    if box is None:
        return None
    if draft is not None and draft.box_shown and draft.box_shown == box.shown:
        return draft.text, box.shown
    if box.partial or box.guessed:
        whole = ask(view.pane_id, box, pane_pid=view.pane_pid, in_view=view.in_view)
        if whole is not None:
            return whole
        if box.partial:
            return None  # a part is never stored as the whole
        if draft is not None and codex_box.shows(box, draft.text):
            return draft.text, ""  # the same words: what tide typed back, or read exactly before
    return box.words, ""


def was_sent(draft: "Draft", session_id: str = "") -> bool:
    """Whether the last prompt sent in its agent's session holds these words."""
    session_id = draft.agent_session_id or session_id
    if draft.box == codex_box.COMMAND:
        prompt = codex_box.last_prompt(session_id)
        return prompt is not None and _same(prompt[0], draft.text)
    return bool(session_id) and _same(last_user_prompt(session_id), draft.text)


def _lacks(text: str, kept: str) -> bool:
    """Whether a word or a picture of ``kept`` is missing from ``text``."""
    from tide_runtime.box_editor import holds

    return not holds(text, kept) or len(IMAGE.findall(text)) < len(IMAGE.findall(kept))


def _observe_box(store: "DraftStore", drafts: list["Draft"], view: PaneView, draft: "Draft | None",
                 started: float, now: float, idle: float, read_box: Callable[[str], str | None],
                 agent_session_of: Callable[[PaneView], str],
                 read_folded: Callable[[str], tuple[str, str] | None] = lambda pane_id: None,
                 read_whole: Callable[[PaneView, str, str], str | None] = lambda view, shown, words: None,
                 read_codex: Callable[[str], codex_box.Box | None] = codex_box.read,
                 ask_codex: Callable[..., tuple[str, str] | None] = codex_box.ask,
                 ) -> list[dict]:
    """One look at an agent's input box: open, change, park or close its draft. Never a version."""
    try:
        found = _codex_text(view, draft, read_codex, ask_codex) if view.command == codex_box.COMMAND \
            else _claude_text(view, draft, read_box, read_folded, read_whole)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
        return []
    if found is None:
        return []
    text, box_shown = found
    if not text.strip():
        if draft is None:
            return []
        sent = was_sent(draft, _codex_session(view, agent_session_of)
                        if draft.box == codex_box.COMMAND and not draft.agent_session_id else "")
        if not sent and draft.restores and not key_pressed(view.pane_id, draft.changed_at):
            if draft.reason == LOST:
                return []  # said already: retype_lost types it once more
            if draft.lost_at:
                return [_lost_again(store, draft, now)]
            draft.state, draft.reason, draft.lost_at = "parked", LOST, now
            return [store.emit(draft, "parked", now)]
        return _close(store, draft, "sent" if sent else "cleared", now)
    events: list[dict] = []
    if draft is not None and draft.reason == LOST:
        if text == draft.text:
            draft.reason = ""
        else:  # the person writes something else there: both are kept
            events.append(_lost_again(store, draft, now))
            draft = None
    if draft is None:
        try:
            sid = agent_session_of(view)
        except Exception:  # a session that cannot be read never costs the draft
            sid = ""
        draft = Draft(id=secrets.token_hex(6), text=text, state="typing", server_started=started,
                      pane_id=view.pane_id, session=view.session, window=view.window, pane=view.pane,
                      cwd=view.cwd, in_view=view.in_view, opened_at=now, changed_at=now, seen_at=now,
                      box=view.command, agent_session_id=sid)
        drafts.append(draft)
        events.append(store.emit(draft, "opened", now))
    elif text != draft.text:
        if draft.restores and _lacks(text, draft.text) and not key_pressed(view.pane_id, draft.changed_at):
            return events  # not all tide typed back is there, and nobody took it out: what is kept stays whole
        draft.text, draft.changed_at = text, now
    if view.command == codex_box.COMMAND and not draft.agent_session_id:
        draft.agent_session_id = _codex_session(view, agent_session_of)
        draft.start = "" if draft.agent_session_id else draft.start or codex_box.start_line(codex_box.pid_in(view.pane_pid))
    draft.box_shown = box_shown
    draft.session, draft.window, draft.pane, draft.cwd = view.session, view.window, view.pane, view.cwd
    draft.in_view, draft.seen_at = view.in_view, now
    _keep_images(store, draft, view.pane_pid)
    state, reason = _state(draft, now, idle)
    if state != draft.state:
        draft.state, draft.reason = state, reason
        events.append(store.emit(draft, "resumed" if state == "typing" else state, now))
    return events


def _codex_session(view: PaneView, agent_session_of: Callable[[PaneView], str]) -> str:
    """The session of a Codex, "" until its first prompt: it writes none before."""
    try:
        return agent_session_of(view)
    except Exception:  # a session that cannot be read never costs the draft
        return ""


def resumable(draft: "Draft", projects: Path | None = None) -> bool:
    """Whether the session of an agent's draft can still be opened: its conversation is on this disk."""
    if not draft.agent_session_id:
        return False
    if draft.box == codex_box.COMMAND:
        from tide_runtime.codex_rollout import codex_rollout_path

        return codex_rollout_path(draft.agent_session_id) is not None
    projects = projects or Path.home() / ".claude" / "projects"
    return next(projects.glob(f"*/{draft.agent_session_id}.jsonl"), None) is not None


LOST = "its box lost the words and nobody pressed a key there: tide types them once more"
LOST_AGAIN = "its box lost the words: they wait for the next restore"
RETYPE_AFTER_SECONDS = 60.0  # the agent has finished starting by then, whatever emptied its box


def _lost_again(store: "DraftStore", draft: "Draft", now: float) -> dict:
    """Detach the draft from its pane, as ``unstarted`` does: the next restore, or ``tide drafts restore``,
    types it back, and what the person writes in that box meanwhile is a draft of its own."""
    draft.state, draft.reason = "parked", LOST_AGAIN
    event = store.emit(draft, "parked", now)
    draft.pane_id = ""
    return event


def key_pressed(pane_id: str, since: float) -> bool:
    """Whether a person may have pressed a key in this pane's session since then: a client there now with
    a later key than its own attaching, or one that came after then and left. True when tmux cannot say.
    tmux counts whole seconds."""
    try:
        pane, attached, last = _tmux("display-message", "-p", "-t", pane_id,
                                     "#{pane_id}\t#{session_attached}\t#{session_last_attached}").rstrip("\n").split("\t")
        if pane != pane_id:
            return True
        if int(attached or 0):
            clients = [[int(value or 0) for value in line.split("\t")] for line in
                       _tmux("list-clients", "-t", pane_id, "-F", "#{client_activity}\t#{client_created}").splitlines()]
            return not clients or any(key >= int(since) and key > came + 1 for key, came in clients)
        return int(last or 0) >= int(since)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
        return True


def _whole_box(view: PaneView, shown: str, words: str) -> str | None:
    """The whole text of a folded box, handed over by the agent itself (box_editor)."""
    from tide_runtime.box_editor import read_whole
    from tide_runtime.pane_agents import find_agent_pid, process_children

    return read_whole(view.pane_id, shown, words, agent_pid=find_agent_pid(view.pane_pid, process_children()), tmux=_tmux)


def _same(a: str | None, b: str) -> bool:
    return a is not None and " ".join(a.split()) == " ".join(b.split())


# A shell waits for a key at its prompt when it sleeps on its terminal, holds the terminal's foreground
# and runs no child. A login shell still in its startup files does not: at boot on 2026-12-14 that ran
# for minutes, and what a pane showed meanwhile (the screen tmux restored, then the banner) was read as
# a draft and typed back after every reboot (jgwill/Miadi#1299).
SHELL_WAITS = {"do_select", "core_sys_select", "do_sys_poll", "poll_schedule_timeout", "n_tty_read",
               "wait_woken", "do_epoll_wait", "ep_poll"}


def _has_child(pid: int, proc: Path) -> bool:
    try:
        return bool((proc / str(pid) / "task" / str(pid) / "children").read_text().split())
    except OSError:
        pass
    for entry in proc.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            if int((entry / "stat").read_text().rsplit(")", 1)[1].split()[1]) == pid:
                return True
        except (OSError, IndexError, ValueError):
            continue
    return False


def shell_waiting(pid: int, proc: Path = Path("/proc")) -> bool:
    """True when the shell ``pid`` waits for a key at its prompt: it sleeps on its terminal, holds the
    terminal's foreground and runs no child. A login shell still in its startup files runs children
    (conda, git) or runs itself; what is typed then is read late or lost."""
    if pid <= 0:
        return False
    try:
        fields = (proc / str(pid) / "stat").read_text().rsplit(")", 1)[1].split()
        state, pgrp, tpgid = fields[0], fields[2], fields[5]
    except (OSError, IndexError):
        return False
    if state != "S" or pgrp != tpgid:
        return False
    try:
        wchan = (proc / str(pid) / "wchan").read_text().strip()
    except OSError:
        wchan = ""
    if wchan and wchan != "0" and wchan not in SHELL_WAITS:
        return False
    return not _has_child(pid, proc)


# ---------------------------------------------------------------------------
# Repairing drafts read from a screen that was no prompt (jgwill/Miadi#1299)
# ---------------------------------------------------------------------------

ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][0-9A-Za-z]")
# What an agent prints. A draft holding it was read from a screen where the line ran and an agent answered.
AGENT_OUTPUT = ("\x1b]8;", "\u23bf", "/remote-control is active", "\u2714 Update installed", "\u273b ",
                "esc to interrupt")
REPAIR_REASON = "the screen around the draft was read with it after a restore; taken out (jgwill/Miadi#1299)"
REPAIR_DISMISSED = "screen output read as a draft after a restore, not a person's line (jgwill/Miadi#1299)"


def startup_output(shell: str | None = None, timeout: float = 60.0) -> set[str]:
    """The lines a login shell of this account prints before its first prompt (a banner, a motd, a
    warning), each stripped, three characters or more: one is started in a terminal of its own."""
    import pty
    import select
    import termios

    shell = shell or os.environ.get("SHELL") or "/bin/bash"
    master, slave = pty.openpty()

    def controlling() -> None:
        os.setsid()
        fcntl.ioctl(0, termios.TIOCSCTTY, 0)

    try:
        proc = subprocess.Popen([shell, "-l", "-i", "-c", "true"], stdin=slave, stdout=slave, stderr=slave,
                                cwd=os.path.expanduser("~"), preexec_fn=controlling, close_fds=True)
    finally:
        os.close(slave)
    chunks: list[bytes] = []
    end = time.monotonic() + timeout
    try:
        while time.monotonic() < end:
            ready, _, _ = select.select([master], [], [], 0.2)
            if ready:
                try:
                    data = os.read(master, 65536)
                except OSError:
                    break  # the shell exited and closed its terminal
                if not data:
                    break
                chunks.append(data)
            elif proc.poll() is not None:
                break
    finally:
        if proc.poll() is None:
            proc.kill()
        proc.wait(timeout=5)
        os.close(master)
    text = ANSI.sub("", b"".join(chunks).decode("utf-8", "replace")).replace("\r", "").replace("\x00", "")
    return {line.strip() for line in text.split("\n") if len(line.strip()) >= 3}


def _until_unquoted_newline(text: str) -> str:
    """``text`` up to its first newline outside quotes: a line at a prompt never holds one, since Enter
    there runs it. A backslash before the newline continues the line."""
    quote, escaped = "", False
    for index, char in enumerate(text):
        if escaped:
            escaped = False
        elif char == "\\" and quote != "'":
            escaped = True
        elif quote:
            if char == quote:
                quote = ""
        elif char in "'\"":
            quote = char
        elif char == "\n":
            return text[:index]
    return text


def clean_draft(text: str, startup: set[str], prompt: re.Pattern[str]) -> str | None:
    """A shell draft's own words with what the screen showed around them taken out, or None when the text
    holds no line of a person's: it starts with the shell's startup output, or holds an agent's output
    (the line ran and an agent answered below it).

    From 2026-12-13 the observer read restored panes while their login shells still ran .bashrc: the
    screen tmux saved showed an old prompt with an open quote, and the banner printed below it was read
    as the rest of the draft, once more after every reboot. Older reads drew a prompt into the middle of
    a line and kept lines below a closed quote (jgwill/Miadi#1299)."""
    text = text.replace("\x00", "")
    if any(sign in text for sign in AGENT_OUTPUT):
        return None
    anywhere = re.compile(prompt.pattern[1:] if prompt.pattern.startswith("^") else prompt.pattern)
    head = text.lstrip()[:30]
    again = [found.end() for found in anywhere.finditer(text)
             if found.start() > 0 and len(head) >= 20 and text[found.end():].lstrip().startswith(head)]
    if again:  # the draft drawn again after a prompt, further down: its last drawing is the line
        text = text[again[-1]:]
    lines = text.split("\n")
    drawn = [found for found in anywhere.finditer(lines[0]) if found.start() > 0]
    if drawn:  # a prompt drawn into the line: the line was drawn again after it
        lines[0] = lines[0][drawn[-1].end():]
    output = [line for line in startup if len(line) >= 8]
    kept: list[str] = []
    for index, line in enumerate(lines):
        bare = line.strip()
        if index and prompt.match(line):
            break  # a later prompt: the screen below the line
        if bare and bare in startup:
            break
        glued = [line.index(out) for out in output if out in line]
        if glued:
            before = line[:min(glued)].rstrip("|_\\/")  # a piece of the same art printed there earlier
            if before.strip():
                kept.append(before)
            break
        kept.append(line)
    while kept and not kept[-1].strip():
        kept.pop()  # the blank line a banner starts with
    words = _until_unquoted_newline("\n".join(kept))
    if not words.strip():
        return None
    return words.rstrip() + (" " if words != words.rstrip() else "")


def screen_in(text: str, startup: set[str], prompt: re.Pattern[str]) -> bool:
    """True when a shell draft holds what a screen showed and nobody typed: an agent's output, a line
    of the shell's startup output (alone or printed into a line), or a prompt after its start. Only
    such a draft is repaired: a draft without it is the person's, whatever its shape."""
    if any(sign in text for sign in AGENT_OUTPUT) or redrawn(text):
        return True
    anywhere = re.compile(prompt.pattern[1:] if prompt.pattern.startswith("^") else prompt.pattern)
    output = [line for line in startup if len(line) >= 8]
    for index, line in enumerate(text.split("\n")):
        if (line.strip() and line.strip() in startup) or any(out in line for out in output):
            return True
        if (index and prompt.match(line)) or any(found.start() > 0 for found in anywhere.finditer(line)):
            return True
    return False


def foreign_box(text: str, startup: set[str], prompt: re.Pattern[str]) -> bool:
    """True when the words read from an agent's input box hold what no person types there: an agent's
    output, a shell's startup output or a shell prompt line (``agent_box`` now refuses such a region)."""
    if any(sign in text for sign in AGENT_OUTPUT):
        return True
    return any(line.strip() in startup or prompt.match(line) for line in text.split("\n") if line.strip())


def versioned_texts(store: DraftStore) -> list[tuple[str, str]]:
    """The draft id and the words of every ``tide.draft.versioned`` event, oldest first."""
    texts: list[tuple[str, str]] = []
    try:
        handle = store.events_path.open(encoding="utf-8", errors="replace")
    except OSError:
        return texts
    with handle:
        for line in handle:
            if '"tide.draft.versioned"' not in line:
                continue
            try:
                event = json.loads(line)
            except ValueError:
                continue
            text = (event.get("payload") or {}).get("text")
            if isinstance(text, str):
                texts.append((str((event.get("subject") or {}).get("id") or "").split(":")[-1], text))
    return texts


def redrawn(text: str) -> bool:
    """True when ``text`` was read from rows readline drew again: a line taller than its pane pushed its
    prompt off the top, and after the line was emptied readline drew its first row again lower down,
    or from the prompt's column, over rows of spaces (mia's 9 drafts, 2026-12-15 08:33:22)."""
    lines = text.split("\n")
    if lines[0].startswith(" " * 8):
        return True
    head = lines[0].strip()[:30]
    return len(head) >= 20 and any(line != line.lstrip() and line.lstrip().startswith(head) for line in lines[1:])


def last_clean(draft_id: str, history: list[tuple[str, str]], startup: set[str], prompt: re.Pattern[str]) -> str | None:
    """The latest version of the draft ``draft_id`` that was not read from redrawn rows, with what a
    screen put in it taken out."""
    for owner, text in reversed(history):
        if owner != draft_id or not text.strip() or redrawn(text):
            continue
        words = clean_draft(text, startup, prompt) if screen_in(text, startup, prompt) else text
        if words and not screen_in(words, startup, prompt):
            return words
    return None


def _overwritten(text: str, startup: set[str]) -> str | None:
    """The words after a line of startup output printed inside a line of ``text``, over the draft's
    words ("" when it ends the line), or None when no startup line was printed inside a line."""
    for out in sorted((line for line in startup if len(line) >= 8), key=len, reverse=True):
        at = text.find(out)
        while at > 0:
            if text[at - 1] != "\n":
                return text[at + len(out):].split("\n", 1)[0].strip()
            at = text.find(out, at + 1)
    return None


def recovered(damaged: str, words: str, history: list[tuple[str, str]], startup: set[str],
              prompt: re.Pattern[str]) -> str:
    """When a line of startup output was printed over the words of a draft, the latest earlier version
    of it that holds no screen output, if that version holds the words before the overwrite and the
    words after it: the person's draft as it was. Otherwise ``words``, the words before it."""
    tail = _overwritten(damaged, startup)
    stem = words.rstrip()
    if tail is None or not stem:
        return words
    for _, text in reversed(history):
        if not text.startswith(stem[:80]) or clean_draft(text, startup, prompt) != text:
            continue
        rest = text[len(stem):] if text.startswith(stem) else ""
        if rest.strip() and tail[:30] in rest:
            return text
        return words  # the latest clean version is another state of the draft
    return words


def repair(store: DraftStore, startup: set[str], *, prompt: re.Pattern[str] | None = None, dry_run: bool = False,
           now: float | None = None, history: list[tuple[str, str]] | None = None) -> list[dict]:
    """Take the screen out of every open shell draft read with it (``clean_draft``), with the words a
    banner printed over taken back from the draft's history (``recovered``); dismiss one that holds no
    line of a person's. Returns, for each draft changed, what it was and what it is now."""
    prompt = prompt or prompt_pattern()
    now = time.time() if now is None else now
    history = versioned_texts(store) if history is None else history
    changed: list[dict] = []
    with store.locked() as drafts:
        for draft in drafts:
            if draft.state not in OPEN_STATES or draft.state == "restoring":
                continue
            if draft.box:
                words = None if foreign_box(draft.text, startup, prompt) else draft.text
            elif draft.exact or not screen_in(draft.text, startup, prompt):
                continue  # words the shell gave hold no screen, whatever a person pasted into them
            elif redrawn(draft.text):
                words = last_clean(draft.id, history, startup, prompt)
                if words is None:
                    continue  # no version of it without the redraw: left as it is
            else:
                words = clean_draft(draft.text, startup, prompt)
                if words is not None and words != draft.text:
                    words = recovered(draft.text, words, history, startup, prompt)
            if words == draft.text or (words is not None and words.rstrip() == draft.text.rstrip()):
                continue  # no screen in it: the spaces at its end are the line's own
            changed.append({"id": draft.id, "state": draft.state, "address": draft.address,
                            "pane_id": draft.pane_id, "server_started": draft.server_started,
                            "before": draft.text, "after": words, "box": bool(draft.box),
                            "action": "dismissed" if words is None else "cleaned"})
            if dry_run:
                continue
            if words is None:
                _close(store, draft, "dismissed", now, reason=REPAIR_DISMISSED, by="tide")
                continue
            draft.text, draft.changed_at, draft.reason = words, now, REPAIR_REASON
            _version(store, draft, now)
            store.emit(draft, "repaired", now, by="tide", by_kind="agent")
    return changed


def repair_panes(store: DraftStore, changed: list[dict], startup: set[str], *, server_started: float | None = None,
                 panes: dict[str, PaneView] | None = None, read_screen: Callable[[str, int], str] | None = None,
                 keys: Callable[[str, str], None] | None = None, paste: Callable[[str, str], None] | None = None,
                 waiting_of: Callable[[int], bool] | None = None, now: float | None = None) -> dict[str, str]:
    """Put each repaired draft back at the prompt of its pane on the running server, when that shell waits
    there and its prompt still holds the damaged words: the line is emptied and the clean words pasted,
    without Enter; a dismissed one only emptied. Returns, per draft id, what was done or why not."""
    from tide_runtime.agent_restore import tmux_paste

    started = tmux_server_started() if server_started is None else server_started
    panes = list_panes() if panes is None else panes
    read_screen = read_screen or capture
    keys = keys or (lambda pane_id, key: _tmux("send-keys", "-t", pane_id, key))
    paste = paste or tmux_paste
    waiting_of = waiting_of or shell_waiting
    prompt = prompt_pattern()
    done: dict[str, str] = {}
    for entry in changed:
        if entry.get("box"):
            done[entry["id"]] = "an agent's box, left as it shows"
            continue
        view = panes.get(entry["pane_id"]) if entry["server_started"] == started else None
        if view is None or view.command not in SHELLS:
            done[entry["id"]] = "not at a prompt of this tmux server"
            continue
        if not waiting_of(view.pane_pid):
            done[entry["id"]] = "its shell is busy"
            continue
        # Everything after the last prompt: a pasted draft can hold a newline outside its quotes, which
        # a paste does not run, so the damaged buffer can span lines no typed line would.
        lines = read_screen(view.pane_id, SCREEN_LINES).rstrip("\n").split("\n")
        at = max((index for index, line in enumerate(lines) if prompt.match(line)), default=-1)
        shown = "\n".join([prompt.sub("", lines[at], count=1)] + lines[at + 1:]) if at >= 0 else ""
        seen, wanted = clean_draft(shown, startup, prompt), clean_draft(entry["before"], startup, prompt)
        # The screen drops the spaces that end a row: the words are compared without them.
        if not shown or not (_same(shown, entry["before"]) or seen == wanted or (wanted is not None and _same(seen, wanted))):
            done[entry["id"]] = "its prompt holds other words"
            continue
        before = claim(store, entry["id"], view.pane_id, started, now) if entry["after"] is not None else None
        try:
            keys(view.pane_id, "C-e")
            keys(view.pane_id, "C-u")  # readline empties the whole line, newlines inside quotes included
            # A line taller than the pane pushed its prompt off the top: readline redraws it there and
            # repeats its first row, and that was read as the draft (mia's 26 panes, 2026-12-15 08:33).
            # Cleared, the empty prompt starts the screen and the words are drawn below it in order.
            keys(view.pane_id, "C-l")
            if entry["after"] is not None:
                paste(view.pane_id, entry["after"])
        finally:
            if before is not None:
                release(store, entry["id"], before)
        done[entry["id"]] = "put back at its prompt" if entry["after"] is not None else "emptied from its prompt"
    return done


def without_stale_rows(text: str, after: str) -> str:
    """``text`` without its end ``after``, what the screen shows from the cursor on, when ``after``
    repeats words the text already holds: rows a longer drawing left below the line when readline drew
    it again (a client attached and resized the pane). mia's 1ce75c2eba1a, 2026-12-15 04:27: the person
    typed at "...complicated things g", and the rows below it from the drawing before were read on."""
    tail = "".join(after.split())
    if len(tail) < 20:
        return text
    flat = "".join(text.split())
    if not flat.endswith(tail) or tail not in flat[:-len(tail)]:
        return text
    keep, count = len(flat) - len(tail), 0
    for index, char in enumerate(text):
        if not char.isspace():
            count += 1
            if count == keep:
                return text[:index + 1]
    return text


def capture(pane_id: str, lines: int = SCREEN_LINES) -> str:
    return _tmux("capture-pane", "-p", "-J", "-t", pane_id, "-S", f"-{lines}")


def from_saved_screen(text: str, saved: str) -> bool:
    """True when ``text``, read at a prompt, is a draft of an earlier tmux server shown again by the screen
    tmux-resurrect restored, with what the new shell printed below it, not a person's typing.

    On 2026-12-14 the observer opened jgi's draft of Dec 13 a second time from that screen at 06:53,
    appended the shell's warnings and banner to it at 06:55 and called it sent at 06:58 when the shell
    cleared the screen; the restore had skipped the draft itself (jgwill/Miadi#1285)."""
    saved = saved.rstrip()
    return bool(saved) and text.rstrip().startswith(saved)


REPEAT_CHARS = 60  # a passage this long standing twice in a reading is a line drawn twice


def _flat(text: str) -> str:
    return "".join(text.split())


def repeated(text: str) -> bool:
    """True when a passage of REPEAT_CHARS characters stands twice in ``text``, its spaces aside."""
    flat, seen = _flat(text), {}
    for at in range(len(flat) - REPEAT_CHARS + 1):
        if at - seen.setdefault(flat[at:at + REPEAT_CHARS], at) >= REPEAT_CHARS:
            return True
    return False


def _prompt_inside(text: str, prompt: re.Pattern[str]) -> bool:
    return any(found.start() > 0 for found in re.compile(prompt.pattern.lstrip("^")).finditer(text))


def last_drawing(text: str, prompt: re.Pattern[str]) -> str:
    """``text`` from its last drawing on, when the screen held the line more than once: a prompt inside it,
    and after that prompt the same first words again. Otherwise ``text``."""
    head = text.lstrip()[:30]
    if len(head) < 20:
        return text
    again = [found.end() for found in re.compile(prompt.pattern.lstrip("^")).finditer(text)
             if found.start() > 0 and text[found.end():].lstrip().startswith(head)]
    return text[again[-1]:] if again else text


def doubtful(shown: str, draft: Draft, view: PaneView, prompt: re.Pattern[str],
             pressed: Callable[[str, float], bool]) -> str:
    """Why what the screen shows may be a drawing and not the line, or "" to take it for the draft's words.

    Asked only when the shell did not give the line itself. Two marks of a line drawn twice are enough
    alone. Otherwise words change because someone types: a reading that changed with no key pressed since
    the last one taken, other than words added at its end, is a drawing, and so is one that lost words
    when its pane changed size. In doubt the draft keeps the words it has: an older line is worth more
    than half of the newest (draft:f5b09b3112ea, jgwill/Miadi#1319)."""
    if _same(shown, draft.text):
        return ""
    if _prompt_inside(shown, prompt) and not _prompt_inside(draft.text, prompt):
        return "a prompt is drawn inside it"
    if repeated(shown) and not repeated(draft.text):
        return "a passage stands in it twice"
    now, kept = _flat(shown), _flat(draft.text)
    resized = bool(draft.doubt) or bool(draft.size and view.size != (0, 0) and draft.size != _size(view))
    if resized and len(now) < 0.9 * len(kept):
        return "words are missing since its pane changed size"
    if not pressed(view.pane_id, draft.seen_at) and (resized or not now.startswith(kept)):
        return "it changed and nobody pressed a key"
    return ""


def _size(view: PaneView) -> str:
    return f"{view.size[0]}x{view.size[1]}"


def _after_prompt(screen: str, prompt: re.Pattern[str]) -> list[str]:
    """The screen's lines below the one of its last prompt, all but none of them when it shows no prompt."""
    lines = _screen_lines(screen)
    at = max((index for index, line in enumerate(lines) if prompt.match(line)), default=len(lines) - 2)
    return lines[at + 1:]


def _continued(screen: str, prompt: re.Pattern[str]) -> bool:
    """True when every line after the last prompt's own is one of bash's continuation lines (``> ``)."""
    rest = _after_prompt(screen, prompt)
    return bool(rest) and all(line.startswith(CONTINUATION) or line == CONTINUATION.strip() for line in rest)


def _searching(screen: str, prompt: re.Pattern[str]) -> bool:
    """True while a history search (Ctrl-R) is open at the prompt: a key there would end it."""
    return any(SEARCHING.match(line) for line in _after_prompt(screen, prompt))


def _whole(line: str, shown: str | None, continued: bool) -> str:
    """The shell's ``line`` with the rows Enter already took from it. After an Enter inside an open quote
    bash shows ``> `` and holds only that last row: the rows before it are read from the screen."""
    rows = (shown or "").split("\n")
    if continued and len(rows) > 1 and _flat(rows[-1]) == _flat(line) and _flat("".join(rows[:-1])):
        return "\n".join([*rows[:-1], line])
    return line


def shell_line_of(shells: Shells, view: PaneView, screen: str, shown: str | None, draft: Draft | None,
                  prompt: re.Pattern[str]) -> str | None:
    """The line this pane's shell holds, asked of the shell, or None when it cannot say now.

    It is asked once for each state of its screen, and never while someone types there: the pane is put
    in ``shells.waiting`` and asked at the next look. A screen that does not show the line the shell
    holds is an old drawing, so the shell draws the line again, once for each size and line."""
    shells.waiting.discard(view.pane_id)
    if not shells.can(view):
        return None
    seen = hashlib.sha256(f"{view.size} {view.cursor}\n{screen}".encode(errors="replace")).hexdigest()
    known = shells.asked.get(view.pane_id)
    if known and known[:2] == (view.pane_pid, seen):
        return known[2]
    if _searching(screen, prompt) or shells.typing(view):
        if draft is not None or (shown or "").strip():
            shells.waiting.add(view.pane_id)
        return None
    line = shells.ask(view)
    if line is None:
        return None
    line = _whole(line, shown, _continued(screen, prompt))
    drawing = (view.pane_pid, f"{view.size} {hashlib.sha256(line.encode(errors='replace')).hexdigest()}")
    if line.strip() and not _same(shown, line) and shells.drawn.get(view.pane_id) != drawing:
        shells.drawn[view.pane_id] = drawing
        shells.ask(view, repaint=True)
    else:
        shells.asked[view.pane_id] = (view.pane_pid, seen, line)
    return line


def prompt_words(view: PaneView, prompt: re.Pattern[str], read_screen: Callable[[str, int], str],
                 shells: Shells | None) -> tuple[str | None, bool]:
    """The words at one pane's prompt now, and whether the shell itself gave them: ``(None, False)`` when
    it shows no prompt. What the checks before an Enter, a restore and ``tide drafts check`` read."""
    try:
        screen = read_screen(view.pane_id, SCREEN_LINES)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return None, False
    shown = draft_from_screen(screen, prompt)
    if shells is not None and shells.can(view) and shell_waiting(view.pane_pid) \
            and not _searching(screen, prompt) and not shells.typing(view):
        line = shells.ask(view)
        if line is not None:
            return _whole(line, shown, _continued(screen, prompt)), True
    return shown, False


def observe(
    store: DraftStore,
    *,
    server_started: float | None = None,
    panes: dict[str, PaneView] | None = None,
    read_screen: Callable[[str, int], str] = capture,
    only_pane: str | None = None,
    idle: float = DEFAULT_IDLE_SECONDS,
    now: float | None = None,
    prompt: re.Pattern[str] | None = None,
    agent_for: Callable[[PaneView], dict | None] | None = None,
    session_id_of: Callable[[PaneView], str] = draft_session_id,
    read_box: Callable[[str], str | None] | None = None,
    agent_session_of: Callable[[PaneView], str] | None = None,
    read_team: Callable[[str], tuple[str, str] | None] = session_team,
    declare_team: Callable[[str, str, str], None] = declare_session_team,
    waiting_of: Callable[[int], bool] | None = None,
    read_rows: Callable[[str], str] | None = None,
    read_folded: Callable[[str], tuple[str, str] | None] | None = None,
    read_whole: Callable[[PaneView, str, str], str | None] | None = None,
    shells: Shells | None = None,
    pressed: Callable[[str, float], bool] | None = None,
    read_codex: Callable[[str], codex_box.Box | None] = codex_box.read,
    ask_codex: Callable[..., tuple[str, str] | None] = codex_box.ask,
    can_resume: Callable[[Draft], bool] = resumable,
) -> list[dict]:
    """Read the draft at every shell prompt of the running tmux server and record what changed.

    A shell's prompt is read only while the shell waits for a key there (``shell_waiting``). The shell
    itself gives its line (``shells``); what its screen shows is used when it cannot, and only when it is
    no drawing of an older state (``doubtful``).

    Drafts of an earlier tmux server are left as they are: they wait for the restore.
    ``only_pane`` observes one pane, as a hook on that pane does. Returns the events written."""
    now = time.time() if now is None else now
    started = tmux_server_started() if server_started is None else server_started
    if panes is None:  # the running server: its shells and its clients can be asked
        shells, pressed = shells or store.shells(), pressed or key_pressed
        panes = list_panes(focus_for(store, started))
    pressed = pressed or (lambda pane_id, since: True)
    prompt = prompt or prompt_pattern()
    if read_folded is None:
        read_folded = read_folded_box if read_box is None else lambda pane_id: None
    read_box = read_box or read_agent_box
    waiting_of = waiting_of or shell_waiting
    read_rows = read_rows or (lambda pane_id: _tmux("capture-pane", "-p", "-t", pane_id))
    events: list[dict] = []
    with store.locked() as drafts:
        withdrawn_here = {d.pane_id: d for d in drafts if d.server_started == started
                          and d.state in {"withdrawn", "dismissed"}}
        saved_here = {(d.session, d.window, d.pane): d for d in drafts if d.server_started < started
                      and d.state in OPEN_STATES and not d.box}
        open_here: dict[str, Draft] = {}
        open_agent: dict[str, Draft] = {}
        for draft in sorted((d for d in drafts if d.server_started == started and d.state in OPEN_STATES
                             and d.state != "launching" and d.pane_id and d.box), key=lambda d: d.opened_at):
            kept = open_agent.setdefault(draft.pane_id, draft)
            if kept is not draft:
                events += _close(store, draft, "abandoned", now, reason=f"a duplicate of draft:{kept.id}")
        for draft in sorted((d for d in drafts if d.server_started == started and d.state in OPEN_STATES and not d.box
                             and d.state != "launching" and d.pane_id), key=lambda d: d.opened_at):
            kept = open_here.setdefault(draft.pane_id, draft)
            if kept is not draft:  # opened from text the restore typed back: the older one is the draft
                events += _close(store, draft, "abandoned", now, reason=f"a duplicate of draft:{kept.id}")
        for pane_id, view in panes.items():
            if only_pane and pane_id != only_pane:
                continue
            draft = open_here.get(pane_id)
            if draft and draft.state == "restoring" and now - draft.seen_at < CLAIM_SECONDS:
                continue  # the restore is typing it back
            boxed = open_agent.get(pane_id)
            if boxed and boxed.state == "restoring" and now - boxed.seen_at < CLAIM_SECONDS:
                continue  # the restore is typing it back into the agent's box
            if view.command in AGENT_BOXES:
                events += _observe_box(store, drafts, view, boxed, started, now, idle, read_box,
                                       agent_session_of or _agent_session_reader(started),
                                       read_folded, read_whole or _whole_box, read_codex, ask_codex)
                continue
            if boxed:  # the agent left the pane, and its input box with it
                events += _close(store, boxed, "abandoned", now, reason="its agent exited")
            if view.command not in SHELLS:
                continue  # a program holds the foreground: the prompt decides when it comes back
            if view.pane_pid and not waiting_of(view.pane_pid):
                # Starting (a restored pane shows the screen tmux saved, then .bashrc's banner) or busy:
                # what the screen shows is no prompt (jgwill/Miadi#1299).
                continue
            try:
                screen = read_screen(pane_id, SCREEN_LINES)
            except (OSError, RuntimeError, subprocess.SubprocessError):
                continue
            text = draft_from_screen(screen, prompt)
            if text is not None and redrawn(text):
                text = None  # rows readline drew again are not what the line holds
            if text and text.strip() and view.cursor[1] >= 0:  # a stale tail already stored reads the same each time
                try:
                    rows = read_rows(pane_id).split("\n")
                except (OSError, RuntimeError, subprocess.SubprocessError):
                    rows = []
                column, row = view.cursor
                if row < len(rows):
                    text = without_stale_rows(text, "\n".join([rows[row][column:], *rows[row + 1:]]))
            line = shell_line_of(shells, view, screen, text, draft, prompt) if shells is not None else None
            exact = line is not None
            if line is not None:
                text = line
            if text is None:
                continue  # no prompt on the screen, and the shell did not say
            if draft and text.strip() and _same(text, draft.text) and (not exact or draft.state == "ready"):
                text = draft.text  # the screen drops spaces; and a flag holds for its words, not their spacing
                exact = exact or draft.exact
            elif draft and text.strip() and not exact:
                draft.doubt = doubtful(text, draft, view, prompt, pressed)
                if draft.doubt:
                    continue
            if not text.strip():
                if draft:
                    try:
                        history = read_screen(pane_id, SENT_SEARCH_LINES)
                    except (OSError, RuntimeError, subprocess.SubprocessError):
                        history = screen
                    ran = line_that_ran(history, draft.text, prompt)
                    if ran is not None:
                        first = draft.text.split("\n", 1)[0]
                        if ran != first:  # finished after the last observation: the words that ran are the version
                            draft.text, draft.changed_at = ran + draft.text[len(first):], now
                        events += _send(store, draft, now)
                    elif not exact and (view.pane_id in getattr(shells, "waiting", ())
                                        or not pressed(pane_id, draft.seen_at)):
                        draft.doubt = "its prompt shows nothing, and nobody is known to have emptied it"
                    else:
                        events += _close(store, draft, "cleared", now)
                continue
            if text.strip() in view.machine:
                if draft is not None and draft.kind == "shell":
                    events += _close(store, draft, "dismissed", now, reason="a line tide typed itself, not a person's draft")
                continue
            if draft is None and pane_id in withdrawn_here and _same(withdrawn_here[pane_id].text, text):
                continue  # withdrawn or dismissed and still on the screen: not a new draft until it changes
            saved = saved_here.get((view.session, view.window, view.pane)) if draft is None else None
            if saved is not None and from_saved_screen(text, saved.text):
                if not exact:
                    continue  # the screen tmux restored, the old draft on it: the restore types the draft back
                draft = saved  # the shell holds its words: the draft is at its prompt again
                draft.server_started, draft.pane_id = started, pane_id
            if draft is None:
                draft = Draft(id=secrets.token_hex(6), text=text, state="typing", server_started=started,
                              pane_id=pane_id, session=view.session, window=view.window, pane=view.pane,
                              cwd=view.cwd, in_view=view.in_view, opened_at=now, changed_at=now, seen_at=now,
                              session_id=session_id_of(view))
                drafts.append(draft)
                events.append(store.emit(draft, "opened", now))
            elif text != draft.text:
                draft.text, draft.changed_at = text, now
            draft.exact, draft.doubt, draft.size = exact, "", _size(view) if view.size != (0, 0) else draft.size
            draft.session, draft.window, draft.pane, draft.cwd = view.session, view.window, view.pane, view.cwd
            draft.in_view, draft.seen_at = view.in_view, now
            if draft.state == "ready":
                if store.digest(draft.text) == draft.ready_digest:
                    continue  # the flag holds
                events += _unready(store, draft, now, "the text changed")
            state, reason = _state(draft, now, idle)
            if state != draft.state:
                draft.state, draft.reason = state, reason
                events.append(store.emit(draft, "resumed" if state == "typing" else state, now))
            if draft.state == "parked":
                events += _version(store, draft, now)
        if not only_pane:
            for draft in [*open_here.values(), *open_agent.values()]:
                if draft.pane_id and draft.pane_id not in panes and draft.state in OPEN_STATES:
                    events += _close(store, draft, "abandoned", now, reason="its pane closed")
            for draft in drafts:
                if draft.server_started < started and draft.state in OPEN_STATES \
                        and now - draft.seen_at > KEEP_CLOSED_SECONDS and not (draft.box and can_resume(draft)):
                    # A session kept down for a week without a message still comes back when a person opens it,
                    # and its unsent words with it (agent_restore.give_back, jgwill/Miadi#1300).
                    events += _close(store, draft, "expired", now, reason="never restored")
        _declare_draft_teams(drafts, started, read_team, declare_team)
        events += _started(store, drafts, panes, started, now, agent_for)
        drafts[:] = [d for d in drafts if d.state in OPEN_STATES or now - d.closed_at < KEEP_CLOSED_SECONDS]
        _drop_images(store, drafts)
    return events


def _started(store: DraftStore, drafts: list[Draft], panes: dict[str, PaneView], server_started: float,
             now: float, agent_for: Callable[[PaneView], dict | None] | None) -> list[dict]:
    """``tide.draft.started`` for each sent mctgo draft whose session now runs an agent."""
    events: list[dict] = []
    for draft in drafts:
        if draft.state == "launching" and now - draft.sent_at >= START_WINDOW_SECONDS:
            draft.state, draft.pane_id = "parked", ""  # its words are no longer at that prompt
            draft.reason = f"no session started within {int(START_WINDOW_SECONDS)} s of the send"
            events.append(store.emit(draft, "unstarted", now, causation_id=draft.sent_event or None))
    pending = [d for d in drafts if d.state == "launching" and d.target and d.target["session"]
               and now - d.sent_at < START_WINDOW_SECONDS]
    if not pending:
        return events
    if agent_for is None:
        from tide_runtime.pane_agents import PaneAgentResolver

        socket_path = _tmux("display-message", "-p", "#{socket_path}").strip()
        resolver = PaneAgentResolver(socket_path, server_started)
        agent_for = lambda view: resolver.agent_for(view.pane_pid, view.session, view.window, view.pane)  # noqa: E731
    for draft in pending:
        by_id = by_name = None
        seat = ""  # the tmux session the agent runs in: the cockpit's way from the draft to it
        for view in panes.values():
            named = _names_session(draft.target["session"], view, draft.sent_at)  # type: ignore[index]
            if not (named or draft.session_id):
                continue
            try:
                agent = agent_for(view)
            except Exception:  # an agent that cannot be read never costs the observation
                agent = None
            if not (isinstance(agent, dict) and agent.get("state") == "running" and agent.get("session_id")):
                continue
            if draft.session_id and agent["session_id"] == draft.session_id:
                by_id, seat = agent, view.session
                break
            if named and by_name is None:
                by_name, seat = agent, view.session
        agent = by_id or by_name
        if agent is None:
            continue
        draft.started_at, draft.started_session_id, draft.started_session = now, str(agent["session_id"]), seat
        draft.state, draft.closed_at, draft.reason = "started", now, ""
        events.append(store.emit(draft, "started", now, causation_id=draft.sent_event or None,
                                 session_id=draft.started_session_id, started_session=seat or None,
                                 agent_kind=str(agent.get("kind") or "claude"),
                                 matched_by="session_id" if by_id else "name",
                                 planned_session_id=draft.session_id if draft.session_id and not by_id else None))
    return events


def _names_session(target: str, view: PaneView, sent_at: float) -> bool:
    """Whether ``view`` is the session a sent draft named. A name holding ``$(tlid min)`` takes
    its value only on Enter, so the part before ``$`` names a session made after the send."""
    if view.session == target:
        return True
    cut = min((target.index(mark) for mark in "$`" if mark in target), default=-1)
    return cut > 0 and view.session.startswith(target[:cut]) and view.session_created >= sent_at - 5


def _state(draft: Draft, now: float, idle: float) -> tuple[str, str]:
    if not draft.in_view:
        return "parked", "out of view"
    if now - draft.changed_at >= idle:
        return "parked", "idle"
    return "typing", ""


def _version(store: DraftStore, draft: Draft, now: float) -> list[dict]:
    """``tide.draft.versioned``, the words included, when a mctgo draft's text differs from its last version (D2).

    Only once the draft names the session it starts: a ``mctdraft`` session left untouched held
    the prefill ``mctgo `` alone, which nobody wrote, and became v1 (draft:fc4b1bcbc582,
    2026-10-31, found by the T2 seat)."""
    target = draft.target
    if draft.kind != "mctgo" or not (target and target["session"]):
        return []
    mark = store.digest(draft.text)
    if mark == draft.version_digest:
        return []
    draft.version, draft.version_digest = draft.version + 1, mark
    return [store.emit(draft, "versioned", now, content=True, text=draft.text, version=draft.version)]


def _send(store: DraftStore, draft: Draft, now: float) -> list[dict]:
    """The line ran: ``sent``. A line that starts a session is ``launching`` until it starts (D11)."""
    target = draft.target
    if draft.kind != "mctgo" or not (target and target["session"]):
        return _close(store, draft, "sent", now)
    events = _version(store, draft, now)
    draft.state, draft.sent_at, draft.reason = "launching", now, ""
    event = store.emit(draft, "sent", now)
    draft.sent_event = event["id"]
    return events + [event]


def _close(store: DraftStore, draft: Draft, state: str, now: float, reason: str = "", by: str = "") -> list[dict]:
    """Close a draft. A sent one is versioned first, so the text that started a session is a version."""
    draft.state, draft.closed_at, draft.reason = state, now, reason
    events = _version(store, draft, now) if state == "sent" else []
    event = store.emit(draft, state, now, by=by)
    if state == "sent":
        draft.sent_event = event["id"]
    return events + [event]


# ---------------------------------------------------------------------------
# Restoring
# ---------------------------------------------------------------------------


def wait_for_prompt(
    pane_id: str,
    timeout: float = 30.0,
    *,
    read_screen: Callable[[str, int], str] = capture,
    prompt: re.Pattern[str] | None = None,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> bool | None:
    """Wait until the pane shows an empty prompt, so a draft typed into it lands after the prompt.

    True: an empty prompt. False: when the time is up the prompt holds text, someone else's or a
    draft already typed, and nothing must be typed over it. None: no prompt this module knows (a
    PS1 of another shape), typed anyway as before.

    A login shell can take seconds to print it (a banner, conda), and a restored pane first shows
    the screen tmux saved, with the old prompt and the old draft on it (2026-10-30)."""
    prompt = prompt or prompt_pattern()
    end = clock() + timeout
    seen: str | None = None
    while True:
        try:
            seen = draft_from_screen(read_screen(pane_id, 50), prompt)
            if seen == "":
                return True
        except (OSError, RuntimeError, subprocess.SubprocessError):
            seen = None
        if clock() >= end:
            return None if seen is None else False
        sleep(0.25)


def waiting(store: DraftStore, server_started: float) -> list[Draft]:
    """Open drafts of an earlier tmux server, and drafts detached from their prompt (``unstarted``):
    what a restore types back."""
    return [d for d in store.read() if d.state in OPEN_STATES and d.state != "restoring"
            and (d.server_started < server_started or (not d.pane_id and d.state != "launching"))]


def claim(store: DraftStore, draft_id: str, pane_id: str, server_started: float,
          now: float | None = None) -> tuple[float, str] | None:
    """Hold a draft on the pane the restore is about to type it into. Returns what to give back."""
    now = time.time() if now is None else now
    with store.locked() as drafts:
        for draft in drafts:
            if draft.id == draft_id:
                before = (draft.server_started, draft.state)
                if draft.server_started != server_started:
                    draft.lost_at = 0.0
                draft.server_started, draft.pane_id, draft.state, draft.seen_at = server_started, pane_id, "restoring", now
                return before
    return None


def release(store: DraftStore, draft_id: str, before: tuple[float, str]) -> None:
    """Give a claimed draft back to the next restore when typing it failed."""
    with store.locked() as drafts:
        for draft in drafts:
            if draft.id == draft_id and draft.state == "restoring":
                draft.server_started, draft.state = before


def mark_restored(store: DraftStore, typed: list[tuple[str, str, str, int, int]], server_started: float,
                  now: float | None = None) -> list[dict]:
    """Move each typed draft onto the pane it was typed in: ``(draft id, pane id, session, window, pane)``."""
    now = time.time() if now is None else now
    events: list[dict] = []
    with store.locked() as drafts:
        by_id = {d.id: d for d in drafts}
        for draft_id, pane_id, session, window, pane in typed:
            draft = by_id.get(draft_id)
            if draft is None:
                continue
            draft.server_started, draft.pane_id = server_started, pane_id
            draft.session, draft.window, draft.pane = session, window, pane
            flagged = bool(draft.ready_digest) and store.digest(draft.text) == draft.ready_digest
            draft.state, draft.reason, draft.changed_at, draft.seen_at = "ready" if flagged else "restored", "", now, now
            draft.restores += 1
            events.append(store.emit(draft, "restored", now, restores=draft.restores, ready=flagged or None))
    return events


def person(by: str) -> str:
    """A person's node id given with --by, so the event names who decided (a door acting for them)."""
    by = by.strip()
    if by and not re.fullmatch(r"[\w.:@+-]{1,200}", by):
        raise LookupError(f"not a person id: {by!r}")
    return by


def _unready(store: DraftStore, draft: Draft, now: float, reason: str, by: str = "") -> list[dict]:
    draft.ready_digest, draft.send_at, draft.scheduler, draft.send_window, draft.due_reason = "", 0.0, "", 0.0, ""
    draft.state, draft.reason, draft.changed_at, draft.ready_by = "typing", reason, now, ""
    return [store.emit(draft, "unreadied", now, reason=reason, by=by)]


def ready(store: DraftStore, ref: str, *, send_at: float = 0.0, judged: bool = False,
          window: float = DEFAULT_WINDOW_SECONDS, now: float | None = None, by: str = "") -> list[dict]:
    """Flag a mctgo draft's present text to be sent at ``send_at``, or when a scheduler judges (R1).

    The text is versioned first, so the flagged words are a prompt version."""
    now = time.time() if now is None else now
    by = person(by)
    if bool(send_at) == judged:
        raise LookupError("say when: a time, a delay, or --judged")
    if send_at and send_at <= now:
        raise LookupError("the moment has passed: send it yourself, or give a later time")
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in {"typing", "parked", "restored"}:
            raise LookupError(f"draft {draft.id} is {draft.state}: only an open draft can be flagged")
        target = draft.target
        if draft.kind != "mctgo" or not (target and target["session"]):
            raise LookupError(f"draft {draft.id} is not a mctgo line naming its session: tide sends only those")
        completion = complete_line(draft.text)[1]  # done at the moment, before Enter: a draft holds an intention
        events = _version(store, draft, now)
        draft.ready_digest, draft.send_at, draft.scheduler = store.digest(draft.text), send_at, "judged" if judged else ""
        draft.send_window, draft.due_reason, draft.pressed_at, draft.state, draft.reason = window, "", 0.0, "ready", ""
        draft.ready_by = by
        when = {"send_at": _now_iso(send_at)} if send_at else {"scheduler": "judged"}
        events.append(store.emit(draft, "readied", now, by=by, window_seconds=int(window),
                                 completion=completion or None, **when))
    return events


def unready(store: DraftStore, ref: str, now: float | None = None, by: str = "") -> list[dict]:
    """End a ready flag on the person's word: the draft is an ordinary draft again."""
    now = time.time() if now is None else now
    by = person(by)
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state != "ready":
            raise LookupError(f"draft {draft.id} is {draft.state}, not ready")
        return _unready(store, draft, now, "unflagged by the person", by=by)


def pane_write_guard(pane_id: str) -> int:
    """The factory's pane-write-guard (0 clear). It reads Claude Code's input box, so on a shell
    pane it answers clear even with a draft at the prompt: the digest check is what sees typing."""
    candidates = [os.environ.get("TIDE_PANE_WRITE_GUARD", ""), "/usr/lib/miadi-tide/pane-write-guard.sh",
                  str(Path(os.environ.get("MIADI_SRC", "/a/src/Miadi")) / "packages/tide/scripts/pane-write-guard.sh")]
    guard = next((c for c in candidates if c and os.access(c, os.X_OK)), "")
    if not guard:
        return 127  # no guard: hold, never press blind
    return subprocess.run([guard, pane_id, "--quiet"], capture_output=True, timeout=10).returncode


def press_enter(pane_id: str) -> None:
    _tmux("send-keys", "-t", pane_id, "Enter")


def interrupt(pane_id: str) -> None:
    """Ctrl-C at a shell prompt: bash drops the line, continuation lines included."""
    _tmux("send-keys", "-t", pane_id, "C-c")


def paste_line(pane_id: str, text: str) -> None:
    from tide_runtime.agent_restore import tmux_paste

    tmux_paste(pane_id, text)


def _shows(view: PaneView, text: str, read_screen: Callable[[str, int], str], prompt: re.Pattern[str],
           sleep: Callable[[float], None], shells: Shells | None, tries: int = 20) -> bool:
    """Whether the pane's prompt holds ``text``, read again for up to five seconds while it is drawn."""
    for _ in range(tries):
        held, exact = prompt_words(view, prompt, read_screen, shells)
        if held == text or (not exact and _same(held, text)):
            return True
        sleep(0.25)
    return False


def _complete_at_prompt(store: DraftStore, draft: Draft, now: float, *, read_screen: Callable[[str, int], str],
                        cancel: Callable[[str], None], paste: Callable[[str, str], None],
                        sleep: Callable[[float], None], prompt: re.Pattern[str], view: PaneView,
                        shells: Shells | None = None) -> tuple[str, list[str], list[dict]]:
    """Make the draft's line complete at its prompt before Enter (``complete_line``).

    The shell takes the completed line when it can (``shells``). Otherwise Ctrl-C drops the line and the
    completed one is pasted at the empty prompt. It becomes the draft's text, its next version and, when
    flagged, the text the flag holds: the session starts from a version. Returns why it could not ("" when the line is complete), what changed, and the
    events. When the completed line does not show, the typed text is put back."""
    typed = draft.text
    completed, changes = complete_line(typed, prompt)
    if not changes:
        return "", [], []
    given = shells is not None and shells.can(view) and shells.ask(view, put=completed) == completed
    if not given:
        cancel(draft.pane_id)
        if wait_for_prompt(draft.pane_id, 10.0, read_screen=read_screen, prompt=prompt, sleep=sleep) is False:
            return "the prompt did not come back empty after Ctrl-C", changes, []
        paste(draft.pane_id, completed)
    if not given and not _shows(view, completed, read_screen, prompt, sleep, shells):
        cancel(draft.pane_id)
        wait_for_prompt(draft.pane_id, 10.0, read_screen=read_screen, prompt=prompt, sleep=sleep)
        paste(draft.pane_id, typed)
        return "the completed line did not show at the prompt: the typed text was put back", changes, []
    draft.text, draft.changed_at = completed, now
    events = _version(store, draft, now)
    if draft.ready_digest:
        draft.ready_digest = store.digest(completed)
    return "", changes, events


RUNNABLE = {"typing", "parked", "restored", "ready"}
SESSION_NAME = re.compile(r"[\w.@:+-]+")  # what a draft must name for mctgo to start a session


def run(
    store: DraftStore,
    ref: str,
    *,
    by: str = "",
    agent: bool = False,
    seen: str = "",
    server_started: float | None = None,
    panes: dict[str, PaneView] | None = None,
    read_screen: Callable[[str, int], str] = capture,
    guard: Callable[[str], int] = pane_write_guard,
    press: Callable[[str], None] = press_enter,
    cancel: Callable[[str], None] = interrupt,
    paste: Callable[[str, str], None] = paste_line,
    sleep: Callable[[float], None] = time.sleep,
    now: float | None = None,
    prompt: re.Pattern[str] | None = None,
    shells: Shells | None = None,
) -> list[dict]:
    """Run a mctgo draft now: ``tide.draft.run``, Enter typed once or held with the reason.

    A person (``by``, the door that acts for them) runs any open draft: the click is the word. An
    agent (``agent``, a scheduler seat judging the moment, R3) runs only a draft the person flagged
    judged, and never while a focused terminal shows the pane. Either way the pane must run a
    shell, show the draft's text and the pane-write-guard say clear, and a line left incomplete is
    completed first (``_complete_at_prompt``). ``seen`` is the ``changed_at`` of the draft the
    person was shown: a draft changed since is refused, so Enter sends only what they saw."""
    now = time.time() if now is None else now
    by = person(by)
    started = tmux_server_started() if server_started is None else server_started
    prompt = prompt or prompt_pattern()
    events: list[dict] = []
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in RUNNABLE:
            raise LookupError(f"draft {draft.id} is {draft.state}: only an open draft runs")
        target = draft.target
        if draft.kind != "mctgo" or not (target and target["session"]):
            raise LookupError(f"draft {draft.id} is not a mctgo line naming its session: tide runs only those")
        if not SESSION_NAME.fullmatch(target["session"]):
            raise LookupError(f"draft {draft.id} names no session mctgo can start ({target['session']!r} after the team "
                              f"{target['team']!r}): read its line")
        if seen and seen != _now_iso(draft.changed_at):
            raise LookupError(f"draft {draft.id} changed since it was shown: look at it again before running it")
        if agent and not (draft.state == "ready" and draft.scheduler == "judged"):
            raise LookupError(f"draft {draft.id} is not flagged judged: an agent runs only a draft its person flagged judged")
        if draft.server_started != started:
            raise LookupError(f"draft {draft.id} belongs to an earlier tmux server: it waits for the restore")
        if panes is None:
            panes, shells = list_panes(focus_for(store, started)), shells or store.shells()

        def ran(sent: bool, **extra: object) -> dict:
            return store.emit(draft, "run", now, by=by, by_kind="agent" if agent else "person", sent=sent,
                              scheduler=draft.scheduler or None, flagged_by=draft.ready_by or None, **extra)

        expected = draft.ready_digest if draft.state == "ready" else store.digest(draft.text)
        reason = _hold_reason(draft, store, panes, read_screen, guard, prompt, expected=expected, focus=agent,
                              shells=shells)
        if reason:
            return [ran(False, reason=reason)]
        reason, changes, versioned = _complete_at_prompt(store, draft, now, read_screen=read_screen, cancel=cancel,
                                                         paste=paste, sleep=sleep, prompt=prompt,
                                                         view=panes[draft.pane_id], shells=shells)
        if reason:
            return [ran(False, reason=reason, completion=changes)]
        events += versioned
        press(draft.pane_id)
        draft.pressed_at, draft.due_reason = now, ""
        events.append(ran(True, completion=changes or None))
    return events


def due(
    store: DraftStore,
    *,
    server_started: float | None = None,
    panes: dict[str, PaneView] | None = None,
    read_screen: Callable[[str, int], str] = capture,
    guard: Callable[[str], int] = pane_write_guard,
    press: Callable[[str], None] = press_enter,
    cancel: Callable[[str], None] = interrupt,
    paste: Callable[[str, str], None] = paste_line,
    sleep: Callable[[float], None] = time.sleep,
    now: float | None = None,
    prompt: re.Pattern[str] | None = None,
    shells: Shells | None = None,
) -> list[dict]:
    """At a ready draft's ``send_at``, press Enter once, or hold and say why (R2): ``tide.draft.due``.

    A line left incomplete is completed first (``_complete_at_prompt``)."""
    now = time.time() if now is None else now
    started = tmux_server_started() if server_started is None else server_started
    prompt = prompt or prompt_pattern()
    events: list[dict] = []
    with store.locked() as drafts:
        moments = [d for d in drafts if d.state == "ready" and d.server_started == started and d.send_at
                   and d.send_at <= now and not d.pressed_at]
        if not moments:
            return []
        if panes is None:
            panes, shells = list_panes(focus_for(store, started)), shells or store.shells()
        for draft in moments:
            late = now - draft.send_at > (draft.send_window or DEFAULT_WINDOW_SECONDS)
            reason = "its window closed" if late else _hold_reason(draft, store, panes, read_screen, guard, prompt,
                                                                   shells=shells)
            changes: list[str] = []
            if not reason:
                reason, changes, versioned = _complete_at_prompt(store, draft, now, read_screen=read_screen,
                                                                 cancel=cancel, paste=paste, sleep=sleep, prompt=prompt,
                                                                 view=panes[draft.pane_id], shells=shells)
                events += versioned
            if not reason:
                press(draft.pane_id)
                draft.pressed_at = now
                events.append(store.emit(draft, "due", now, sent=True, send_at=_now_iso(draft.send_at),
                                         flagged_by=draft.ready_by or None, completion=changes or None))
                continue
            if reason != draft.due_reason or late:
                draft.due_reason = reason
                events.append(store.emit(draft, "due", now, sent=False, reason=reason, send_at=_now_iso(draft.send_at),
                                         flagged_by=draft.ready_by or None))
            if late:
                events += _unready(store, draft, now, "its window closed")
    return events


def _hold_reason(draft: Draft, store: DraftStore, panes: dict[str, PaneView],
                 read_screen: Callable[[str, int], str], guard: Callable[[str], int],
                 prompt: re.Pattern[str], *, expected: str = "", focus: bool = True,
                 shells: Shells | None = None) -> str:
    """Why Enter must not be pressed now, or "" when all three checks of R2 hold.

    ``expected`` is the digest the screen must show (the flagged text's by default). ``focus``
    off: a person ran it from a door, and a focused terminal does not hold it."""
    view = panes.get(draft.pane_id)
    if view is None:
        return "its pane is gone"
    if view.command not in SHELLS:
        return f"the pane runs {view.command}"
    text, exact = prompt_words(view, prompt, read_screen, shells)
    if not exact and _same(text, draft.text):
        text = draft.text  # the screen drops the spaces that end a row
    if text is None or store.digest(text) != (expected or draft.ready_digest):
        return "the pane does not show the flagged text" if draft.ready_digest else "the pane does not show the draft's text"
    try:
        verdict = guard(draft.pane_id)
    except (OSError, subprocess.SubprocessError):
        verdict = 127
    if verdict != 0:
        return f"the pane-write-guard did not say clear ({verdict})"
    if focus and view.in_view:
        return "a focused terminal shows the pane: the person sends it themselves"
    return ""


REOPENABLE = {"sent", "cleared", "abandoned", "withdrawn", "expired", "dismissed"}


def dismiss(store: DraftStore, ref: str, reason: str, now: float | None = None) -> dict:
    """Close a draft that is not a person's: ``tide.draft.dismissed``. ``tide drafts reopen`` undoes it."""
    now = time.time() if now is None else now
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in OPEN_STATES or draft.state == "restoring":
            raise LookupError(f"draft {draft.id} is {draft.state}, not open")
        (event,) = _close(store, draft, "dismissed", now, reason=reason)
    return event


def on_screen(draft: Draft, shells: Shells | None = None) -> tuple[float, str, str] | None:
    """The running server's pane at the draft's address when its prompt holds words now:
    ``(server started, pane id, the words)``, else None."""
    try:
        started = tmux_server_started()
        view = next((v for v in list_panes().values()
                     if (v.session, v.window, v.pane) == (draft.session, draft.window, draft.pane)), None)
        if view is None or view.command not in SHELLS:
            return None
        text, _ = prompt_words(view, prompt_pattern(), capture, shells)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return None
    return (started, view.pane_id, text) if text and text.strip() else None


def reopen(store: DraftStore, ref: str, reason: str = "", now: float | None = None, by: str = "",
           locate: Callable[[Draft], tuple[float, str, str] | None] | None = None) -> dict:
    """Undo a closure that was wrong: ``tide.draft.reopened``, with the state it had been closed as.

    The draft keeps its id, session id, labels and versions. When the pane at its address shows
    words at its prompt now (the person typed them back), it is that pane's draft again, with those
    words. Otherwise it is detached from any prompt, and ``tide drafts restore`` pastes it back at
    the pane at its address."""
    now = time.time() if now is None else now
    by = person(by)
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in REOPENABLE:
            raise LookupError(f"draft {draft.id} is {draft.state}: only a closed draft is reopened")
        if draft.started_at:
            raise LookupError(f"draft {draft.id} started session {draft.started_session_id}: it was sent")
        closed_as, closed_by = draft.state, draft.reason
        draft.state, draft.closed_at, draft.sent_event, draft.sent_at = "parked", 0.0, "", 0.0
        draft.reason = reason.strip() or "reopened by the person"
        here = locate(draft) if locate else on_screen(draft, store.shells())
        if here:
            draft.server_started, draft.pane_id, draft.text, draft.changed_at = (*here, now)
        else:
            draft.pane_id = ""  # its words are on no prompt: `tide drafts restore` pastes them back
        return store.emit(draft, "reopened", now, by=by, closed_as=closed_as, closed_reason=closed_by or None,
                          attached=bool(here))


def find(drafts: list[Draft], ref: str) -> Draft:
    """The draft an id names, or a prefix of one naming exactly one draft."""
    ref = ref.removeprefix("draft:")
    exact = [d for d in drafts if d.id == ref]
    matches = exact or ([d for d in drafts if d.id.startswith(ref)] if len(ref) >= 4 else [])
    if len(matches) != 1:
        raise LookupError(f"{'no' if not matches else 'more than one'} draft {ref}")
    return matches[0]


def withdraw(store: DraftStore, ref: str, reason: str = "", now: float | None = None, by: str = "") -> dict:
    """Close an open draft as withdrawn: ``tide.draft.withdrawn``, never typed back by a restore."""
    now = time.time() if now is None else now
    by = person(by)
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in OPEN_STATES:
            raise LookupError(f"draft {draft.id} is {draft.state}, not open")
        if draft.state == "restoring":
            raise LookupError(f"draft {draft.id} is being typed back; withdraw it once the restore is done")
        (event,) = _close(store, draft, "withdrawn", now, reason=reason.strip() or "withdrawn by the person", by=by)
    return event


def public(draft: Draft) -> dict:
    """A draft as ``tide drafts list --json`` gives it to /tide, which also shows observers: no words."""
    target = draft.target or {}

    def iso(epoch: float) -> str | None:
        return _now_iso(epoch) if epoch else None

    return {
        "id": draft.id,
        "subject": f"draft:{draft.id}",
        "state": draft.state,
        "kind": draft.kind,
        "pane": draft.address,
        "team": target.get("team") or None,
        "target_session": target.get("session") or None,
        "session_id": draft.session_id or None,
        "labels": draft_labels(draft.text, target.get("team", ""), draft.cwd) if draft.kind == "mctgo" else {},
        "completion": complete_line(draft.text)[1] if draft.kind == "mctgo" else [],
        "version": draft.version,
        "chars": len(draft.text),
        "in_view": draft.in_view,
        "reason": draft.reason or None,
        "send_at": iso(draft.send_at),
        "scheduler": draft.scheduler or None,
        "window_seconds": int(draft.send_window) if draft.state == "ready" else None,
        "opened_at": iso(draft.opened_at),
        "changed_at": iso(draft.changed_at),
        "closed_at": iso(draft.closed_at),
        "sent_at": iso(draft.sent_at),
        "started_at": iso(draft.started_at),
        "started_session": draft.started_session or None,
        "started_session_id": draft.started_session_id or None,
    }


def describe(draft: Draft, now: float | None = None) -> str:
    """One line for ``tide drafts list``: state, address, age, length, and where a mctgo draft goes."""
    now = time.time() if now is None else now
    age = int(now - (draft.changed_at or draft.opened_at))
    target = draft.target
    goes = f"  -> {target['team']} {target['session']}" if target else ""
    first = draft.text.strip().split("\n", 1)[0]
    preview = first if len(first) <= 60 else first[:57] + "..."
    return (f"{draft.state:<9} {draft.address:<44} {age:>6}s  {len(draft.text):>5} chars{goes}\n"
            f"          {draft.id}  {shlex.quote(preview) if preview else ''}")
