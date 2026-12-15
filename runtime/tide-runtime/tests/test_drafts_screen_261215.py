"""Drafts read from a screen that was no prompt (jgwill/Miadi#1299).

From 2026-12-13 the observer read restored panes while their login shells still ran .bashrc. The screen
tmux saved showed an old prompt whose line left a quote open, and the banner the new shell printed below
it was read as the rest of the draft, once more after every reboot: on 2026-12-15 mia's store held 34 open
drafts with screen output in them, 22 of them `mctgo` drafts ending in one to three banners.
"""

from __future__ import annotations

import json
import os
import shutil
import stat
import subprocess
from pathlib import Path

import pytest

from tide_runtime.agent_restore import RestoreStep, execute
from tide_runtime.pane_drafts import (Draft, DraftStore, PaneView, clean_draft, draft_from_screen, observe,
                                      prompt_pattern, repair, repair_panes, startup_output)

PROMPT = prompt_pattern()
P = "(base) mia@gaia:/a/src/Miadi-18$ "
BANNER = [" ", "🌅 Inquiries functions loaded", " __  __ _       ", "|  \\/  (_) __ _ ", "| |\\/| | |/ _` |",
          "| |  | | | (_| |", "|_|  |_|_|\\__,_|🧠🌸 always...."]
STARTUP = {line.strip() for line in BANNER if len(line.strip()) >= 3}
WORDS = 'mctgo T5 t5-editorial-outline-2611220801 "deepdiver created 2 outlines. First,'
STARTED = 1797318000.0


def test_an_old_prompt_with_an_open_quote_is_not_read_through_the_banner_to_the_live_prompt() -> None:
    screen = "\n".join([P + WORDS, *BANNER, P + WORDS]) + "\n"
    assert draft_from_screen(screen, PROMPT) == WORDS  # the live prompt, the last one
    closed = "\n".join([P + 'mctgo T5 t5-x "done"', "output of the line", "more output"]) + "\n"
    assert draft_from_screen(closed, PROMPT) is None  # lines below a closed quote: an old prompt
    open_two = "\n".join([P + 'mctgo T5 t5-x "first line', 'second line"']) + "\n"
    assert draft_from_screen(open_two, PROMPT) == 'mctgo T5 t5-x "first line\nsecond line"'


def test_the_observer_reads_no_shell_that_does_not_wait_at_its_prompt(tmp_path: Path) -> None:
    store = DraftStore(tmp_path)
    view = PaneView("mctgo-2611220801", 0, 0, "%55", "bash", "/a/src/Miadi-18", False, pane_pid=4100)
    restored = "\n".join([P + WORDS, *BANNER]) + "\n"  # the saved screen, then .bashrc's banner
    waiting = {"now": False}

    def look(screen: str, now: float) -> list[dict]:
        return observe(store, server_started=STARTED, panes={"%55": view}, read_screen=lambda pane, lines: screen,
                       now=now, prompt=PROMPT, session_id_of=lambda v: "", waiting_of=lambda pid: waiting["now"])

    assert look(restored, 1.0) == [] and store.read() == []
    waiting["now"] = True
    events = look(restored + P + WORDS + "\n", 2.0)
    assert events and [d.text for d in store.read()] == [WORDS]


def test_the_banner_after_the_words_is_taken_out_once_or_three_times() -> None:
    once = "\n".join([WORDS + "      ", *BANNER])
    assert clean_draft(once, STARTUP, PROMPT) == WORDS + " "
    thrice = "\n".join([WORDS, *BANNER, *BANNER, *BANNER]) + "  "
    assert clean_draft(thrice, STARTUP, PROMPT) == WORDS


def test_a_banner_line_glued_to_the_words_and_a_blank_line_of_the_person_are_told_apart() -> None:
    glued = WORDS + " indigenous \n|_|  |_|_|\\__,_|🧠🌸 always...."
    assert clean_draft(glued, STARTUP, PROMPT) == WORDS + " indigenous "
    with_blank = "\n".join([WORDS, " ", "second paragraph of the primer", *BANNER])
    assert clean_draft(with_blank, STARTUP, PROMPT) == "\n".join([WORDS, " ", "second paragraph of the primer"])


def test_a_prompt_drawn_into_the_line_and_lines_below_a_closed_quote_are_taken_out() -> None:
    drawn = ('mctgo T9 t9-x "I am into /hom' + "(base) mia@gaia:/workspace/repos/kit$ "
             + 'mctgo T9 t9-x "I am into /home/mia/scratchpad, for sure"\n'
             + "on a T5 or T6 team (we shall specify T5|_|  |_|_|\\__,_|🧠🌸 always....ts with  ")
    assert clean_draft(drawn, STARTUP, PROMPT) == 'mctgo T9 t9-x "I am into /home/mia/scratchpad, for sure"'


