"""The input box of Codex: read, kept, asked for whole and typed back (tide_runtime/codex_box.py, jgwill/Miadi#1300)."""

from __future__ import annotations

import json
import os
from pathlib import Path
import sqlite3

import pytest

from tide_runtime import agent_restore, box_editor, codex_box
from tide_runtime.agent_restore import PaneNow, give_back, restore_agent_drafts
from tide_runtime.codex_box import Box, parse
from tide_runtime.pane_drafts import DraftStore, PaneView, kept_images, observe, resumable, waiting

RULE = "\x1b[38;5;240m" + "─" * 60
WIDTH = 60


def _screen(*rows: str, footer: str = "  mock-model default · ~/work", above: str = "  a reply above") -> str:
    """The end of a Codex screen: a reply, the rule, the rows of the box, the rule, the footer."""
    first, *others = rows or ("\x1b[2mAsk Codex to do anything\x1b[0m",)
    return "\n".join([above, RULE, f"\x1b[1m\x1b[39m›\x1b[0m {first}", *(f"  {row}" if row else "" for row in others), RULE,
                      f"\x1b[39m{footer}", ""])


def _view(pane: str = "%1", **kw: object) -> PaneView:
    return PaneView(**{**dict(session="s", window=1, pane=0, pane_id=pane, command="codex", cwd="/w", in_view=False,
                              session_created=0.0, pane_pid=0), **kw})  # type: ignore[arg-type]


def _look(store: DraftStore, box: Box | None, now: float, *, ask=lambda *a, **k: None, view: PaneView | None = None,
          started: float = 10.0, sid: str = "sid", **kw: object) -> list[dict]:
    view = view or _view()
    return observe(store, server_started=started, panes={view.pane_id: view}, now=now, read_screen=lambda pane, lines: "",
                   agent_for=lambda view: None, session_id_of=lambda view: "", agent_session_of=lambda view: sid,
                   read_team=lambda session: None, declare_team=lambda *a: None, read_codex=lambda pane: box,
                   ask_codex=ask, **kw)


def _shown(text: str, **kw: object) -> Box:
    return Box(text, text, **kw)  # type: ignore[arg-type]


# --- reading ------------------------------------------------------------------------------------------------


def test_the_placeholder_is_an_empty_box_and_words_are_read_with_their_line_ends() -> None:
    assert parse(_screen(), WIDTH).words == ""
    box = parse(_screen("first line", "", "third line"), WIDTH)
    assert (box.words, box.partial, box.guessed) == ("first line\n\nthird line", False, False)


def test_a_shell_command_keeps_its_mark() -> None:
    assert parse(_screen("ls -la").replace("›", "!"), WIDTH).words == "!ls -la"


def test_a_row_codex_broke_is_joined_and_said_to_be_a_guess() -> None:
    before = "word " * 10 + "abcdef"  # 56 columns, and a row holds 57
    box = parse(_screen(before, "next words"), WIDTH)
    assert box.words == f"{before} next words" and box.guessed
    assert parse(_screen("short", "next words"), WIDTH).guessed is False


def test_a_break_after_a_hyphen_or_between_wide_letters_puts_no_space_there() -> None:
    assert parse(_screen("x" * 50 + " well-", "known"), WIDTH).words.endswith("well-known")
    assert parse(_screen("字" * 28, "字字"), WIDTH).words == "字" * 30


def test_a_folded_paste_and_rows_out_of_sight_are_a_part() -> None:
    assert parse(_screen("see \x1b[36m[Pasted Content 1200 chars]\x1b[39m now"), WIDTH).partial
    for box in (parse(_screen("one" + " " * 50 + "\x1b[2m↑\x1b[0m", "two"), WIDTH),
                parse(_screen("one", "two" + " " * 50 + "\x1b[2m↓\x1b[0m"), WIDTH)):
        assert box.partial and "↑" not in box.words and "↓" not in box.words
    assert parse(_screen("the person's own arrow ↓"), WIDTH).partial is False


def test_the_cursor_after_the_last_character_is_told_from_one_in_the_text() -> None:
    screen = _screen("one", "two")
    assert parse(screen, WIDTH, (5, 3)).at_end
    assert not parse(screen, WIDTH, (3, 3)).at_end and not parse(screen, WIDTH, (5, 2)).at_end


@pytest.mark.parametrize("screen", [
    "\n".join(["  Select Model and Effort", "› 1. a model", "  2. another", "  enter select · esc back"]),  # a menu
    _screen("an old prompt", footer="  reverse-i-search: old"),  # the history search shows an old prompt
    _screen("one").replace("›", "›x"),
    "\n".join(["reply", RULE, "› one", "printed by another program", RULE, ""]),
    "no box at all",
])
def test_other_screens_are_no_box(screen: str) -> None:
    assert parse(screen, WIDTH) is None


