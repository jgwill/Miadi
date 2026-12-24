# Ref: jgwill/Miadi#714
"""Companion seats: one command opens, re-arms or archives the seat bound to an episode.

A person chooses an episode. The seat's tmux session is named from a pattern
(``episode-<N>-mia-companion``), starts in the episode vessel, launches the seat's alias,
arms its listener and receives a starter prompt built from where the episode stands.

The steps reproduce the hand-run start recorded for Episode 339 on 2026-10-03
(``~/workspace/.mino/briefs/261003-714-phase0-manual-start.md``). The three judgments that
run made by eye are mechanical here:

- "the" companion session is the exact name, matched with tmux's ``=name`` target;
- the prompt is ready when Claude Code's own record for the pane's agent says ``idle``
  (``~/.claude/sessions/<pid>.json``), never earlier, because text typed before that is lost;
- the starter prompt comes from ``episode.yaml``, the vessel's last commit and the wheel.

A seat is an entry in ``SEATS``. Mia is the default; another seat is a new entry, not a new command
(William, 2026-10-03). Orpheus, the companion for music, answers only in a further conversation
(``--conversation``): an episode's own conversation is Mia's. A conversation can also be about a composition of the
studio, the folder beside the chronicle: it is in no episode and no ceremony.

A seat opened on an episode takes its place in a ceremony (``--ceremony``, jgwill/Miadi#1197): the one named, else
the episode's root ceremony, the one its circle door opened. The root ceremony's companion is the episode's own seat,
in the vessel. In any other ceremony, and for a companion that has no seat of an episode's own, the seat is that of a
conversation in the ceremony's folder: the open one with that companion, or a new one. An episode with no root
ceremony opens no seat: the plan says so and nothing is done.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field, replace
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shlex
import socket
import subprocess
import time
from typing import Any, Callable
import urllib.error
from urllib.parse import quote
import urllib.request

import yaml

from tide_runtime.pane_agents import (
    CLAUDE_SESSIONS_DIR,
    agent_from_binding,
    bindings_path,
    claude_add_dirs,
    find_agent_pid,
    in_pane,
    process_children,
    running_agent,
)
from tide_runtime.launchers import CODE_MODE_ENV, account_model, claude_in_code_mode
from tide_runtime.secret_sanitizer import sanitize_secrets
from tide_runtime.tmux_session import validate_session_name


COMPANION_BOUNDARY = (
    "companion seat plan, dry-run by default, "
    "ACTIVE_CONTROLLER + interactive local TTY required for --run"
)
DEFAULT_CHRONICLE_ROOT = Path("/srv/miadi/episodes/miadi-chronicle")
DEFAULT_WHEEL_URL = "http://127.0.0.1:8040"
_EPISODE_DIR = re.compile(r"^\d{4}-\d{2}-\d{2}-episode-0*(\d+)(?:-|$)")
_CONVERSATION = re.compile(
    r"/ceremonies/(?P<ceremony>[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/companion/\d{10}-(?P<seat>[a-z][a-z0-9]*)$")
STUDIO = "miadi-studio"
_ABOUT_A_COMPOSITION = re.compile(
    rf"/{STUDIO}/(?P<shelf>[A-Za-z0-9][\w.-]*)/(?P<slug>[A-Za-z0-9][\w.-]*)/companion/\d{{10}}-(?P<seat>[a-z][a-z0-9]*)$")
_MCP_FAILED = re.compile(r"(\d+)\s+MCP servers?\s+failed", re.IGNORECASE)
_SHELLS = {"bash", "zsh", "sh", "fish", "dash"}

# How long each listener presence state stays true, as mia-listen.mjs writes them.
_PRESENCE_FRESH_SECONDS = {"listening": 120.0, "answering": 15 * 60.0, "answered": 120.0}


def _mia_presence_dir() -> Path:
    if os.environ.get("MIADI_MIA_COMPANION_STATE_DIR"):
        return Path(os.environ["MIADI_MIA_COMPANION_STATE_DIR"])
    state_home = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
    return Path(state_home) / "miadi-mia-companion"


def host_value(name: str) -> str:
    """A value of this host: the environment's, else the one in miadi.env, which a process started before it was set
    reads too. '' when neither has it."""
    given = os.environ.get(name, "").strip()
    if given:
        return given
    try:
        lines = (Path(os.environ.get("MIADI_ETC") or "/etc/miadi") / "miadi.env").read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError):
        return ""
    values = [line.partition("=")[2].strip() for line in lines if line.startswith(f"{name}=")]
    return values[-1].strip("\"'") if values else ""


@dataclass(frozen=True)
class CompanionSeat:
    """What a seat needs to be opened: its launcher, plugin, listener and session pattern."""

    key: str
    launcher: str  # shell alias; it exports MIADI_LAUNCH_ALIAS so `tide agents restore` can bring it back
    plugin: str
    # The slash command that arms the seat's listener, by its full name. Claude Code turns the short name (/mia-listen)
    # into the plugin's command only once its suggestion list has loaded: typed at the first "idle" of a new seat it
    # answered "Unknown command: /mia-listen", and the companion never listened (jgwill/Miadi#1197).
    listener: str
    session_pattern: str  # formatted with number= and seat=
    presence_dir: Callable[[], Path]  # where the listener writes "<Episode.presence_key>.listening.json"
    conversation_only: bool = False  # never the seat of an episode's own conversation
    # The host value that says the companion's own node on the medicine wheel, MIADI_<COMPANION>_PERSON (the kit's
    # scripts/companions.mjs, ``person``). Mia signs with her own account and has none. While the host names none,
    # the companion takes no participation in a ceremony, and is never written there as another agent.
    person_env: str = ""

    @property
    def on_the_wheel(self) -> bool:
        return not self.person_env or bool(host_value(self.person_env))

    def session_name(self, number: int | None, conversation: str = "", composition: str = "") -> str:
        """The episode's seat, or the seat of a further conversation in it or about a composition, named with its stamp."""
        stamp = conversation.partition("-")[0]
        if composition:
            # A dot in a tmux name would be read as a pane.
            name = f"composition-{re.sub(r'[^A-Za-z0-9_-]+', '-', composition)}-{stamp}-{self.key}-companion"
        else:
            name = self.session_pattern.format(number=f"{number}-{stamp}" if stamp else number, seat=self.key)
        validate_session_name(name)
        return name

    def to_dict(self) -> dict[str, Any]:
        return {
            "key": self.key,
            "launcher": self.launcher,
            "plugin": self.plugin,
            "listener": self.listener,
            "session_pattern": self.session_pattern,
            "on_the_wheel": self.on_the_wheel,
        }


