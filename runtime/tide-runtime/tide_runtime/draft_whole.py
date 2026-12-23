# Ref: jgwill/Miadi#1319
"""A draft given back word for word, and the proof of it.

A restore types a draft back at its prompt. Until 2026-12-20 it took for granted that the prompt then held
the draft's words, and a damaged draft was given back damaged after every reboot. Here the words are put in
the shell's own line (``shell_line``), read back from it and compared. ``check`` makes the same comparison
for every open draft at any time, and ``revert`` gives an earlier version back.
"""

from __future__ import annotations

import json
import subprocess
import time
from typing import Callable

from tide_runtime import codex_box
from tide_runtime.shell_line import MISSES
from tide_runtime.pane_drafts import (OPEN_STATES, SCREEN_LINES, SHELLS, Draft, DraftStore, PaneView, _now_iso, _same,
                                      _tmux, _version, capture, find, last_drawing, list_panes, person, prompt_pattern,
                                      prompt_words, read_agent_box, read_folded_box, shell_waiting, tmux_server_started,
                                      wait_for_prompt)

VERIFIED = "verified"  # the shell gave the words back, every character the same
SEEN = "seen on its screen"  # a shell that cannot give its line shows the words
NOT_SEEN = "not confirmed on its screen"
MENDED = "the screen had held this line twice; its last drawing kept (jgwill/Miadi#1319)"


def _view(pane_id: str) -> PaneView | None:
    try:
        return list_panes().get(pane_id)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        return None


def prompt_empty(store: DraftStore, pane_id: str, timeout: float = 30.0, *,
                 view_of: Callable[[str], PaneView | None] = _view,
                 waiting_of: Callable[[int], bool] = shell_waiting,
                 look: Callable[[str], bool | None] = lambda pane_id: wait_for_prompt(pane_id, timeout=0),
                 sleep: Callable[[float], None] = time.sleep,
                 clock: Callable[[], float] = time.monotonic) -> bool | None:
    """``wait_for_prompt``, answered by the shell when it can: its line is empty, or it holds words.

    A restored pane shows the old prompt and the old words, and a shell still in its startup files shows
    no prompt of its own: the shell's answer is neither."""
    shells, end = store.shells(), clock() + timeout
    while True:
        view = view_of(pane_id)
        answering = view is not None and shells.can(view)
        if answering and waiting_of(view.pane_pid):
            line = shells.ask(view)
            if line is not None:
                return not line.strip()
        seen = look(pane_id)
        if seen is True and not answering:
            return True
        if clock() >= end:
            return seen
        sleep(0.25)


def place(store: DraftStore, pane_id: str, text: str, *, paste: Callable[[str, str], None] | None = None,
          view_of: Callable[[str], PaneView | None] = _view, waiting_of: Callable[[int], bool] = shell_waiting,
          read_screen: Callable[[str, int], str] = capture, sleep: Callable[[float], None] = time.sleep,
          tries: int = 12) -> str:
    """Put ``text`` at the empty prompt of a pane, never with Enter, and say how sure it is there.

    The shell takes the words into its line and gives them back (``VERIFIED``). One that cannot gets them
    pasted, as before, and its screen is read (``SEEN`` or ``NOT_SEEN``). Words someone typed at the prompt
    meanwhile are never replaced: RuntimeError."""
    from tide_runtime.agent_restore import tmux_paste

    shells, prompt = store.shells(), prompt_pattern()
    asked = False
    for _ in range(MISSES):  # a boot loads the machine: a shell can take the words and answer too late
        view = view_of(pane_id)
        if view is None or not shells.can(view) or not waiting_of(view.pane_pid):
            break
        asked, held = True, shells.ask(view)
        if held == text:
            return VERIFIED
        if held is not None and held.strip():
            raise RuntimeError("the prompt already holds words")
        if held is not None and shells.ask(view, put=text, repaint=True) == text:
            return VERIFIED
    if asked and view is not None:  # no answer in time: never paste over words the shell took after all
        held, _ = prompt_words(view, prompt, read_screen, None)
        if held and held.strip():
            if _same(last_drawing(held, prompt), text):
                return SEEN
            raise RuntimeError("the prompt already holds words")
    (paste or tmux_paste)(pane_id, text)
    for _ in range(tries):
        sleep(0.25)
        view = view_of(pane_id)
        if view is None:
            continue
        held, exact = prompt_words(view, prompt, read_screen, shells)
        if exact and held == text + text:  # it took them late, and the paste too
            held = shells.ask(view, put=text, repaint=True)
        if exact and held == text:
            return VERIFIED
        if not exact and held and _same(last_drawing(held, prompt), text):
            return SEEN
    return NOT_SEEN