def test_a_pane_that_still_shows_the_screen_tmux_saved_is_not_read() -> None:
    run = lambda *args: _screen("old words") + "\n0 60 0 0\n"  # noqa: E731
    assert codex_box.read("%1", run=run) is None
    assert codex_box.read("%1", run=lambda *args: run().replace("\n0 60", "\n1 60")).words == "old words"


# --- keeping ------------------------------------------------------------------------------------------------


def test_a_text_left_in_a_codex_box_is_kept_with_its_session(tmp_path: Path) -> None:
    store = DraftStore(tmp_path, instance="t")
    _look(store, _shown("two\nlines"), 1.0)
    draft, = store.read()
    assert (draft.box, draft.kind, draft.text, draft.agent_session_id) == ("codex", "agent", "two\nlines", "sid")


def test_a_part_is_never_kept_as_the_whole(tmp_path: Path) -> None:
    store = DraftStore(tmp_path, instance="t")
    folded = Box("[Pasted Content 1200 chars]", "[Pasted Content 1200 chars]", partial=True)
    _look(store, folded, 1.0)
    assert store.read() == []
    _look(store, folded, 2.0, ask=lambda pane, box, **kw: ("the whole paste", "the paste, unfolded"))
    assert store.read()[0].text == "the whole paste"
    asked = []
    _look(store, Box("unfolded", "the paste, unfolded", partial=True), 3.0, ask=lambda *a, **k: asked.append(1))
    assert store.read()[0].text == "the whole paste" and not asked  # the screen did not change: nothing to ask
    _look(store, Box("unfolded and more", "it changed", partial=True), 4.0)
    assert store.read()[0].text == "the whole paste"  # what is known stays until the new text is read whole


def test_a_guessed_line_end_is_kept_at_once_and_made_exact_later(tmp_path: Path) -> None:
    store, guess = DraftStore(tmp_path, instance="t"), _shown("a b", guessed=True)
    _look(store, guess, 1.0)
    assert store.read()[0].text == "a b"
    _look(store, guess, 2.0, ask=lambda *a, **k: ("a\nb", "a b"))
    assert store.read()[0].text == "a\nb"
    _look(store, _shown("a b", guessed=True), 3.0)
    assert store.read()[0].text == "a\nb"


@pytest.mark.parametrize("payload", [
    {"type": "item_completed", "item": {"type": "UserMessage", "content": [
        {"type": "local_image", "path": "/tmp/codex-clipboard-a.png"}, {"type": "text", "text": "my  words"}]}},
    {"type": "user_message", "message": "my  words"},
])
def test_a_sent_prompt_is_told_from_a_cleared_one_by_the_rollout(tmp_path: Path, monkeypatch, payload: dict) -> None:
    folder = tmp_path / "codex" / "sessions" / "2026" / "12" / "23"
    folder.mkdir(parents=True)
    monkeypatch.setenv("CODEX_HOME", str(tmp_path / "codex"))
    lines = [{"timestamp": "2026-12-23T17:00:00Z", "type": "event_msg", "payload": payload},
             {"timestamp": "2026-12-23T17:00:05Z", "type": "event_msg", "payload": {"type": "task_complete"}}]
    (folder / "rollout-2026-12-23T00-00-00-sid.jsonl").write_text("".join(json.dumps(line) + "\n" for line in lines))
    for words, state in (("my words", "sent"), ("other words", "cleared")):
        store = DraftStore(tmp_path / state, instance="t")
        _look(store, _shown(words), 1.0)
        _look(store, _shown(""), 2.0)
        assert store.read()[0].state == state
    assert codex_box.last_prompt("sid")[1] == pytest.approx(1798045200.0)


def test_part_of_the_words_typed_back_does_not_replace_the_whole(tmp_path: Path, monkeypatch) -> None:
    store = DraftStore(tmp_path, instance="t")
    _look(store, _shown("all my words"), 1.0)
    agent_restore.mark_restored(store, [(store.read()[0].id, "%1", "s", 1, 0)], 10.0, now=2.0)
    monkeypatch.setattr("tide_runtime.pane_drafts.key_pressed", lambda pane, since: False)
    _look(store, _shown("all my"), 3.0)
    assert store.read()[0].text == "all my words"
    _look(store, _shown("all my words and more"), 4.0)
    assert store.read()[0].text == "all my words and more"  # words put there by another program are kept too
    monkeypatch.setattr("tide_runtime.pane_drafts.key_pressed", lambda pane, since: True)
    _look(store, _shown("all my"), 5.0)
    assert store.read()[0].text == "all my"


