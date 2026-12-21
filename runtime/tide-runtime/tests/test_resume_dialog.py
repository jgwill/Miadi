# Ref: jgwill/Miadi#1285
"""A resumed session comes back past Claude Code's "Resume this conversation?" dialog."""

from __future__ import annotations

from tide_runtime import agent_restore, agent_return
from tide_runtime.agent_return import accept_resume_dialogs, on_resume_dialog

# Claude Code 2.1.353 on hu, 2026-12-21, jgi's langfuse notes session (192 columns).
DIALOG = """
────────────────────────────────────────────────────────────────────────────────
  Resume this conversation?

  This conversation has been inactive for 2d 22h 22m and is 284k tokens long. Resuming it will use about 5% of your 5-hour usage limit.

  ❯ 1. Resume
    2. Start a new conversation  Claude can look this one up if you refer to it later

  enter to confirm · esc to resume


"""
# The same version with its /diff panel open on the right, at 120 columns: the panel opens a few seconds
# after the dialog, and its edge runs beside every row (captured on hu, 2026-12-21).
PANEL = """
                                                                      │ 1 +Subproject commit c767dcb1f677b4819a2ef5f1df
                                                                      │   +d79035225e4a81
──────────────────────────────────────────────────────────────────────│
  Resume this conversation?                                           │+24 files edited before this session (show)
                                                                      │
  This conversation has been inactive for 23d 19h and is 359.8k       │
  tokens long. Resuming it will use about 7% of your 5-hour usage     │
  limit.                                                              │
                                                                      │
  ❯ 1. Resume                                                         │
    2. Start a new conversation  Claude can look this one up if you   │
                                 refer to it later                    │
                                                                      │
  enter to confirm · esc to resume                                    │
"""
NEW_CHOSEN = DIALOG.replace("❯ 1. Resume", "  1. Resume").replace("  2. Start", "❯ 2. Start")
NARROW = DIALOG.replace("  enter to confirm · esc to resume", "  enter to confirm · esc to\n  resume")
QUOTED = DIALOG.rstrip() + """
────────────────────────────────────────────────────────────────────────────────
❯ a line a person is typing
────────────────────────────────────────────────────────────────────────────────
  ⏵⏵ bypass permissions on (shift+tab to cycle)
"""
FROM_SUMMARY = DIALOG.replace("1. Resume\n", "1. Resume from summary\n")


def _answer(screens: dict[str, str | None], **kw) -> tuple[list[tuple[str, str]], list[tuple[str, str]]]:
    keys: list[tuple[str, str]] = []
    answered = accept_resume_dialogs(panes=lambda: [(pane, "t8-" + pane[1:]) for pane in screens],
                                     screen_of=screens.get, key=lambda p, k: keys.append((p, k)),
                                     **{"own": "%1", **kw})
    return answered, keys


def test_the_dialog_is_read_with_resume_selected() -> None:
    assert on_resume_dialog(DIALOG)
    assert on_resume_dialog(NARROW)


def test_the_dialog_is_read_beside_the_diff_panel() -> None:
    assert on_resume_dialog(PANEL)
    assert not on_resume_dialog(PANEL.replace("❯ 1. Resume", "  1. Resume").replace("  2. Start", "❯ 2. Start"))
    typing = "─" * 120 + "\n❯ a line a person is typing\n" + "─" * 120 + "\n  ⏵⏵ auto mode on (shift+tab to cycle)\n"
    assert not on_resume_dialog(PANEL + typing)
    assert not on_resume_dialog(PANEL + "─" * 120 + "\n❯ \n" + "─" * 120 + "\n")


def test_what_is_not_the_waiting_dialog_is_not_read_as_one() -> None:
    assert not on_resume_dialog("")
    assert not on_resume_dialog("❯ \n")
    assert not on_resume_dialog(NEW_CHOSEN)  # a person is choosing a new conversation
    assert not on_resume_dialog(QUOTED)  # an Enter would send the person's line
    assert not on_resume_dialog(FROM_SUMMARY)  # another dialog, with another meaning


def test_resume_is_chosen_only_where_the_dialog_waits() -> None:
    answered, keys = _answer({"%17": DIALOG, "%2": QUOTED, "%3": NEW_CHOSEN, "%4": None, "%1": DIALOG})
    assert answered == [("%17", "t8-17")]
    assert keys == [("%17", "Enter")]


def test_dry_presses_nothing() -> None:
    assert _answer({"%17": DIALOG}, dry=True) == ([("%17", "t8-17")], [])


def test_a_restore_answers_it_while_it_waits_for_its_agents(monkeypatch) -> None:
    monkeypatch.setattr(agent_return, "accept_resume_dialogs", lambda: [("%17", "t8")])
    monkeypatch.setattr(agent_return, "accept_trust_prompts", lambda: [("%18", "t9", "/repo")])
    assert agent_restore.accept_trust() == [("%17", "t8"), ("%18", "t9", "/repo")]