def test_a_text_that_is_the_banner_or_an_agents_output_is_no_draft() -> None:
    assert clean_draft("\n".join(BANNER[1:] + [P + "claudeissue --plugin-dir x"]), STARTUP, PROMPT) is None
    agent = ("claudeissue -n ep548 'You are a branch of the mail seat\n> \n> Your task: carry the calendar\n"
             "  DONE ep548\n\n✻ Brewed for 1m 8s · done 6:58 AM")
    assert clean_draft(agent, STARTUP, PROMPT) is None
    assert clean_draft("- \x1b]8;id=1;https://github.com/x\x1b\\x\x1b]8;;\x1b\\ is MERGED.", STARTUP, PROMPT) is None


def test_a_person_draft_without_screen_output_is_left_as_it_is() -> None:
    for words in (WORDS, 'mctgo T1 t1-x "two\nlines"', "git commit -m 'wip", "ls -la "):
        assert clean_draft(words, STARTUP, PROMPT) == words


def _draft(draft_id: str, text: str, pane_id: str = "%55", state: str = "parked") -> Draft:
    return Draft(id=draft_id, text=text, state=state, server_started=STARTED, pane_id=pane_id,
                 session="mctgo-2611220801", window=0, pane=0, cwd="/a/src/Miadi-18", in_view=False,
                 opened_at=1.0, changed_at=1.0, seen_at=1.0)


def _store(tmp_path: Path, *drafts: Draft) -> DraftStore:
    store = DraftStore(tmp_path)
    with store.locked() as kept:
        kept.extend(drafts)
    return store


def test_repair_cleans_the_words_dismisses_screens_and_says_what_it_did(tmp_path: Path) -> None:
    damaged = "\n".join([WORDS, *BANNER, *BANNER])
    store = _store(tmp_path, _draft("57cb77c6e77d", damaged), _draft("a56613bfb8d2", "\n".join(BANNER[1:]), "%9"),
                   _draft("c0ffee000001", "ls -la"))
    planned = repair(store, STARTUP, dry_run=True, now=5.0)
    assert [(e["id"], e["action"]) for e in planned] == [("57cb77c6e77d", "cleaned"), ("a56613bfb8d2", "dismissed")]
    assert {d.id: d.text for d in store.read()}["57cb77c6e77d"] == damaged  # a dry run touches nothing
    repair(store, STARTUP, now=6.0)
    drafts = {d.id: d for d in store.read()}
    assert drafts["57cb77c6e77d"].text == WORDS and drafts["57cb77c6e77d"].state == "parked"
    assert drafts["a56613bfb8d2"].state == "dismissed" and drafts["c0ffee000001"].text == "ls -la"
    events = [json.loads(line)["event_type"] for line in (tmp_path / "drafts" / "events.jsonl").read_text().splitlines()]
    assert "tide.draft.repaired" in events and "tide.draft.dismissed" in events
    assert repair(store, STARTUP, now=7.0) == []  # once repaired, nothing more to do


def test_the_repaired_words_replace_the_damaged_ones_at_the_prompt_without_enter(tmp_path: Path) -> None:
    damaged = "\n".join([WORDS, *BANNER, *BANNER])
    store = _store(tmp_path, _draft("57cb77c6e77d", damaged), _draft("b0b0b0b0b0b0", damaged, "%56"))
    changed = repair(store, STARTUP, now=6.0)
    views = {pane: PaneView("s", 0, 0, pane, "bash", "/w", False, pane_pid=4100) for pane in ("%55", "%56")}
    screens = {"%55": "\n".join([P + WORDS, *BANNER, P + damaged]), "%56": P + "git status"}
    sent: list[tuple[str, str]] = []
    done = repair_panes(store, changed, STARTUP, server_started=STARTED, panes=views,
                        read_screen=lambda pane, lines: screens[pane], keys=lambda pane, key: sent.append((pane, key)),
                        paste=lambda pane, text: sent.append((pane, "paste:" + text)), waiting_of=lambda pid: True)
    assert done == {"57cb77c6e77d": "put back at its prompt", "b0b0b0b0b0b0": "its prompt holds other words"}
    assert sent == [("%55", "C-e"), ("%55", "C-u"), ("%55", "C-l"), ("%55", "paste:" + WORDS)]  # no Enter
    assert {d.id: d.state for d in store.read()} == {"57cb77c6e77d": "parked", "b0b0b0b0b0b0": "parked"}