# --- asking for the whole text --------------------------------------------------------------------------------


def test_the_box_is_asked_after_a_pause_that_depends_on_the_person() -> None:
    folded = Box("w", "w", partial=True, at_end=True)
    assert codex_box.patience(folded, False) == 5.0 and codex_box.patience(folded, True) == 20.0
    assert codex_box.patience(Box("w", "w", partial=True), True) == 120.0
    assert codex_box.patience(Box("w", "w", guessed=True, at_end=True), True) == 120.0


def test_the_spaces_codex_drops_at_the_end_are_put_back(monkeypatch) -> None:
    screen = _screen("words") + "\n1 60 7 2\n"
    put: list[str] = []
    monkeypatch.setattr(box_editor, "read_whole", lambda *a, **k: "words \n")
    found = codex_box.ask("%1", _shown("words"), pane_pid=5, in_view=False, run=lambda *a: screen, sleep=lambda s: None,
                          paste=lambda pane, text: put.append(text), pid_of=lambda pid: 7)
    assert found[0] == "words \n" and put == [" \n"]


def test_codex_env_names_the_editor_and_gets_its_lines_back(tmp_path: Path) -> None:
    root, env = tmp_path / "editor", tmp_path / "codex" / ".env"
    assert box_editor.codex_turn_on(root, env) is False  # no Codex on this account: nothing is written
    env.parent.mkdir()
    env.write_text("KEY=1\nexport VISUAL='my editor'\n")
    box_editor.turn_on(root, tmp_path / "settings.json", {})
    assert box_editor.codex_turn_on(root, env, now=5.0) and box_editor.codex_turn_on(root, env, now=9.0)
    assert env.read_text() == f"KEY=1\nVISUAL={root / 'editor.sh'}\n"
    assert box_editor.codex_on_since(root, env) == 5.0
    assert box_editor.codex_turn_off(root, env) and env.read_text() == "KEY=1\nexport VISUAL='my editor'\n"
    assert box_editor.codex_on_since(root, env) is None and not box_editor.codex_turn_off(root, env)
    env.unlink()
    box_editor.codex_turn_on(root, env)
    assert box_editor.codex_turn_off(root, env) and not env.exists()


# --- typing back ----------------------------------------------------------------------------------------------


def test_a_long_text_is_pasted_in_pieces_codex_does_not_fold() -> None:
    text, put = "line of words\n" * 300, []
    codex_box.paste_text("%1", text, paste=lambda pane, piece: put.append(piece), sleep=lambda s: None)
    assert "".join(put) == text and max(map(len, put)) <= 1000


def test_the_path_of_a_picture_stays_words() -> None:
    put: list[str] = []
    codex_box.paste_text("%1", "/tmp/a picture.png", paste=lambda pane, piece: put.append(piece), sleep=lambda s: None)
    assert "".join(put) == "/tmp/a picture.png" and len(put) == 2


def test_a_picture_goes_back_where_it_stood_and_a_lost_one_says_so(tmp_path: Path) -> None:
    acts: list[object] = []
    codex_box.type_back("%1", "a [Image #1] b [Image #2], c", {"1": tmp_path / "1.png"},
                        words=lambda pane, text: acts.append(text), picture=lambda pane, path: acts.append(path) or True,
                        key=lambda pane, name: acts.append(name))
    assert acts == ["a ", tmp_path / "1.png", "b ", "[Image #2: lost at the restart]", ", c"]
    acts.clear()
    codex_box.type_back("%1", "[Image #1], c", {"1": tmp_path / "1.png"}, words=lambda pane, text: acts.append(text),
                        picture=lambda pane, path: acts.append(path) or True, key=lambda pane, name: acts.append(name))
    assert acts == [tmp_path / "1.png", "BSpace", ", c"]  # Codex adds a space after a picture


def test_a_path_a_starting_codex_took_for_words_is_taken_out_and_pasted_again(tmp_path: Path) -> None:
    path, held, acts = tmp_path / "a.png", ["see "], []

    def paste(pane: str, text: str) -> None:
        acts.append("paste")
        held[0] += text if len(acts) == 1 else "[Image #1] "

    def erase(pane: str, characters: int) -> None:
        acts.append("erase")
        held[0] = held[0][:-characters]

    assert codex_box.paste_picture("%1", path, paste=paste, erase=erase, look=lambda pane: _shown(held[0]), sleep=lambda s: None)
    assert held[0] == "see [Image #1] " and acts == ["paste", "erase", "paste"]