SEATS: dict[str, CompanionSeat] = {
    "mia": CompanionSeat(
        key="mia",
        launcher="miacompanionyolo",
        plugin="mia-episode-companion",
        listener="/mia-episode-companion:mia-listen",
        session_pattern="episode-{number}-{seat}-companion",
        presence_dir=_mia_presence_dir,
    ),
    # The same listener and state as Mia's, in another plugin (jgwill/miadi-orchestration-kit, scripts/companions.mjs).
    "orpheus": CompanionSeat(
        key="orpheus",
        launcher="orpheuscompanionyolo",
        plugin="orpheus-companion",
        listener="/orpheus-companion:orpheus-listen",
        session_pattern="episode-{number}-{seat}-companion",
        presence_dir=_mia_presence_dir,
        conversation_only=True,
        person_env="MIADI_ORPHEUS_PERSON",
    ),
}
DEFAULT_SEAT = "mia"


# ---------------------------------------------------------------------------
# episode
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Episode:
    number: int | None  # none for a composition
    folder: str
    path: str
    title: str
    goal: str
    references: list[str] = field(default_factory=list)
    # A further conversation in the episode (``--conversation``): ``path`` is then its folder, where its seat runs.
    conversation: str = ""
    ceremony: str = ""
    person: str = ""
    # ``<shelf>/<slug>`` when the conversation is about a composition; ``folder`` is then its path from the studio.
    composition: str = ""
    # The conversation is not written yet: opening its seat writes its conversation.json first.
    starts: bool = False

    @property
    def presence_key(self) -> str:
        """The name mia-listen.mjs gives this place's state files."""
        if self.composition:
            return ".".join(["composition", *self.composition.split("/"), self.conversation])
        return f"{self.ceremony}.{self.conversation}" if self.conversation else self.folder


def chronicle_root() -> Path:
    return Path(os.environ.get("MIADI_CHRONICLE_ROOT") or DEFAULT_CHRONICLE_ROOT)


def _episode_number(ref: str) -> int | None:
    match = re.fullmatch(r"(?:ep(?:isode)?-?)?0*(\d+)", ref.strip(), re.IGNORECASE)
    return int(match.group(1)) if match else None


def resolve_episode(ref: str, root: Path | None = None) -> Episode:
    """The one episode vessel with an ``episode.yaml`` that ``ref`` names (number, folder or path)."""
    root = root or chronicle_root()
    candidate = Path(ref).expanduser()
    if candidate.is_absolute() or "/" in ref:
        folders = [candidate.resolve()] if (candidate / "episode.yaml").is_file() else []
        if not folders:
            raise ValueError(f"no episode.yaml in {candidate}")
    else:
        number = _episode_number(ref)
        if number is None:
            match = _EPISODE_DIR.match(ref)
            number = int(match.group(1)) if match else None
        if number is None:
            raise ValueError(f"not an episode number or folder: {ref!r}")
        try:
            entries = sorted(root.iterdir())
        except OSError as exc:
            raise ValueError(f"cannot read the chronicle at {root}: {exc}") from exc
        folders = []
        for entry in entries:
            match = _EPISODE_DIR.match(entry.name)
            if match and int(match.group(1)) == number and (entry / "episode.yaml").is_file():
                folders.append(entry)
        if not folders:
            raise ValueError(f"no episode {number} with an episode.yaml under {root}")
        if len(folders) > 1:
            names = ", ".join(folder.name for folder in folders)
            raise ValueError(f"episode {number} is ambiguous: {names}")
    folder = folders[0]
    try:
        manifest = yaml.safe_load((folder / "episode.yaml").read_text()) or {}
    except (OSError, yaml.YAMLError):
        manifest = {}
    match = _EPISODE_DIR.match(folder.name)
    number = int(manifest.get("number") or (match.group(1) if match else 0))
    references = manifest.get("references") or []
    return Episode(
        number=number,
        folder=folder.name,
        path=str(folder),
        title=str(manifest.get("title") or folder.name),
        goal=str(manifest.get("goal") or ""),
        references=[str(item) for item in references] if isinstance(references, list) else [],
    )


def resolve_conversation(ref: str, seat: CompanionSeat, root: Path | None = None) -> Episode:
    """A further conversation with a companion: another person's in an episode, in a ceremony of its own, or one
    about a composition, which is in no episode.

    ``ref`` is its folder, as a path or under the chronicle root:
    ``<episode>/ceremonies/<ceremony>/companion/<yymmddHHMM>-<seat>``, holding the ``conversation.json`` the phone
    page wrote (jgwill/miadi-orchestration-kit, scripts/companion-place.mjs). About a composition it is
    ``miadi-studio/<shelf>/<slug>/companion/<yymmddHHMM>-<seat>``, in the studio beside the chronicle root."""
    given = Path(ref).expanduser()
    base = root or chronicle_root()
    if given.parts[:1] == (STUDIO,):
        base = base.parent
    folder = (given if given.is_absolute() else base / given).resolve()
    match = _CONVERSATION.search(str(folder)) or _ABOUT_A_COMPOSITION.search(str(folder))
    if not match:
        raise ValueError(f"not a conversation's folder: {ref!r}")
    if match["seat"] != seat.key:
        raise ValueError(f"{folder.name} is a conversation with {match['seat']}, not with {seat.key}")
    try:
        record = json.loads((folder / "conversation.json").read_text())
    except (OSError, ValueError) as exc:
        raise ValueError(f"no conversation.json to read in {folder}") from exc
    people = record.get("people") if isinstance(record, dict) else None
    names = [str(one["name"]) for one in people or [] if isinstance(one, dict) and one.get("name")]
    if match.re is _ABOUT_A_COMPOSITION:
        piece = folder.parents[1]
        try:
            manifest = json.loads((piece / "composition.json").read_text())
        except (OSError, ValueError) as exc:
            raise ValueError(f"no composition.json to read in {piece}") from exc
        title = manifest.get("title") if isinstance(manifest, dict) else ""
        composition = f"{match['shelf']}/{match['slug']}"
        return Episode(number=None, folder=f"{STUDIO}/{composition}", path=str(folder), title=str(title or match["slug"]),
                       goal="", conversation=folder.name, person=", ".join(names), composition=composition)
    return replace(resolve_episode(str(folder.parents[3])), path=str(folder), conversation=folder.name,
                   ceremony=match["ceremony"], person=", ".join(names))


# ---------------------------------------------------------------------------
# the ceremony a seat takes its place in (jgwill/Miadi#1197)
# ---------------------------------------------------------------------------