def mend(store: DraftStore, server_started: float, now: float | None = None) -> list[str]:
    """Before a restore: a draft read from a screen that held its line twice keeps its last drawing. Words
    the shell gave are never touched. Returns the ids changed; the words before stay in the versions."""
    now, prompt, changed = time.time() if now is None else now, prompt_pattern(), []
    with store.locked() as drafts:
        for draft in drafts:
            if draft.state not in OPEN_STATES or draft.state == "restoring" or draft.box or draft.exact \
                    or draft.server_started >= server_started or draft.ready_digest:
                continue
            words = last_drawing(draft.text, prompt)
            if words == draft.text or not words.strip():
                continue
            draft.text, draft.reason = words, MENDED
            _version(store, draft, now)
            store.emit(draft, "repaired", now, by="tide", by_kind="agent")
            changed.append(draft.id)
    return changed


def check(store: DraftStore, *, server_started: float | None = None, panes: dict[str, PaneView] | None = None,
          read_screen: Callable[[str, int], str] = capture, read_box: Callable[[str], str | None] = read_agent_box,
          folded: Callable[[str], tuple[str, str] | None] = read_folded_box,
          read_codex: Callable[[str], codex_box.Box | None] = codex_box.read) -> list[dict]:
    """Every open draft beside the words its prompt holds now: ``verified``, ``seen`` (the screen of a shell
    that cannot answer), ``differs``, ``waiting`` (for a restore) or ``unknown``, with why."""
    started = tmux_server_started() if server_started is None else server_started
    panes = list_panes() if panes is None else panes
    shells, prompt, found = store.shells(), prompt_pattern(), []
    for draft in store.read():
        if draft.state not in OPEN_STATES or draft.state == "launching":
            continue
        view = panes.get(draft.pane_id) if draft.server_started == started and draft.pane_id else None
        verdict, why, held = "unknown", "", None
        if draft.server_started != started or not draft.pane_id:
            verdict, why = "waiting", "for a restore"
        elif view is None:
            why = "its pane is gone"
        elif draft.box:
            if view.command != draft.box:
                why = f"the pane runs {view.command}"
            elif draft.box == codex_box.COMMAND:
                box = read_codex(draft.pane_id)
                held = None if box is None or box.partial else box.words
                if box is None:
                    why = "it shows no input box now"
                elif box.partial and box.shown != draft.box_shown:
                    why = "its box shows only part of it"
                else:
                    verdict = "seen" if box.shown == draft.box_shown or codex_box.shows(box, draft.text) else "differs"
            else:
                held = read_box(draft.pane_id)
                if _same(held, draft.text):
                    verdict = "seen"
                elif held is None or folded(draft.pane_id):
                    why = "its box shows only part of it"
                else:
                    verdict = "differs"
        elif view.command not in SHELLS:
            why = f"the pane runs {view.command}"
        else:
            held, exact = prompt_words(view, prompt, read_screen, shells)
            if held == draft.text and exact:
                verdict = "verified"
            elif not exact and held is not None and _same(held, draft.text):
                verdict = "seen"
            elif exact:
                verdict = "differs"
            else:
                why = draft.doubt or "its screen shows something else, and its shell cannot say"
        found.append({"id": draft.id, "pane": draft.address, "state": draft.state, "kind": draft.kind,
                      "verdict": verdict, "why": why, "chars": len(draft.text),
                      "held_chars": None if held is None else len(held), "version": draft.version})
    return found


