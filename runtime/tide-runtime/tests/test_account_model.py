# Ref: jgwill/Miadi#1183
"""A resume never stops at "Fable now runs on usage credits" on an account that cannot pay with credits.

On 2026-12-05 gaia crashed twice. The restore resumed the Episode 587 companion and ten other sessions with
`--model claude-fable-5-2`, and Claude Code stopped each one at that dialog before its first prompt."""

from __future__ import annotations

import json
from pathlib import Path

from tide_runtime.agent_return import accept_credit_switches, on_credits_dialog
from tide_runtime.launchers import Launcher, account_model, resume_argv, with_account_model

NO_CREDITS = {"cachedUsageUtilization": {"utilization": {"extra_usage": {"credits_can_pay": "no"}}},
              "cachedFeatureFlags": {"tengu_usage_overage_included_models": ["Fable", "Fable 5.2", "Mythos 5.2"]}}
DIALOG = """● Background shell command didn't finish before the previous session ended
 Fable now runs on usage credits

 Fable was included in Pro as a promotion until November 16, and now requires usage credits.

 You don't have usage credits yet.

 ❯ Switch to Opus 5.5 and continue
   Set up usage credits on claude.ai

 Enter to confirm · Esc to cancel
"""


def _state(tmp_path: Path, data: dict) -> Path:
    path = tmp_path / ".claude.json"
    path.write_text(json.dumps(data))
    return path


def test_a_credits_only_model_becomes_opus_when_the_account_cannot_pay(tmp_path: Path) -> None:
    path = _state(tmp_path, NO_CREDITS)
    assert account_model("claude-fable-5-2", state_path=path, environ={}) == "opus"
    assert account_model("mythos-5-2", state_path=path, environ={}) == "opus"
    assert account_model("claude-opus-5-5", state_path=path, environ={}) == "claude-opus-5-5"
    assert account_model("claude-fable-5-2", state_path=path, environ={"MIADI_TIDE_MODEL_FALLBACK": "sonnet"}) == "sonnet"
    assert account_model("claude-fable-5-2", state_path=path, environ={"MIADI_TIDE_KEEP_MODEL": "1"}) == "claude-fable-5-2"


def test_an_account_that_can_pay_or_says_nothing_keeps_its_model(tmp_path: Path) -> None:
    paying = {**NO_CREDITS, "cachedUsageUtilization": {"utilization": {"extra_usage": {"credits_can_pay": "yes"}}}}
    assert account_model("claude-fable-5-2", state_path=_state(tmp_path, paying), environ={}) == "claude-fable-5-2"
    assert account_model("claude-fable-5-2", state_path=_state(tmp_path, {}), environ={}) == "claude-fable-5-2"
    assert account_model("claude-fable-5-2", state_path=tmp_path / "missing.json", environ={}) == "claude-fable-5-2"


def test_both_spellings_of_the_model_flag_are_replaced(tmp_path: Path) -> None:
    path = _state(tmp_path, NO_CREDITS)
    command, note = with_account_model(["claudeissue", "--model", "claude-fable-5-2", "--model=fable", "--resume", "x"],
                                       state_path=path, environ={})
    assert command == ["claudeissue", "--model", "opus", "--model=opus", "--resume", "x"]
    assert "claude-fable-5-2 -> opus" in note


def test_the_resume_command_of_a_fable_session_runs_on_opus(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    _state(tmp_path, NO_CREDITS)
    agent = {"kind": "claude", "session_id": "84d6f01c", "launch_alias": "claudeissue",
             "argv": ["claude", "--model", "claude-fable-5-2", "--plugin-dir", "/kit"]}
    command, how = resume_argv(agent, [Launcher("claudeissue", ("claude",), ())])
    assert command[:3] == ["claudeissue", "--model", "opus"] and command[-2:] == ["--resume", "84d6f01c"]
    assert "no usage credits" in how


def test_the_dialog_is_recognised_only_with_the_switch_selected() -> None:
    assert on_credits_dialog(DIALOG)
    assert not on_credits_dialog(DIALOG.replace("❯ Switch to Opus 5.5 and continue", "  Switch to Opus 5.5 and continue")
                                 .replace("  Set up usage credits", "❯ Set up usage credits"))
    assert not on_credits_dialog("❯ \n  ⏵⏵ bypass permissions on")


def test_the_switch_is_accepted_in_each_stopped_pane_but_never_its_own() -> None:
    pressed: list[str] = []
    screens = {"%9": DIALOG, "%16": DIALOG, "%20": "❯ \n"}
    answered = accept_credit_switches(panes=lambda: [("%9", "episode-587-mia-companion"), ("%16", "gaia"), ("%20", "t8")],
                                      screen_of=screens.get, press=pressed.append, own="%16", cannot_pay=lambda: True)
    assert pressed == ["%9"] and answered == [("%9", "episode-587-mia-companion")]
    assert accept_credit_switches(panes=lambda: [("%9", "x")], screen_of=screens.get, press=pressed.append, own="",
                                  cannot_pay=lambda: False) == []
    assert accept_credit_switches(panes=lambda: [("%9", "x")], screen_of=screens.get, press=pressed.append, own="",
                                  cannot_pay=lambda: True, dry=True) == [("%9", "x")] and pressed == ["%9"]