def test_a_pasted_buffer_holding_the_banner_after_its_closing_quote_is_replaced(tmp_path: Path) -> None:
    damaged = WORDS + ' end of it"\n' + BANNER[-1]  # mia's %34: the paste kept the newline, nothing ran
    store = _store(tmp_path, _draft("745e896625e9", damaged, "%34"))
    changed = repair(store, STARTUP, now=6.0, history=[])
    view = {"%34": PaneView("s", 0, 0, "%34", "bash", "/w", False, pane_pid=4100)}
    sent: list[tuple[str, str]] = []
    done = repair_panes(store, changed, STARTUP, server_started=STARTED, panes=view,
                        read_screen=lambda pane, lines: "\n".join([*BANNER, P + damaged]) + "\n",
                        keys=lambda pane, key: sent.append((pane, key)),
                        paste=lambda pane, text: sent.append((pane, "paste:" + text)), waiting_of=lambda pid: True)
    assert done == {"745e896625e9": "put back at its prompt"}
    assert sent[-1] == ("%34", "paste:" + WORDS + ' end of it"')


def test_a_restore_types_a_draft_back_once_its_shell_waits(tmp_path: Path) -> None:
    clock = {"now": 0.0}
    pasted: list[float] = []
    step = RestoreStep(action="draft", session="mctgo-2611220801", window=0, pane=0, session_id="", name="",
                       state="", command=WORDS, pane_id="%55")
    execute([step], settle=0.0, current_command=lambda pane: "bash", prompt_ready=lambda pane: True,
            paste=lambda pane, text: pasted.append(clock["now"]), shell_waits=lambda pane: clock["now"] >= 40,
            sleep=lambda seconds: clock.__setitem__("now", clock["now"] + seconds), clock=lambda: clock["now"])
    assert step.done == "typed: draft" and pasted and pasted[0] >= 41.5


def test_the_startup_output_of_a_login_shell_is_measured_in_a_terminal_of_its_own(tmp_path: Path) -> None:
    shell = tmp_path / "fake-login-shell"
    shell.write_text("#!/bin/sh\n[ -t 1 ] && printf ' \\n\\033[1mbanner of the account\\033[0m\\nab\\n'\nexit 0\n")
    shell.chmod(shell.stat().st_mode | stat.S_IEXEC)
    assert startup_output(str(shell), timeout=10) == {"banner of the account"}
    assert os.path.exists(shell)


def test_an_agent_box_whose_rows_claude_code_did_not_draw_is_no_box() -> None:
    from tide_runtime.pane_drafts import agent_box

    rule = "─" * 40
    real = "\n".join([rule, "❯\xa0fix the restore so it", "  keeps the box", "", "  and this", rule, "  footer"])
    assert agent_box(real) == "fix the restore so it\nkeeps the box\n\nand this"
    restored = "\n".join([rule, "❯\xa0", " ", *BANNER[1:], P + "claudeissue --plugin-dir x", "",
                          "  /remote-control is active · Continue here", rule, "❯"])
    assert agent_box(restored) is None  # pane %125 of mia, 2026-12-15: the banner was read as the box


def test_repair_dismisses_a_box_draft_holding_screen_output_and_keeps_a_persons(tmp_path: Path) -> None:
    junk = _draft("20b6bb2ffc7a", "\n".join(BANNER[1:] + [P + "claudeissue --plugin-dir x"]), "%125")
    junk.box = "claude"
    mine = _draft("aaaaaaaaaaaa", "please look at\n(the log) and say", "%126")
    mine.box = "claude"
    store = _store(tmp_path, junk, mine)
    changed = repair(store, STARTUP, now=6.0)
    assert [(e["id"], e["action"], e["box"]) for e in changed] == [("20b6bb2ffc7a", "dismissed", True)]
    done = repair_panes(store, changed, STARTUP, server_started=STARTED, panes={}, read_screen=lambda p, n: "",
                        keys=lambda p, k: None, paste=lambda p, t: None, waiting_of=lambda pid: True)
    assert done == {"20b6bb2ffc7a": "an agent's box, left as it shows"}
    assert {d.id: d.state for d in store.read()} == {"20b6bb2ffc7a": "dismissed", "aaaaaaaaaaaa": "parked"}