_CEREMONY_ID = re.compile(r"^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$")
_CIRCLE_DOOR = re.compile(r"/api/chronicle/episodes/[^/\s]+/circle$")
_OPENED = re.compile(r"^\*\*Opened:\*\*\s+(?P<at>\S+)(?:.*?\sthrough\s+(?P<through>\S+))?\s*$", re.MULTILINE)
_NOTE_CIRCLE = re.compile(r"^\*\*Circle:\*\*.*?(circle:\d+:[A-Za-z0-9]+)", re.MULTILINE)


@dataclass(frozen=True)
class Ceremony:
    """The ceremony a seat takes its place in."""

    id: str
    root: bool = False  # the episode's root ceremony
    named: bool = False  # named by whoever opens the seat; else the seat is routed to the root ceremony
    circle: str = ""


class NoRootCeremony(ValueError):
    """The episode has no root ceremony, so a seat opened on it has no place to take."""


def _wheel_ceremonies(folder: str) -> list[dict[str, Any]] | None:
    """The wheel's ceremonies of an episode, or None when the wheel does not answer."""
    base = (os.environ.get("MIADI_CHRONICLE_MW_URL") or DEFAULT_WHEEL_URL).rstrip("/")
    try:
        with urllib.request.urlopen(f"{base}/api/ceremonies?episode_path={quote(folder)}", timeout=8) as response:
            answer = json.loads(response.read())
    except (OSError, ValueError):
        return None
    found = answer.get("ceremonies") if isinstance(answer, dict) else answer
    return [one for one in found if isinstance(one, dict)] if isinstance(found, list) else None


def _ceremony_notes(episode: Episode) -> list[dict[str, str]]:
    """What each ceremony's notes.md in the vessel says of its opening: id, at, through, circle."""
    try:
        folders = [entry for entry in (Path(episode.path) / "ceremonies").iterdir() if _CEREMONY_ID.match(entry.name)]
    except OSError:
        return []
    notes = []
    for entry in folders:
        try:
            text = (entry / "notes.md").read_text(errors="replace")
        except OSError:
            text = ""
        opened, circle = _OPENED.search(text), _NOTE_CIRCLE.search(text)
        notes.append({"id": entry.name, "at": opened["at"] if opened else "",
                      "through": (opened["through"] or "") if opened else "", "circle": circle[1] if circle else ""})
    return notes


def root_ceremony(episode: Episode, *,
                  wheel_ceremonies: Callable[[str], list[dict[str, Any]] | None] | None = None) -> Ceremony:
    """The episode's root ceremony: the one its circle door opened, as its notes.md in the vessel says, else as the
    wheel says. Raises ``NoRootCeremony`` with the reason when there is none."""
    opened = sorted((note for note in _ceremony_notes(episode) if _CIRCLE_DOOR.search(note["through"])),
                    key=lambda note: note["at"])
    if opened:  # the circle door opens another only once the one before is closed, so the latest is the root
        return Ceremony(id=opened[-1]["id"], root=True, circle=opened[-1]["circle"])
    listed = (wheel_ceremonies or _wheel_ceremonies)(episode.folder)
    if listed is None:
        raise NoRootCeremony(f"no ceremony in Episode {episode.number}'s folder is its root ceremony, "
                             "and the medicine wheel did not answer")
    door = f"/api/chronicle/episodes/{episode.folder}/circle"
    found = sorted((one for one in listed if str(one.get("source") or "").endswith(door) and one.get("id")),
                   key=lambda one: str(one.get("timestamp") or ""))
    if not found:
        raise NoRootCeremony(f"Episode {episode.number} has no root ceremony. It gets one when its Root Circle is "
                             "opened, in the episode's room")
    return Ceremony(id=str(found[-1]["id"]), root=True, circle=str(found[-1].get("circle_id") or ""))


def resolve_ceremony(episode: Episode, ref: str | None, *,
                     wheel_ceremonies: Callable[[str], list[dict[str, Any]] | None] | None = None) -> Ceremony:
    """The ceremony ``ref`` names in this episode, else its root ceremony."""
    if not ref:
        return root_ceremony(episode, wheel_ceremonies=wheel_ceremonies)
    given = re.sub(r"^miadi-ceremony:(?://)?", "", ref.strip())
    if not _CEREMONY_ID.match(given):
        raise ValueError(f"not a ceremony's id: {ref!r}")
    note = next((one for one in _ceremony_notes(episode) if one["id"] == given), None)
    if note is None:
        listed = (wheel_ceremonies or _wheel_ceremonies)(episode.folder)
        held = next((one for one in listed or [] if one.get("id") == given), None)
        if held is None:
            why = "and the medicine wheel did not answer" if listed is None else "in its folder or on the medicine wheel"
            raise ValueError(f"no ceremony {given} in Episode {episode.number}, {why}")
        note = {"id": given, "circle": str(held.get("circle_id") or "")}
    try:
        root = root_ceremony(episode, wheel_ceremonies=wheel_ceremonies).id == given
    except NoRootCeremony:
        root = False
    return Ceremony(id=given, root=root, named=True, circle=note["circle"])


def _open_conversations(episode: Episode, ceremony: str, seat: CompanionSeat) -> list[tuple[str, list[str]]]:
    """The folders of the ceremony's open conversations with this companion, oldest first, and who talks in each."""
    held = Path(episode.path) / "ceremonies" / ceremony / "companion"
    found = []
    for record_path in sorted(held.glob(f"*-{seat.key}/conversation.json")):
        try:
            record = json.loads(record_path.read_text())
        except (OSError, ValueError):
            continue
        if not isinstance(record, dict) or record.get("closed_at") or not _CONVERSATION.search(str(record_path.parent)):
            continue
        names = [str(one["name"]) for one in record.get("people") or [] if isinstance(one, dict) and one.get("name")]
        found.append((str(record_path.parent), names))
    return found


def _person_name(person: str | None) -> str:
    return " ".join((person or "").split())[:60]


def place_in_ceremony(episode: Episode, seat: CompanionSeat, ceremony: Ceremony, *, person: str | None = None,
                      now: datetime | None = None) -> Episode:
    """Where a seat that takes its place in this ceremony runs.

    The root ceremony's companion is the episode's own seat. Any other ceremony holds conversations, each in a folder
    of its own: the person's open one with this companion, the latest one when no person is named, or a new one."""
    who = _person_name(person)
    if ceremony.root and not seat.conversation_only:
        return replace(episode, ceremony=ceremony.id, person=who)
    held = [folder for folder, names in _open_conversations(episode, ceremony.id, seat)
            if not who or who.casefold() in (name.casefold() for name in names)]
    if held:
        return resolve_conversation(held[-1], seat)
    if not who:
        raise ValueError(f"no conversation with {seat.key} is open in ceremony {ceremony.id}: "
                         "name who talks in a new one with --person")
    conversation = f"{(now or datetime.now()).strftime('%y%m%d%H%M')}-{seat.key}"
    path = Path(episode.path) / "ceremonies" / ceremony.id / "companion" / conversation
    return replace(episode, path=str(path), conversation=conversation, ceremony=ceremony.id, person=who, starts=True)