def versions(store: DraftStore, ref: str) -> list[dict]:
    """The versions of a draft, oldest first, with those of every draft that named the same session: a
    restore that lost a draft's id, before 2026-12-15, opened another from its screen."""
    with store.locked() as drafts:
        draft = find(drafts, ref)
        same = {draft.id} | {d.id for d in drafts if draft.session and d.session == draft.session and not d.box}
    target = (draft.target or {}).get("session") or ""
    rows: list[dict] = []
    try:
        handle = store.events_path.open(encoding="utf-8", errors="replace")
    except OSError:
        return rows
    with handle:
        for raw in handle:
            if '"tide.draft.versioned"' not in raw:
                continue
            try:
                event = json.loads(raw)
            except ValueError:
                continue
            payload = event.get("payload") or {}
            owner = str((event.get("subject") or {}).get("id") or "").removeprefix("draft:")
            pane = str(payload.get("pane") or "").rsplit(":", 1)[0]
            if not isinstance(payload.get("text"), str):
                continue
            if owner in same or (draft.session and pane == draft.session) \
                    or (target and payload.get("target_session") == target):
                rows.append({"draft": owner, "version": payload.get("version"), "at": event.get("occurred_at"),
                             "chars": len(payload["text"]), "text": payload["text"]})
    return rows


def revert(store: DraftStore, ref: str, version: int, source: str = "", *, by: str = "", now: float | None = None,
           server_started: float | None = None, panes: dict[str, PaneView] | None = None,
           read_screen: Callable[[str, int], str] = capture,
           keys: Callable[[str, str], None] | None = None, **placing: object) -> dict:
    """Give an earlier version back: the draft's words, and the line at its prompt when it has one now.

    The prompt must hold the draft's present words, or nothing: words typed since are never replaced. The
    present words stay a version, so this can be undone the same way."""
    now, by = time.time() if now is None else now, person(by)
    owner = (source or ref).removeprefix("draft:")
    rows = [row for row in versions(store, ref) if row["version"] == version and row["draft"].startswith(owner)]
    if len({row["draft"] for row in rows}) != 1:
        raise LookupError(f"no version {version} of draft {owner}" if not rows else f"{owner} names several drafts")
    words = rows[-1]["text"]
    started = tmux_server_started() if server_started is None else server_started
    panes = list_panes() if panes is None else panes
    keys = keys or (lambda pane_id, key: _tmux("send-keys", "-t", pane_id, key))
    shells, prompt = store.shells(), prompt_pattern()
    with store.locked() as drafts:
        draft = find(drafts, ref)
        if draft.state not in OPEN_STATES or draft.state in {"restoring", "launching"} or draft.box:
            raise LookupError(f"draft {draft.id} is {draft.state}{' in an input box' if draft.box else ''}: "
                              "only an open draft at a shell prompt is given an earlier version")
        how = "kept for the next restore"
        view = panes.get(draft.pane_id) if draft.server_started == started and draft.pane_id else None
        if view is not None:
            if view.command not in SHELLS or not shell_waiting(view.pane_pid):
                raise LookupError(f"draft {draft.id}: its shell is busy, try again once it is back at its prompt")
            held, exact = prompt_words(view, prompt, read_screen, shells)
            if held and held.strip() and not _same(held, draft.text) and (exact or not draft.doubt):
                raise LookupError(f"draft {draft.id}: its prompt holds other words than the draft's, left as they are")
        _version(store, draft, now)
        if view is not None:
            if exact and shells.ask(view, put=words, repaint=True) == words:
                how = VERIFIED
            else:
                for key in ("C-e", "C-u", "C-l"):
                    keys(view.pane_id, key)
                how = place(store, view.pane_id, words, read_screen=read_screen, **placing)  # type: ignore[arg-type]
        draft.text, draft.changed_at, draft.exact, draft.doubt = words, now, True, ""
        draft.reason = f"version {version} given back"
        _version(store, draft, now)
        return store.emit(draft, "reverted", now, by=by, reverted_to=version, reverted_from=rows[-1]["draft"],
                          placed=how, at=_now_iso(now))