def _log(home: Path, rows: list[tuple[float, str, str, str]]) -> None:
    home.mkdir(exist_ok=True)
    (home / "logs_2.sqlite").unlink(missing_ok=True)
    with sqlite3.connect(home / "logs_2.sqlite") as log:
        log.execute("CREATE TABLE logs (id INTEGER PRIMARY KEY, ts INTEGER, ts_nanos INTEGER, target TEXT, "
                    "feedback_log_body TEXT, process_uuid TEXT)")
        log.executemany("INSERT INTO logs (ts, ts_nanos, target, feedback_log_body, process_uuid) VALUES (?,?,?,?,?)",
                        [(int(at), int(at % 1 * 1e9), target, body, process) for at, target, body, process in rows])
    log.close()


def test_pictures_are_told_apart_by_what_codex_logged_or_not_at_all(tmp_path: Path) -> None:
    files, home, clip = tmp_path / "tmp", tmp_path / "home", "codex_tui::clipboard_paste"
    files.mkdir()
    for name, at in (("codex-clipboard-a.png", 100.0), ("codex-clipboard-b.png", 200.0), ("codex-clipboard-other.png", 150.0)):
        (files / name).write_text(name)
        os.utime(files / name, (at, at))
    first = (100.2, clip, "get_image: clipboard image opened from image: 64x64", "pid:7:u")
    second = (200.2, "codex_tui::x::paste_input", "OK: /pictures/b.png", "pid:7:u")
    another = (150.1, clip, "clipboard image opened from image", "pid:77:u")
    look = lambda numbers, since=50.0: codex_box.pictures(7, numbers, since, home=home, folder=files)  # noqa: E731
    _log(home, [first, another, second])
    assert {n: p.name for n, p in look(["1", "2"]).items()} == {"1": "codex-clipboard-a.png", "2": "codex-clipboard-b.png"}
    assert look(["1"]) is None  # one was taken out again, and nothing says which
    assert look(["1"], 150.0)["1"].name == "codex-clipboard-b.png"  # the first went with an earlier prompt
    assert look(["1"], 300.0) == {}  # nothing in the log for this box: what was copied before still holds


def test_a_picture_that_may_be_another_one_is_dropped(tmp_path: Path, monkeypatch) -> None:
    store, picture = DraftStore(tmp_path, instance="t"), tmp_path / "codex-clipboard-a.png"
    picture.write_bytes(b"red")
    monkeypatch.setattr(codex_box, "pid_in", lambda pid: 7)
    known: list[dict | None] = [{"1": picture}, {}, None]
    monkeypatch.setattr(codex_box, "pictures", lambda *a, **k: known.pop(0))
    box, view = _shown("see [Image #1]"), _view(pane_pid=5)
    _look(store, box, 1.0, view=view)
    assert kept_images(store, store.read()[0])["1"].read_bytes() == b"red"
    _look(store, box, 2.0, view=view)
    assert "1" in kept_images(store, store.read()[0])
    _look(store, box, 3.0, view=view)
    assert kept_images(store, store.read()[0]) == {}


# --- a restart --------------------------------------------------------------------------------------------------


def _codex_pane(pane: str = "%9", command: str = "codex") -> PaneNow:
    return PaneNow("s", 1, 0, pane, command, "/w", 5)


def test_a_restart_types_the_words_once_into_the_codex_that_returned(tmp_path: Path) -> None:
    store, typed = DraftStore(tmp_path, instance="t"), []
    _look(store, _shown("two\nlines"), 1.0)
    kw = dict(agents=lambda started: [(_codex_pane(), "sid")], read_box=lambda pane: "", sleep=lambda s: None,
              type_codex=lambda pane, text, images: typed.append((pane, text)), arrived=lambda pane, text: True)
    step, = restore_agent_drafts(store, 20.0, waiting(store, 20.0), wait=0.0, **kw)
    assert step.done == "typed: agent draft" and typed == [("%9", "two\nlines")]
    assert waiting(store, 20.0) == []


def test_a_codex_with_no_prompt_yet_is_started_again_for_its_words(tmp_path: Path, monkeypatch) -> None:
    store, typed, began = DraftStore(tmp_path, instance="t"), [], []
    monkeypatch.setattr(codex_box, "pid_in", lambda pid: 7)
    monkeypatch.setattr(codex_box, "start_line", lambda pid: "codex -m a-model")
    _look(store, _shown("a first question"), 1.0, sid="", view=_view(pane_pid=5))
    draft, = store.read()
    assert (draft.agent_session_id, draft.start) == ("", "codex -m a-model")
    step, = restore_agent_drafts(store, 20.0, [draft], wait=0.0, agents=lambda started: [], read_box=lambda pane: "",
                                 sleep=lambda s: None, start=lambda draft, store: began.append(draft.start) or "%9",
                                 panes=lambda: {("s", 1, 0): _codex_pane()}, arrived=lambda pane, text: True,
                                 type_codex=lambda pane, text, images: typed.append((pane, text)))
    assert step.done == "typed: agent draft" and began == ["codex -m a-model"] and typed == [("%9", "a first question")]