def test_words_a_banner_was_printed_over_come_back_from_the_drafts_history(tmp_path: Path) -> None:
    intact = WORDS + ' self-evolving ways to work... (where are stored these definitions ?)"'
    overlaid = WORDS + " self-e|_|  |_|_|\\__,_|🧠🌸 always....are stored these definitions ?)"
    edited_later = WORDS + " seen and rewritten since"  # the same draft: its first 80 characters agree
    store = _store(tmp_path, _draft("1c6abffbe869", overlaid), _draft("33af725c2564", WORDS + " try to |_|_|  |_|_|\\__,_|🧠🌸 always....nss"))
    changed = {e["id"]: e["after"] for e in repair(store, STARTUP, now=6.0, history=[("x", intact), ("x", overlaid)])}
    assert changed == {"1c6abffbe869": intact, "33af725c2564": WORDS + " try to "}
    store = _store(tmp_path / "b", _draft("1c6abffbe869", overlaid))
    changed = {e["id"]: e["after"] for e in repair(store, STARTUP, now=6.0, history=[("x", intact), ("x", edited_later)])}
    assert changed == {"1c6abffbe869": WORDS + " self-e"}  # the person changed it since: their last words stand
    older = WORDS + " self-evolving, an older state of the draft without those words"
    store = _store(tmp_path / "c", _draft("1c6abffbe869", overlaid))
    changed = {e["id"]: e["after"] for e in repair(store, STARTUP, now=6.0, history=[("x", older)])}
    assert changed == {"1c6abffbe869": WORDS + " self-e"}  # the words after the overwrite are not in it


def test_an_open_quote_above_a_prompt_drawn_into_a_line_is_no_draft() -> None:
    wrapped = "\n".join([P + WORDS, *BANNER, "/hom" + P + "ls"])  # the live prompt, drawn into a line
    assert draft_from_screen(wrapped + "\n", PROMPT) is None


# The banner comes early and .bashrc runs on: at boot it ran for minutes after it. 0.9.116 read the
# saved prompt with the banner joined as the draft in this rehearsal.
SLOW_RC = """sleep 1
printf ' \\n\\xf0\\x9f\\x8c\\x85 Inquiries functions loaded\\n __  __ _       \\n|_|  |_|_|\\\\__,_|always....\\n'
sleep 3
PS1='(base) mia@gaia:/w$ '
"""


@pytest.mark.skipif(not shutil.which("tmux"), reason="no tmux here")
def test_a_reboot_leaves_no_banner_in_a_draft_on_a_real_tmux_server(tmp_path: Path, monkeypatch) -> None:
    """The boot of 2026-12-13, rehearsed: tmux shows the screen it saved, an open quote at its last
    prompt, and the login shell prints its banner seconds later. The draft read is the live prompt's."""
    import time as clock

    from tide_runtime.pane_drafts import list_panes, tmux_server_started

    folder = tmp_path / "tmux"
    folder.mkdir()
    monkeypatch.setenv("TMUX_TMPDIR", str(folder))
    monkeypatch.delenv("TMUX", raising=False)
    (tmp_path / "saved").write_text(P.replace("/a/src/Miadi-18", "/w") + WORDS + "\n")
    (tmp_path / "rc").write_text(SLOW_RC)
    command = f"cat {tmp_path / 'saved'}; exec bash --noprofile --rcfile {tmp_path / 'rc'} -i"
    subprocess.run(["tmux", "new-session", "-d", "-s", "mctgo-2611220801", "-x", "160", "-y", "30",
                    "sh", "-c", command], check=True)
    try:
        store = DraftStore(tmp_path / "state")
        started = tmux_server_started()
        end = clock.monotonic() + 8
        while clock.monotonic() < end:
            observe(store, server_started=started, panes=list_panes(), now=clock.time())
            clock.sleep(0.25)
        texts = [d.text for d in store.read()]
        assert not any("Inquiries" in text or "always" in text for text in texts), texts
    finally:
        subprocess.run(["tmux", "kill-session", "-t", "mctgo-2611220801"], capture_output=True)


def test_a_draft_without_screen_output_is_never_repaired_whatever_its_shape(tmp_path: Path) -> None:
    redrawn = WORDS + ' "\n' + " " * 33 + WORDS + '"\nmore of the person\'s words'  # no banner, no prompt
    store = _store(tmp_path, _draft("33af725c2564", redrawn))
    assert repair(store, STARTUP, now=6.0, history=[]) == []


