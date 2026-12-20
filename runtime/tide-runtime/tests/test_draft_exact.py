# Ref: jgwill/Miadi#1319
"""The observer keeps the shell's own line, and never takes an old drawing for it."""

from __future__ import annotations

from dataclasses import replace
from pathlib import Path

from tide_runtime.draft_whole import SEEN, VERIFIED, check, mend, place, prompt_empty, revert, versions
from tide_runtime.pane_drafts import (Draft, DraftStore, PaneView, doubtful, last_drawing, observe, prompt_pattern, ready,
                                      repeated, run)

PROMPT = prompt_pattern()
P = "(Miadi-46) jgi@gaia:/a/src/Miadi-18$ "
NAME = "t8-other-machine-in-tide-but-more-2612180922"
LINE = f'mctgo T8 {NAME} "' + " ".join(f"word{i} of the primer, {i * 7} things in it;" for i in range(40)) + '"'
DOUBLED = LINE[:900] + P + LINE  # what a 57-column pane was read as on 2026-12-19
STARTED = 1797318000.0
VIEW = PaneView("mctgo-2612180733", 0, 0, "%13", "bash", "/a/src/Miadi-18", False, pane_pid=42, size=(120, 34))


class Asked:
    """The shells of a tmux server, each with the line it holds."""

    def __init__(self, **lines: str) -> None:
        self.lines, self.asked, self.drawn, self.waiting = lines, {}, {}, set()
        self.answering, self.busy, self.questions = True, False, []

    def can(self, view) -> bool:
        return self.answering

    def typing(self, view) -> bool:
        return self.busy

    def ask(self, view, *, repaint: bool = False, put: str | None = None) -> str | None:
        self.questions.append("put" if put is not None else "repaint" if repaint else "ask")
        if put is not None:
            self.lines["line"] = put
        return self.lines["line"]


def _look(store: DraftStore, shown: str, now: float, shells=None, view: PaneView = VIEW, pressed: bool = True,
          prompt: str = P) -> list[dict]:
    return observe(store, server_started=STARTED, panes={"%13": view}, read_screen=lambda pane, lines: prompt + shown + "\n",
                   now=now, prompt=PROMPT, session_id_of=lambda v: "", waiting_of=lambda pid: True, shells=shells,
                   pressed=lambda pane, since: pressed, read_team=lambda s: None, declare_team=lambda *a: None)


def _kinds(events: list[dict]) -> list[str]:
    return [event["event_type"].rsplit(".", 1)[1] for event in events]