def write_conversation(episode: Episode, seat: CompanionSeat, *, now: datetime | None = None) -> Path:
    """Write the ``conversation.json`` of a conversation this seat starts, as the phone page writes it
    (jgwill/miadi-orchestration-kit, scripts/companion-place.mjs ``createConversation``)."""
    folder = Path(episode.path)
    record = folder / "conversation.json"
    folder.mkdir(parents=True, exist_ok=True)
    at = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat(timespec="milliseconds")
    with record.open("x") as handle:  # never over a conversation that is there
        json.dump({
            "schema": "miadi.companion-conversation.v1",
            "id": episode.conversation,
            "companion": seat.key,
            "room": {"kind": "episode", "episode": episode.folder, "ceremony": episode.ceremony},
            "people": [{"name": episode.person}],
            "at": at.replace("+00:00", "Z"),
            "host": socket.gethostname(),
        }, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    return record


def _last_commit(path: str) -> str:
    try:
        result = subprocess.run(
            ["git", "-C", path, "log", "-1", "--format=%h %cs %s", "--", "."],
            capture_output=True, text=True, timeout=10,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return result.stdout.strip() if result.returncode == 0 else ""


def _wheel_state(folder: str) -> str:
    base = (os.environ.get("MIADI_CHRONICLE_MW_URL") or DEFAULT_WHEEL_URL).rstrip("/")
    url = f"{base}/api/nodes/chronicle:{folder}"
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            return "registered" if response.status == 200 else f"HTTP {response.status}"
    except urllib.error.HTTPError as exc:
        return "not registered" if exc.code == 404 else f"HTTP {exc.code}"
    except (OSError, ValueError):
        return f"unreachable at {base}"


def build_starter_prompt(
    episode: Episode,
    seat: CompanionSeat,
    *,
    last_commit: str,
    wheel: str,
    brief: Path | None = None,
) -> str:
    """One line, so that typing it into the pane submits it once."""
    if episode.composition:
        listener = episode.person or "the person"
        whose = f"{episode.person}'s" if episode.person else "a"
        parts = [
            f"tide opened this {seat.key} companion seat for {whose} conversation about the composition "
            f"\"{episode.title}\" ({episode.composition}).",
            f"Its folder, where its takes land: {episode.path}. The composition is at {Path(episode.path).parents[1]}: "
            "read its composition.json, and write nothing in it unless you are asked to.",
            f"Last commit here: {last_commit or 'none'}.",
            *([f"Read {brief} whole first; it says why you are opened."] if brief is not None else []),
            f"Tell {listener} in two lines what you see in the piece and that you are listening.",
        ]
        return " ".join(" ".join(part.split()) for part in parts)
    whose = ""
    if episode.conversation:
        whose = f"{episode.person}'s conversation in " if episode.person else "a further conversation in "
    parts = [f"tide opened this {seat.key} companion seat for {whose}Episode {episode.number}: {episode.title}."]
    if episode.conversation:
        parts.append(f"Its folder, where its takes land: {episode.path}. Ceremony: {episode.ceremony}. "
                     "The episode's other conversations are their people's own: do not repeat them here.")
    else:
        parts.append(f"Vessel: {episode.path}.")
        if episode.ceremony:
            parts.append(f"You take part in its root ceremony, {episode.ceremony}.")
    if episode.goal:
        parts.append(f"Goal: {episode.goal.strip().rstrip('.')}.")
    if episode.references:
        parts.append(f"References: {', '.join(episode.references)}.")
    parts.append(f"Last vessel commit: {last_commit or 'none'}.")
    parts.append(f"Wheel: {wheel}.")
    if brief is not None:
        parts.append(f"Read {brief} whole first; it says why you are opened.")
    listener = episode.person or ("the person" if episode.conversation else "William")
    parts.append(f"Read where the episode stands, then tell {listener} in two lines what you see and that you are listening.")
    # Last and bare, so a terminal that opens miadi-chronicle: addresses sees no trailing period.
    parts.append(f"Address: miadi-chronicle://{episode.number}")
    return " ".join(" ".join(part.split()) for part in parts)


# ---------------------------------------------------------------------------
# tmux and the agent in a pane
# ---------------------------------------------------------------------------


class Tmux:
    """The tmux calls this module makes. Exact-name targets (``=name``) throughout."""

    def _run(self, *args: str, timeout: float = 10.0) -> subprocess.CompletedProcess:
        return subprocess.run(["tmux", *args], capture_output=True, text=True, timeout=timeout)

    def exists(self, name: str) -> bool:
        try:
            return self._run("has-session", "-t", f"={name}", timeout=5).returncode == 0
        except (OSError, subprocess.TimeoutExpired):
            return False

    def first_pane(self, name: str) -> dict[str, Any] | None:
        fmt = "#{pane_id}\t#{pane_pid}\t#{pane_current_command}\t#{window_index}\t#{pane_index}"
        try:
            result = self._run("list-panes", "-s", "-t", f"={name}", "-F", fmt, timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            return None
        for line in result.stdout.splitlines():
            parts = line.split("\t")
            if len(parts) == 5:
                return {"pane_id": parts[0], "pane_pid": int(parts[1] or 0), "command": parts[2],
                        "window": int(parts[3] or 0), "pane": int(parts[4] or 0)}
        return None

    def check(self, *args: str) -> None:
        result = self._run(*args)
        if result.returncode != 0:
            raise RuntimeError(f"tmux {args[0]} failed: {result.stderr.strip()}")

    def capture(self, pane_id: str, lines: int = 40) -> str:
        try:
            result = self._run("capture-pane", "-p", "-t", pane_id, "-S", f"-{lines}", timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            return ""
        return sanitize_secrets(result.stdout)


def pane_agent(pane_pid: int, sessions_dir: Path = CLAUDE_SESSIONS_DIR) -> dict | None:
    """The running agent in a pane, with Claude Code's own ``status`` (idle or busy)."""
    pid = find_agent_pid(pane_pid, process_children(), sessions_dir)
    return running_agent(pid, sessions_dir) if pid is not None else None


def last_agent_in_pane(session: str, window: int, pane: int) -> dict | None:
    """The agent a pane held, from its last binding line, when none runs in it now."""
    from tide_runtime.agent_restore import tmux_server
    from tide_runtime.pane_agents import PaneAgentResolver

    try:
        socket_path, started = tmux_server()
    except Exception:
        return None
    return PaneAgentResolver(socket_path, started).agent_for(0, session, window, pane)


def _ran_in(record: dict, folder: str) -> bool:
    """Whether a binding line or a pane's last agent was in the seat's folder. One that names no folder counts."""
    cwd = str(record.get("cwd") or "")
    return not cwd or os.path.realpath(cwd) == os.path.realpath(folder)


def _readable_file(path: Path) -> bool:
    """Whether this account can read the file. The transcript of a seat that ran in another account is in that
    account's home, where even asking whether it exists is refused (jgwill/miadi-orchestration-kit#291)."""
    try:
        return path.is_file() and os.access(path, os.R_OK)
    except OSError:
        return False


def last_seat_agent(session: str, folder: str, *, path: Path | None = None, home: Path | None = None,
                    elsewhere: Callable[[str], int | None] | None = None) -> dict | None:
    """The agent the seat's tmux session last held, on whichever tmux server and in whichever window, from its
    last binding line. None when Claude Code no longer keeps its transcript under ``folder``, where
    ``--resume`` looks for it, or when the session runs somewhere else now (a seat renamed by --archive).

    On 2026-12-15 Episode 590's companion was gone: a restore had left it out, its person silent for over a
    week, and its shell was then closed. A seat opened for the take that followed would have begun with nothing
    it had known.

    A line from another folder is not the seat's. On 2026-12-16 the reader of the session inventory, started as
    Orpheus's seat closed, had written one for that pane, and the next take resumed the reader in the seat's place."""
    needle = f'"{session}"'.encode()
    last: dict | None = None
    try:
        with (path or bindings_path()).open("rb") as handle:
            for raw in handle:
                if needle not in raw:
                    continue
                try:
                    record = json.loads(raw)
                except ValueError:
                    continue
                tmux = record.get("tmux") if isinstance(record, dict) else None
                if (isinstance(tmux, dict) and tmux.get("session") == session and record.get("session_id")
                        and str(record.get("agent") or "claude") == "claude" and _ran_in(record, folder)):
                    last = record
    except OSError:
        return None
    if last is None:
        return None
    session_id = str(last["session_id"])
    # The line names the transcript. Claude Code shortens the name of a long folder's project, as a conversation's.
    transcript = Path(str(last.get("transcript_path") or ""))
    if transcript.name != f"{session_id}.jsonl" or not _readable_file(transcript):
        project = re.sub(r"[^a-zA-Z0-9]", "-", os.path.realpath(folder))
        transcript = (home or Path.home()) / ".claude" / "projects" / project / f"{session_id}.jsonl"
    if not transcript.is_file():
        return None
    if elsewhere is None:
        from tide_runtime.agent_open import running_elsewhere as elsewhere  # agent_open imports this module
    if elsewhere(session_id):
        return None
    return {**agent_from_binding(last), "transcript_path": str(transcript),
            "argv": [str(arg) for arg in last.get("argv") or []]}


def _model_of(argv: list[str]) -> str | None:
    """The model a seat was started on, when this account still runs it and the launcher accepts its id."""
    for at, arg in enumerate(argv):
        value = arg.partition("=")[2] if arg.startswith("--model=") else (
            argv[at + 1] if arg == "--model" and at + 1 < len(argv) else "")
        if value and _MODEL_ID.match(value) and account_model(value) == value:
            return value
    return None


def _shell_prompt(pane_id: str) -> bool | None:
    """``wait_for_prompt``: False when the shell's prompt holds someone's unsent words."""
    from tide_runtime.pane_drafts import wait_for_prompt

    return wait_for_prompt(pane_id, 30.0)


def listener_presence(seat: CompanionSeat, episode: Episode, pane_pid: int | None,
                      now: float | None = None) -> dict[str, Any]:
    """Whether a listener is armed on this episode, and whether it runs in this seat's pane."""
    path = seat.presence_dir() / f"{episode.presence_key}.listening.json"
    try:
        beat = json.loads(path.read_text())
    except (OSError, ValueError):
        return {"state": "no"}
    state = str(beat.get("state") or "")
    fresh = _PRESENCE_FRESH_SECONDS.get(state)
    try:
        at = datetime.fromisoformat(str(beat.get("at")).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return {"state": "no"}
    if fresh is None or (now or time.time()) - at > fresh:
        return {"state": "no"}
    pid = beat.get("pid")
    if state == "listening":
        if not isinstance(pid, int) or not Path(f"/proc/{pid}").exists():
            return {"state": "no"}
        if pane_pid and not in_pane(pid, pane_pid, process_children()):
            return {"state": "elsewhere", "pid": pid}
    return {"state": state, "pid": pid}


# ---------------------------------------------------------------------------
# the plan
# ---------------------------------------------------------------------------

CREATE = "create"
CREATE_RESUMED = "create: resume the seat's last session"
ARCHIVE_CREATE = "archive-then-create"
REARM_LISTENING = "re-arm: already listening"
REARM_ELSEWHERE = "re-arm: another seat listens on this episode"
REARM_LISTENER = "re-arm: start listener"
REARM_RELAUNCH = "re-arm: relaunch with --resume"
REARM_LAUNCH = "re-arm: launch in the existing shell"
REARM_BUSY = "re-arm: pane runs something else"
ARCHIVE_REFUSED = "archive refused: the seat still listens"
NO_ROOT_CEREMONY = "refused: the episode has no root ceremony"
REFUSALS = (REARM_ELSEWHERE, REARM_BUSY, ARCHIVE_REFUSED, NO_ROOT_CEREMONY)


@dataclass
class CompanionPlan:
    seat: CompanionSeat
    episode: Episode
    session: str
    state: str
    launch: str
    starter_prompt: str
    pane: dict[str, Any] | None = None
    agent: dict[str, Any] | None = None
    listener: dict[str, Any] = field(default_factory=dict)
    archive_name: str | None = None
    commands: list[str] = field(default_factory=list)
    source_command: str = ""
    boundary: str = COMPANION_BOUNDARY
    ceremony: Ceremony | None = None  # the ceremony the seat takes its place in
    refusal: str = ""  # why the plan does nothing, where its state alone does not say it

    @property
    def acts(self) -> bool:
        return self.state not in (REARM_LISTENING, *REFUSALS)

    @property
    def refused(self) -> bool:
        return self.state in REFUSALS

    @property
    def participation(self) -> dict[str, Any] | None:
        """Whether the seat is written among the ceremony's participants, as companion and in its own name."""
        if self.ceremony is None:
            return None
        name = self.seat.key.capitalize()
        if self.seat.on_the_wheel:
            # ``as`` is said for a companion that is another agent than the account its seat runs in.
            return {"held": True, "as": name} if self.seat.person_env else {"held": True}
        return {"held": False, "why": f"{name} has no node on the medicine wheel, so it takes no participation in the "
                                      f"ceremony. It is never written there as another agent. What is said is kept in "
                                      f"the ceremony's folder, under {name}'s own name."}

    def to_dict(self) -> dict[str, Any]:
        agent = None
        if self.agent:
            agent = {key: self.agent.get(key) for key in
                     ("state", "status", "session_id", "name", "launch_alias", "pid")}
        return {
            "seat": self.seat.to_dict(),
            "episode": asdict(self.episode),
            "session": self.session,
            "state": self.state,
            "launch": self.launch,
            "pane": self.pane,
            "agent": agent,
            "listener": self.listener,
            "archive_name": self.archive_name,
            "commands": self.commands,
            "starter_prompt": self.starter_prompt,
            "source_command": self.source_command,
            "boundary": self.boundary,
            "ceremony": asdict(self.ceremony) if self.ceremony else None,
            "participation": self.participation,
            "refusal": self.refusal,
        }


def archive_name_for(session: str, now: datetime | None = None) -> str:
    stamp = (now or datetime.now()).strftime("%y%m%d%H%M")
    return f"{session}-arch-{stamp}"


# Code Mode: Claude Code works with its tools through code. It is exported for the seat's agent
# alone and unset after it exits, as `mct new --env` does (jgwill/Miadi#1082). CODE_MODE_ENV is
# in launchers, where a restore reads it too.
# A model id the launcher passes to Claude Code: written on a command line a shell runs, so a
# pattern and never free text (the cockpit offers a fixed list, lib/tide-team-session.ts).
_MODEL_ID = re.compile(r"^claude-[a-z0-9]+(?:-[a-z0-9]+)*$")


def validate_model(model: str | None) -> str | None:
    if model is None or model == "":
        return None
    if not _MODEL_ID.match(model):
        raise ValueError(f"not a model id: {model!r} (claude-<family>-<version>, e.g. claude-fable-5-2)")
    return model


# The ceremony a launch names, read by the companion plugin's SessionStart hook (the kit's
# scripts/companion-participation.mjs). A seat with none named finds its place itself: its conversation's
# ceremony, else the episode's root ceremony.
CEREMONY_ENV = "MIADI_MIA_COMPANION_CEREMONY"


def launch_line(seat: CompanionSeat, session: str, add_dirs: list[Path] | None = None,
                resume: str | None = None, *, model: str | None = None, code_mode: bool = False,
                ceremony: str = "") -> str:
    words = [seat.launcher]
    if resume:
        words += ["--resume", resume]
    words += ["-n", session]
    if validate_model(model):
        words += ["--model", model]  # type: ignore[list-item]
    for directory in add_dirs or []:
        words += ["--add-dir", str(directory)]
    line = shlex.join(words)
    if ceremony and not _CEREMONY_ID.match(ceremony):
        raise ValueError(f"not a ceremony's id: {ceremony!r}")
    # The alias stays the command's first word, so bash expands it; the variables go with the agent alone.
    for name, value in ((CODE_MODE_ENV, "1" if code_mode else ""), (CEREMONY_ENV, ceremony)):
        if value:
            line = f"export {name}={value}; {line}; unset {name}"
    return line


def pane_command(launch: str) -> str:
    """The pane keeps a shell after the agent exits, so its last screen and resume line stay."""
    return f"bash -ic {shlex.quote(launch + '; exec bash -i')}"


def build_companion_plan(
    episode: Episode,
    seat: CompanionSeat,
    *,
    add_dirs: list[Path] | None = None,
    brief: Path | None = None,
    archive: bool = False,
    source_command: str = "",
    model: str | None = None,
    code_mode: bool = False,
    ceremony: Ceremony | None = None,
    tmux: Tmux | None = None,
    agent_of: Callable[[int], dict | None] | None = None,
    last_agent: Callable[[str, int, int], dict | None] | None = None,
    last_seat: Callable[[str, str], dict | None] | None = None,
    presence: Callable[..., dict[str, Any]] | None = None,
    last_commit: Callable[[str], str] | None = None,
    wheel: Callable[[str], str] | None = None,
    now: datetime | None = None,
) -> CompanionPlan:
    """Decide what opening this seat means right now. Reads only; changes nothing."""
    tmux = tmux or Tmux()
    agent_of = agent_of or pane_agent
    last_agent = last_agent or last_agent_in_pane
    presence = presence or listener_presence
    session = seat.session_name(episode.number, episode.conversation, episode.composition)
    # A conversation's folder names its ceremony already; the episode's own seat is told the one named for it.
    named = ceremony.id if ceremony and ceremony.named and not episode.conversation else ""
    launch = launch_line(seat, session, add_dirs, model=model, code_mode=code_mode, ceremony=named)
    starter = build_starter_prompt(
        episode, seat, brief=brief,
        last_commit=(last_commit or _last_commit)(episode.path),
        # A composition has no node of its own on the wheel.
        wheel="" if episode.composition else (wheel or _wheel_state)(episode.folder),
    )
    plan = CompanionPlan(seat=seat, episode=episode, session=session, state=CREATE,
                         launch=launch, starter_prompt=starter, source_command=source_command, ceremony=ceremony)
    create = [
        *([f"write {episode.path}/conversation.json: {episode.person} talks with {seat.key}"] if episode.starts else []),
        f"tmux new-session -d -s {session} -c {shlex.quote(episode.path)} {shlex.quote(pane_command(launch))}",
        f"wait until {seat.key}'s agent in {session} is idle",
        f"type {seat.listener} + Enter, wait until idle",
        "type the starter prompt + Enter, read the pane back",
    ]

    def known() -> dict | None:
        # The companion that already knows the episode. A brief opens a new one: it is written for a seat
        # that knows nothing. So does --archive.
        return (last_seat or last_seat_agent)(session, episode.path) if not archive and brief is None else None

    def resumed(previous: dict) -> str:
        # As it ran before: on its model, with its directories, in Code Mode (Claude Code refuses to resume
        # such a session without it).
        argv = previous.get("argv") or []
        dirs = add_dirs or [Path(path) for path in claude_add_dirs(argv) if Path(path).is_dir()]
        return launch_line(seat, session, dirs, resume=previous["session_id"], model=model or _model_of(argv),
                           code_mode=code_mode or claude_in_code_mode(previous), ceremony=named)

    if not tmux.exists(session):
        previous = known()
        if previous:
            plan.agent = previous
            plan.state = CREATE_RESUMED
            plan.launch = resumed(previous)
            create[0] = (f"tmux new-session -d -s {session} -c {shlex.quote(episode.path)} "
                         f"{shlex.quote(pane_command(plan.launch))}")
            plan.commands = create[:3]
            return plan
        plan.commands = create
        return plan

    pane = tmux.first_pane(session)
    plan.pane = pane
    agent = agent_of(pane["pane_pid"]) if pane else None
    if archive:
        if agent:
            plan.agent = agent
            plan.listener = presence(seat, episode, pane["pane_pid"])
            if plan.listener.get("state") in ("listening", "answering", "answered"):
                # Renaming would leave this listener running beside the new seat's: two seats
                # answering the same takes. The seat closes on its owner's word, with /exit.
                plan.state = ARCHIVE_REFUSED
                return plan
        plan.state = ARCHIVE_CREATE
        plan.archive_name = archive_name_for(session, now)
        plan.commands = [
            f"tmux rename-session -t ={session} {plan.archive_name}",
            f"mark tide's session row {session!r} archived",
            *create,
        ]
        return plan

    if agent:
        plan.agent = agent
        plan.listener = presence(seat, episode, pane["pane_pid"])
        state = plan.listener.get("state")
        if state in ("listening", "answering", "answered"):
            plan.state = REARM_LISTENING
        elif state == "elsewhere":
            plan.state = REARM_ELSEWHERE
        else:
            plan.state = REARM_LISTENER
            plan.commands = [
                f"wait until the agent in {pane['pane_id']} is idle",
                f"type {seat.listener} + Enter, wait until idle",
            ]
        return plan

    if not pane or pane["command"] not in _SHELLS:
        plan.state = REARM_BUSY
        return plan

    # A shell tmux brought back after a reboot has no binding line on this server: the seat's last one tells.
    previous = last_agent(session, pane["window"], pane["pane"])
    if not (previous and previous.get("session_id") and _ran_in(previous, episode.path)):
        previous = known()
    if previous and previous.get("session_id"):
        plan.agent = previous
        plan.state = REARM_RELAUNCH
        plan.launch = resumed(previous)
        plan.commands = [
            f"type {plan.launch} + Enter into {pane['pane_id']}",
            f"wait until {seat.key}'s agent is idle",
            f"type {seat.listener} + Enter, wait until idle",
        ]
        return plan

    plan.state = REARM_LAUNCH
    plan.commands = [
        f"type {launch} + Enter into {pane['pane_id']}",
        f"wait until {seat.key}'s agent is idle",
        f"type {seat.listener} + Enter, wait until idle",
        "type the starter prompt + Enter, read the pane back",
    ]
    return plan


def refuse_without_ceremony(plan: CompanionPlan, why: str) -> CompanionPlan:
    """An episode with no root ceremony opens no seat. A plan that would do nothing stays as it is: a companion
    that already listens there is said to be there."""
    if plan.acts:
        plan.state, plan.refusal, plan.commands = NO_ROOT_CEREMONY, why, []
    return plan


def format_companion_plan(plan: CompanionPlan) -> str:
    lines = [
        "Tide Companion Seat Plan",
        f"seat: {plan.seat.key} ({plan.seat.launcher}, {plan.seat.plugin})",
        f"composition: {plan.episode.composition}" if plan.episode.composition
        else f"episode: {plan.episode.number} {plan.episode.folder}",
        *([f"conversation: {plan.episode.conversation} with {plan.episode.person}"
           + (f", ceremony {plan.episode.ceremony}" if plan.episode.ceremony else "")]
          if plan.episode.conversation else []),
        *([f"ceremony: {plan.ceremony.id}" + (", the episode's root ceremony" if plan.ceremony.root else "")]
          if plan.ceremony else []),
        *([f"participation: none. {plan.participation['why']}"]
          if plan.participation and not plan.participation["held"] else []),
        *([f"participation: {plan.participation['as']} takes part in the ceremony under its own name"]
          if plan.participation and plan.participation.get("as") else []),
        f"session: {plan.session}",
        f"state: {plan.state}",
        f"boundary: {plan.boundary}",
    ]
    if plan.pane:
        lines.append(f"pane: {plan.pane['pane_id']} ({plan.pane['command']})")
    if plan.agent:
        lines.append(f"agent: {plan.agent.get('state')} {plan.agent.get('status') or ''} "
                     f"{str(plan.agent.get('session_id') or '')[:8]}".rstrip())
    if plan.listener:
        lines.append(f"listener: {plan.listener.get('state')}")
    if plan.commands:
        lines += ["", "Steps with --run"]
        lines += [f"  {index}. {command}" for index, command in enumerate(plan.commands, 1)]
    elif plan.refusal:
        lines += ["", f"Nothing to do with --run: {plan.refusal}."]
    elif plan.state == ARCHIVE_REFUSED:
        lines += ["", f"Nothing to do with --run: /exit the seat in {plan.session} first, then archive."]
    else:
        lines += ["", "Nothing to do with --run."]
    if plan.state in (CREATE, ARCHIVE_CREATE, REARM_LAUNCH):
        lines += ["", "Starter prompt", plan.starter_prompt]
    return "\n".join(lines)


def source_command_for_companion(episode: str, seat: str, *, add_dirs: list[Path], brief: Path | None,
                                 archive: bool, fmt: str, run: bool, model: str | None = None,
                                 code_mode: bool = False, conversation: bool = False,
                                 ceremony: str | None = None, person: str | None = None) -> str:
    parts = ["tide", "companion", "open", "--conversation" if conversation else "--episode", shlex.quote(episode)]
    if ceremony:
        parts += ["--ceremony", shlex.quote(ceremony)]
    if person:
        parts += ["--person", shlex.quote(person)]
    if seat != DEFAULT_SEAT:
        parts += ["--seat", seat]
    if model:
        parts += ["--model", shlex.quote(model)]
    if code_mode:
        parts.append("--code-mode")
    for directory in add_dirs:
        parts += ["--add-dir", shlex.quote(str(directory))]
    if brief is not None:
        parts += ["--brief", shlex.quote(str(brief))]
    if archive:
        parts.append("--archive")
    if fmt == "json":
        parts += ["--format", "json"]
    if run:
        parts.append("--run")
    return " ".join(parts)


# ---------------------------------------------------------------------------
# execution
# ---------------------------------------------------------------------------


@dataclass
class CompanionRun:
    steps: list[dict[str, Any]] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    pane_id: str | None = None
    agent_session_id: str | None = None
    readback: str = ""

    def note(self, step: str, **detail: Any) -> None:
        self.steps.append({"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "step": step, **detail})

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


# Claude Code's own status for a session (~/.claude/sessions/<pid>.json): "busy" mid-turn,
# "idle" at the prompt, "shell" at the prompt while a background shell runs (a listener).
READY_STATUSES = {"idle", "shell"}


class Waiter:
    """Polls a pane until a condition on its agent holds. Injectable clock for tests."""

    def __init__(self, tmux: Tmux, agent_of: Callable[[int], dict | None],
                 sleep: Callable[[float], None] = time.sleep, clock: Callable[[], float] = time.monotonic,
                 interval: float = 1.0) -> None:
        self.tmux, self.agent_of, self.sleep, self.clock, self.interval = tmux, agent_of, sleep, clock, interval

    def until(self, pane_pid: int, timeout: float, done: Callable[[dict | None], bool]) -> dict | None:
        start = self.clock()
        while self.clock() - start < timeout:
            agent = self.agent_of(pane_pid)
            if done(agent):
                return agent or {}
            self.sleep(self.interval)
        return None

    def until_ready(self, pane_pid: int, timeout: float) -> dict | None:
        return self.until(pane_pid, timeout, lambda agent: bool(agent) and agent.get("status") in READY_STATUSES)

    def until_busy(self, pane_pid: int, timeout: float) -> bool:
        return self.until(pane_pid, timeout, lambda agent: (agent or {}).get("status") == "busy") is not None


def _type(tmux: Tmux, pane_id: str, text: str) -> None:
    tmux.check("send-keys", "-t", pane_id, "-l", text)
    tmux.check("send-keys", "-t", pane_id, "Enter")


def execute_companion_plan(
    plan: CompanionPlan,
    *,
    tmux: Tmux | None = None,
    agent_of: Callable[[int], dict | None] | None = None,
    waiter: Waiter | None = None,
    presence: Callable[..., dict[str, Any]] | None = None,
    prompt_of: Callable[[str], bool | None] | None = None,
    ready_timeout: float = 120.0,
    turn_timeout: float = 180.0,
) -> CompanionRun:
    """Carry out the plan. Stops, and says where, the first time a step cannot be confirmed."""
    tmux = tmux or Tmux()
    agent_of = agent_of or pane_agent
    presence = presence or listener_presence
    waiter = waiter or Waiter(tmux, agent_of)
    run = CompanionRun()
    if not plan.acts:
        run.note("nothing to do", state=plan.state)
        return run

    if plan.episode.starts and plan.state in (CREATE, ARCHIVE_CREATE):
        try:
            run.note("conversation written", path=str(write_conversation(plan.episode, plan.seat)))
        except OSError as exc:
            raise RuntimeError(f"the conversation was not written: {exc}") from exc

    if plan.state == ARCHIVE_CREATE:
        tmux.check("rename-session", "-t", f"={plan.session}", plan.archive_name)
        run.note("renamed", to=plan.archive_name)

    launched = plan.state in (CREATE, CREATE_RESUMED, ARCHIVE_CREATE, REARM_RELAUNCH, REARM_LAUNCH)
    if plan.state in (CREATE, CREATE_RESUMED, ARCHIVE_CREATE):
        if tmux.exists(plan.session):
            raise RuntimeError(f"tmux session already exists: {plan.session}")
        tmux.check("new-session", "-d", "-s", plan.session, "-c", plan.episode.path, pane_command(plan.launch))
        run.note("created", session=plan.session, launch=plan.launch)
        pane = tmux.first_pane(plan.session)
        if not pane:
            raise RuntimeError(f"no pane in the new session {plan.session}")
    else:
        pane = plan.pane or tmux.first_pane(plan.session)
        if not pane:
            raise RuntimeError(f"no pane in {plan.session}")
        if plan.state in (REARM_RELAUNCH, REARM_LAUNCH):
            if (prompt_of or _shell_prompt)(pane["pane_id"]) is False:
                run.pane_id = pane["pane_id"]
                run.warnings.append(f"the shell in {plan.session} holds unsent words; nothing was typed over them")
                run.readback = tmux.capture(pane["pane_id"])
                return run
            _type(tmux, pane["pane_id"], plan.launch)
            run.note("launched", launch=plan.launch)
    run.pane_id = pane["pane_id"]

    if plan.state == REARM_LISTENER:
        # Never type into a seat mid-turn: wait for it to be idle, as a person would.
        agent = waiter.until_ready(pane["pane_pid"], ready_timeout)
        if not agent:
            run.warnings.append(f"{plan.session} stayed busy for {ready_timeout:.0f}s; nothing was typed")
            run.readback = tmux.capture(pane["pane_id"])
            return run
        run.agent_session_id = agent.get("session_id")
        run.note("idle", agent_session=agent.get("session_id"))

    if launched:
        agent = waiter.until_ready(pane["pane_pid"], ready_timeout)
        if not agent:
            run.warnings.append(f"the agent in {pane['pane_id']} did not report idle within {ready_timeout:.0f}s; nothing was typed")
            run.readback = tmux.capture(pane["pane_id"])
            return run
        run.agent_session_id = agent.get("session_id")
        run.note("ready", agent_session=agent.get("session_id"), launch_alias=agent.get("launch_alias"))
        failed = _MCP_FAILED.search(tmux.capture(pane["pane_id"], lines=60))
        if failed:
            run.warnings.append(f"{failed.group(0)} at start (run /mcp in the seat to see which)")

    _type(tmux, pane["pane_id"], plan.seat.listener)
    run.note("listener sent", command=plan.seat.listener)
    # The turn is done when the listener's heartbeat comes from this pane and the seat is at its
    # prompt again. Typed input can wait in the seat's queue while it finishes starting.
    def armed(agent: dict | None) -> bool:
        if not agent or agent.get("status") not in READY_STATUSES:
            return False
        return presence(plan.seat, plan.episode, pane["pane_pid"]).get("state") in ("listening", "answering", "answered")

    agent = waiter.until(pane["pane_pid"], turn_timeout, armed)
    if agent is not None:
        run.agent_session_id = run.agent_session_id or agent.get("session_id")
        run.note("listening")
    else:
        run.warnings.append(f"no listener answered from {pane['pane_id']} within {turn_timeout:.0f}s of {plan.seat.listener}")

    if plan.state in (CREATE, ARCHIVE_CREATE, REARM_LAUNCH):
        _type(tmux, pane["pane_id"], plan.starter_prompt)
        delivered = waiter.until_busy(pane["pane_pid"], 20.0)
        run.note("starter prompt sent", delivered=delivered)
        if not delivered:
            run.warnings.append("the seat did not start working on the starter prompt within 20s; read the pane")
    run.readback = tmux.capture(pane["pane_id"])
    return run