def test_a_draft_read_from_redrawn_rows_goes_back_to_its_last_clean_version(tmp_path: Path) -> None:
    clean = WORDS + ' "\nmiadi-tmux://mia@gaia/t8-bug-memory and the rest of the primer"'
    garbage = [WORDS + ' "   \n' + " " * 33 + WORDS + ' "\n' + " " * 33 + WORDS + ' "',  # 33af725c2564 at 08:50
               " " * 33 + WORDS + '\nthe rest of the primer"',  # 5f59917815d2: drawn from the prompt's column
               " " * 60 + "\n> ^C\n" + WORDS]  # 0c3aa1a28505
    for index, text in enumerate(garbage):
        draft_id = f"d{index:011d}"
        store = _store(tmp_path / str(index), _draft(draft_id, text))
        history = [(draft_id, clean), (draft_id, text), ("other", WORDS + " something else")]
        assert [(e["id"], e["after"]) for e in repair(store, STARTUP, now=6.0, history=history)] == [(draft_id, clean)]
    store = _store(tmp_path / "none", _draft("d99999999999", garbage[0]))
    assert repair(store, STARTUP, now=6.0, history=[]) == []  # nothing to go back to: left as it is


def test_the_observer_does_not_take_redrawn_rows_for_the_draft(tmp_path: Path) -> None:
    store = _store(tmp_path, _draft("33af725c2564", WORDS + ' and the primer"'))
    view = PaneView("mctgo-2611220801", 0, 0, "%55", "bash", "/a/src/Miadi-18", False, pane_pid=4100)
    screen = P + WORDS + ' "\n' + " " * 33 + WORDS + ' "\n'
    observe(store, server_started=STARTED, panes={"%55": view}, read_screen=lambda pane, lines: screen,
            now=10.0, prompt=PROMPT, session_id_of=lambda v: "", waiting_of=lambda pid: True)
    assert [d.text for d in store.read()] == [WORDS + ' and the primer"']


T7 = "mctgo T7 t7-event-driven-hooks-core-t2-2611110550"


def test_a_prompt_drawn_into_a_later_line_restarts_the_draft_there() -> None:
    version = T7 + ' "yesterday\nmore\n\x1b[A' + P + T7 + ' "yesterday\nmore and the end"'
    assert clean_draft(version, STARTUP, PROMPT) == T7 + ' "yesterday\nmore and the end"'


def test_a_redrawn_draft_goes_back_to_its_last_version_cleaned(tmp_path: Path) -> None:
    version = T7 + ' "yesterday\nmore\n\x1b[A' + P + T7 + ' "yesterday\nmore and the end"'
    redraw = " " * 65 + T7 + ' "yesterday'
    store = _store(tmp_path, _draft("0c3aa1a28505", redraw))
    changed = repair(store, STARTUP, now=6.0, history=[("0c3aa1a28505", version), ("0c3aa1a28505", redraw)])
    assert [e["after"] for e in changed] == [T7 + ' "yesterday\nmore and the end"']


def test_rows_a_longer_drawing_left_below_the_cursor_are_not_the_draft(tmp_path: Path) -> None:
    from tide_runtime.pane_drafts import without_stale_rows

    line = T7 + ' "the QR code opens the wrong tmux but I see episode-587 in the list but clearly the content'
    typed = line + " and when I type, not working; bring online something that works, no PR g"
    stale = " tmux but I see episode-587 in the list but clearly the content"
    assert without_stale_rows(typed + stale, stale) == typed
    assert without_stale_rows(typed + " and the words after", " and the words after") == typed + " and the words after"
    store = _store(tmp_path, _draft("1ce75c2eba1a", line, "%61"))
    rows = [P + typed[:70], typed[70:] + stale]
    view = PaneView("mctgo-2612150328", 0, 0, "%61", "bash", "/a/src/Miadi-18", True, pane_pid=4100,
                    cursor=(len(typed[70:]), 1))
    observe(store, server_started=STARTED, panes={"%61": view}, now=10.0, prompt=PROMPT,
            read_screen=lambda pane, lines: P + typed + stale + "\n", read_rows=lambda pane: "\n".join(rows),
            session_id_of=lambda v: "", waiting_of=lambda pid: True)
    assert [d.text for d in store.read()] == [typed]
    stored = _store(tmp_path / "stored", _draft("1ce75c2eba1a", typed + stale, "%61"))  # read so before 0.9.119
    observe(stored, server_started=STARTED, panes={"%61": view}, now=10.0, prompt=PROMPT,
            read_screen=lambda pane, lines: P + typed + stale + "\n", read_rows=lambda pane: "\n".join(rows),
            session_id_of=lambda v: "", waiting_of=lambda pid: True)
    assert [d.text for d in stored.read()] == [typed]