def test_the_command_that_starts_a_codex_again_holds_no_prompt(tmp_path: Path) -> None:
    for argv, line in ((["codex"], "codex"), (["/x/codex", "-m", "a model"], "codex -m 'a model'"),
                       (["codex", "do this"], ""), (["codex", "resume", "sid"], ""), (["codex", "exec", "x"], "")):
        (tmp_path / "7").mkdir(exist_ok=True)
        (tmp_path / "7" / "cmdline").write_bytes("\0".join(argv).encode() + b"\0")
        assert codex_box.start_line(7, tmp_path) == line, argv


def _parked(tmp_path: Path) -> DraftStore:
    store = DraftStore(tmp_path, instance="t")
    _look(store, _shown("words that wait"), 1.0)
    return store


def test_the_words_of_an_agent_that_returns_after_the_restore_are_given_back_once(tmp_path: Path) -> None:
    store, typed, looks, looked = _parked(tmp_path), [], [], {}
    panes: dict = {}
    box, press = [""], [False]
    kw = dict(over=lambda root, started: True, panes=lambda: panes, read_box=lambda pane: box[0],
              agents=lambda started: looks.append(1) or [(pane, "sid") for pane in panes.values() if pane.command == "codex"],
              pressed=lambda pane, since: press[0], sleep=lambda s: None, arrived=lambda pane, text: True,
              type_codex=lambda pane, text, images: typed.append(text))
    assert give_back(store, 20.0, looked, now=100.0, **{**kw, "over": lambda root, started: False}) == []
    panes[("s", 1, 0)] = _codex_pane(command="bash")
    assert give_back(store, 20.0, looked, now=101.0, **kw) == [] and len(looks) == 1
    assert give_back(store, 20.0, looked, now=102.0, **kw) == [] and len(looks) == 1  # the panes did not change
    panes[("s", 1, 0)] = _codex_pane()
    box[0] = "the person writes"
    assert give_back(store, 20.0, looked, now=103.0, **kw) == []
    box[0], press[0] = "", True
    assert give_back(store, 20.0, looked, now=104.0, **kw) == []
    press[0] = False
    step, = give_back(store, 20.0, looked, now=105.0, **kw)
    assert step.done == "typed: agent draft" and typed == ["words that wait"]
    assert give_back(store, 20.0, looked, now=200.0, **kw) == [] and typed == ["words that wait"]


def test_words_the_person_sent_again_are_not_given_back(tmp_path: Path) -> None:
    store = _parked(tmp_path)
    pane = _codex_pane()
    assert give_back(store, 20.0, {}, now=100.0, over=lambda root, started: True, panes=lambda: {("s", 1, 0): pane},
                     agents=lambda started: [(pane, "sid")], read_box=lambda pane: "", pressed=lambda pane, since: False,
                     sent=lambda draft: True) == []
    assert store.read()[0].state == "dismissed"


def test_words_do_not_expire_while_their_session_can_be_opened(tmp_path: Path) -> None:
    week = 8 * 24 * 3600.0
    store = _parked(tmp_path / "a")
    _look(store, None, week, started=20.0, can_resume=lambda draft: True)
    assert store.read()[0].state == "parked"
    _look(store, None, week, started=20.0, can_resume=lambda draft: False)
    assert store.read()[0].state == "expired"


def test_a_session_can_be_opened_while_its_conversation_is_on_disk(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("CODEX_HOME", str(tmp_path / "codex"))
    draft = _parked(tmp_path).read()[0]
    assert not resumable(draft)
    folder = tmp_path / "codex" / "sessions" / "2026" / "12" / "23"
    folder.mkdir(parents=True)
    (folder / "rollout-2026-12-23T00-00-00-sid.jsonl").write_text("{}\n")
    assert resumable(draft)
    draft.box = "claude"
    assert not resumable(draft, tmp_path / "projects")
    (tmp_path / "projects" / "p").mkdir(parents=True)
    (tmp_path / "projects" / "p" / "sid.jsonl").write_text("{}\n")
    assert resumable(draft, tmp_path / "projects")