def test_the_shells_line_is_the_draft_whatever_its_screen_shows(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    _look(store, LINE, 1.0, shells)
    for at, shown in enumerate((DOUBLED, LINE[:700], LINE + LINE[200:], "", "two\nrows")):
        assert "versioned" not in _kinds(_look(store, shown, 10.0 + at, shells))
        (draft,) = store.read()
        assert (draft.text, draft.exact, draft.version) == (LINE, True, 1)


def test_a_stale_drawing_is_drawn_again_once(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    _look(store, LINE, 1.0, shells)
    assert shells.questions == ["ask"]
    _look(store, LINE, 2.0, shells)
    assert shells.questions == ["ask"]  # the same screen: the shell is not asked again
    _look(store, DOUBLED, 3.0, shells)
    _look(store, DOUBLED, 4.0, shells)
    _look(store, DOUBLED, 5.0, shells)
    assert shells.questions == ["ask", "ask", "repaint", "ask"]


def test_a_shell_is_never_asked_while_someone_types_and_is_asked_soon_after(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    _look(store, LINE, 1.0, shells)
    shells.busy, shells.lines["line"], questions = True, LINE + " and more", len(shells.questions)
    _look(store, LINE + " and mo", 2.0, shells)
    assert len(shells.questions) == questions and shells.waiting == {"%13"}
    assert store.read()[0].text == LINE + " and mo" and not store.read()[0].exact  # a crash now keeps these
    _look(store, DOUBLED, 3.0, shells)
    assert store.read()[0].text == LINE + " and mo"  # but not a drawing of them
    _look(store, "", 4.0, shells)
    assert store.read()[0].state in {"typing", "parked"}  # nor an empty prompt seen in passing
    shells.busy = False
    _look(store, LINE + " and mo", 5.0, shells)
    assert (store.read()[0].text, store.read()[0].exact, shells.waiting) == (LINE + " and more", True, set())


def test_a_history_search_is_not_ended_by_the_question(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    _look(store, LINE, 1.0, shells)
    questions = len(shells.questions)
    _look(store, "mct': mctgo T1 t1-x", 2.0, shells, prompt="(reverse-i-search)`")
    assert len(shells.questions) == questions and store.read()[0].text == LINE


def test_the_rows_bash_already_took_stay_with_the_line_it_holds(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line="second line ")
    _look(store, f"mctgo T8 {NAME} 'first line\n> second line", 1.0, shells)
    assert store.read()[0].text == f"mctgo T8 {NAME} 'first line\nsecond line "
    pasted = f"mctgo T8 {NAME} 'first\n> quoted, pasted with its mark\n> more"  # no Enter: bash holds all of it
    shells.lines["line"] = pasted
    _look(store, pasted, 2.0, shells)
    assert store.read()[0].text == pasted


def test_the_shell_says_when_the_line_was_emptied(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    _look(store, LINE, 1.0, shells)
    shells.lines["line"] = ""
    assert _kinds(_look(store, "", 2.0, shells)) == ["cleared"]


def test_without_the_shells_word_a_drawing_never_replaces_the_draft(tmp_path: Path) -> None:
    store = DraftStore(tmp_path)
    _look(store, LINE, 1.0)
    narrow = replace(VIEW, size=(57, 31))
    for at, (shown, view, pressed) in enumerate([
            (DOUBLED, narrow, True), (LINE + LINE[100:], narrow, True), (LINE[:800], narrow, True),
            (LINE[:500] + LINE[700:], VIEW, False), ("", VIEW, False)]):
        _look(store, shown, 10.0 + at, view=view, pressed=pressed)
        (draft,) = store.read()
        assert (draft.text, draft.version) == (LINE, 1) and draft.doubt, shown[:40]
    _look(store, LINE, 20.0)
    assert store.read()[0].doubt == ""
    _look(store, LINE[:-1] + ' and one more"', 21.0)  # typed by a person
    assert store.read()[0].text == LINE[:-1] + ' and one more"'
    assert _kinds(_look(store, "", 22.0)) == ["cleared"]  # a key was pressed


def test_what_counts_as_a_drawing() -> None:
    draft = Draft("a" * 12, LINE, "parked", STARTED, "%13", "s", 0, 0, size="120x34")
    def why(shown: str, pressed: bool = True, view: PaneView = VIEW) -> str:
        return doubtful(shown, draft, view, PROMPT, lambda pane, since: pressed)
    assert why(LINE.replace(" ", "  ")) == "" and why(LINE + " more", pressed=False) == ""
    assert why(LINE[:200]) == ""  # a person deleted most of it, at the same size
    assert why("git status") == ""
    assert repeated(LINE + LINE) and not repeated(LINE)
    assert last_drawing(DOUBLED, PROMPT) == LINE and last_drawing(LINE, PROMPT) == LINE
    assert last_drawing(f"ls {P}ls", PROMPT) == f"ls {P}ls"  # too short to tell


def test_a_damaged_draft_is_mended_before_it_is_typed_back_and_exact_words_never_are(tmp_path: Path) -> None:
    store = DraftStore(tmp_path)
    copied = f'mctgo T8 {NAME} "look at this: {P}mctgo T8 {NAME} fails"'
    with store.locked() as drafts:
        for ident, text, exact in (("a" * 12, DOUBLED, False), ("b" * 12, copied, True), ("c" * 12, LINE, False)):
            drafts.append(Draft(ident, text, "parked", STARTED, "%1", "s" + ident[0], 0, 0, exact=exact))
    assert mend(store, STARTED) == [] and mend(store, STARTED + 1) == ["a" * 12]
    assert [draft.text for draft in store.read()] == [LINE, copied, LINE]


def test_check_tells_whole_from_damaged_and_revert_gives_a_version_back(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("tide_runtime.pane_drafts.shell_waiting", lambda pid: True)
    monkeypatch.setattr("tide_runtime.draft_whole.shell_waiting", lambda pid: True)
    store, shells = DraftStore(tmp_path), Asked(line=LINE)
    monkeypatch.setattr(store, "shells", lambda: shells)
    _look(store, LINE, 1.0, shells)
    shells.lines["line"] = LINE[:100]
    _look(store, LINE[:100], 2.0, shells)
    ident = store.read()[0].id
    kw = {"server_started": STARTED, "panes": {"%13": VIEW}, "read_screen": lambda pane, lines: P + "\n"}
    assert [(row["verdict"], row["version"]) for row in check(store, **kw)] == [("verified", 2)]
    assert [row["chars"] for row in versions(store, ident)] == [len(LINE), 100]
    shells.lines["line"] = "other words"
    assert [row["verdict"] for row in check(store, **kw)] == ["differs"]
    try:
        revert(store, ident, 1, **kw)
        raise AssertionError("it replaced words someone typed")
    except LookupError as error:
        assert "other words" in str(error)
    shells.lines["line"] = LINE[:100]
    event = revert(store, ident, 1, by="person-x", **kw)
    assert event["payload"]["placed"] == "verified" and event["payload"]["reverted_to"] == 1
    assert shells.lines["line"] == LINE and store.read()[0].text == LINE
    assert [row["verdict"] for row in check(store, **kw)] == ["verified"]


def test_a_flag_holds_when_the_shell_gives_the_spaces_the_screen_dropped(tmp_path: Path) -> None:
    store, shells = DraftStore(tmp_path), Asked(line=LINE + "  ")
    _look(store, LINE, 1.0)  # read from the screen, before the shell could say
    ident = store.read()[0].id
    ready(store, ident, send_at=100.0, now=2.0)
    assert _kinds(_look(store, LINE, 3.0, shells)) == []
    assert store.read()[0].state == "ready"
    pressed: list[str] = []
    events = run(store, ident, by="p", server_started=STARTED, panes={"%13": VIEW}, guard=lambda pane: 0,
                 read_screen=lambda pane, lines: P + LINE + "\n", press=pressed.append, now=4.0, prompt=PROMPT)
    assert pressed == ["%13"] and events[-1]["payload"]["sent"]


def test_an_empty_prompt_is_the_shells_word_not_the_restored_screens(tmp_path: Path, monkeypatch) -> None:
    store, shells = DraftStore(tmp_path), Asked(line="")
    monkeypatch.setattr(store, "shells", lambda: shells)
    kw = {"timeout": 0, "view_of": lambda pane: VIEW, "sleep": lambda s: None}
    assert prompt_empty(store, "%13", waiting_of=lambda pid: True, look=lambda pane: False, **kw) is True
    shells.lines["line"] = "words"
    assert prompt_empty(store, "%13", waiting_of=lambda pid: True, look=lambda pane: True, **kw) is False
    shells.answering = False
    assert prompt_empty(store, "%13", waiting_of=lambda pid: True, look=lambda pane: True, **kw) is True


class Loaded(Asked):
    """The shell of a machine a boot loads: it takes what it is given, and answers only some questions."""

    def __init__(self, answered: list[bool], takes: bool = True) -> None:
        super().__init__(line="")
        self.answered, self.takes, self.pasted = answered, takes, 0

    def can(self, view) -> bool:
        return bool(self.answered)

    def ask(self, view, *, repaint: bool = False, put: str | None = None) -> str | None:
        answers = self.answered.pop(0)
        if put is not None and self.takes:
            self.lines["line"] = put
        return self.lines["line"] if answers else None

    def place(self, store: DraftStore, later: list[bool] | None = None) -> str:
        def paste(pane_id: str, text: str) -> None:
            self.pasted += 1
            self.lines["line"] += text
            self.answered += later or []
        store.shells = lambda: self  # type: ignore[method-assign]
        return place(store, "%13", LINE, paste=paste, view_of=lambda pane: VIEW, waiting_of=lambda pid: True,
                     read_screen=lambda pane, lines: P + self.lines["line"] + "\n", sleep=lambda s: None)


def test_words_a_loaded_shell_took_late_are_never_pasted_a_second_time(tmp_path: Path) -> None:
    store = DraftStore(tmp_path)
    for answered, takes, how, pasted in (
            ([True, True], True, VERIFIED, 0),
            ([True, False, True], True, VERIFIED, 0),  # took the words, said so at the next question
            ([True, False, False, False], True, SEEN, 0),  # never said so: its screen shows them
            ([False, True, False, True, True], False, SEEN, 1)):  # never took them: pasted once
        shell = Loaded(list(answered), takes)
        assert (shell.place(store), shell.lines["line"], shell.pasted) == (how, LINE, pasted), answered
    shell = Loaded([False, False, False])
    shell.lines["line"] = "words someone typed"
    try:
        shell.place(store)
        raise AssertionError("it pasted over words someone typed")
    except RuntimeError:
        assert shell.lines["line"] == "words someone typed"


def test_words_taken_twice_after_all_are_made_one(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("tide_runtime.pane_drafts.shell_waiting", lambda pid: True)
    shell, store = Loaded([False]), DraftStore(tmp_path)
    monkeypatch.setattr(store, "shells", lambda: shell)

    def paste(pane_id: str, text: str) -> None:
        shell.lines["line"] = text + text  # the late words, and these
        shell.answered += [True] * 4

    assert place(store, "%13", LINE, paste=paste, view_of=lambda pane: VIEW, waiting_of=lambda pid: True,
                 read_screen=lambda pane, lines: P + "\n", sleep=lambda s: None) == VERIFIED
    assert shell.lines["line"] == LINE
