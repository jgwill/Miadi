# Ref: jgwill/Miadi#691
"""A resume comes back with the launch alias, and so with the tools that alias loads."""

from __future__ import annotations

from tide_runtime.launchers import (
    build_launchers,
    infer_launcher,
    parse_aliases,
    parse_function_templates,
    RESUME_RULES,
    resume_argv,
    strip_resume_flags,
)

ALIASES = """
alias ll='ls -l'
alias claudeyolochronicle='claudeyolo --mcp-config $MIADI_SRC/etc/mcp-config-voice.json $MIADI_SRC/etc/mcp-config-mw-ilex.json '
alias claudeyolochroniclehoncho='claudeyolochronicle --mcp-config /home/mia/workspace/.mcp.honcho.json'
alias clauderesume='claude --resume'
alias claudeissue='MIADI_LAUNCH_ALIAS=${MIADI_LAUNCH_ALIAS:-claudeissue} MIADI_SESSION_ISSUE=1 claude'
alias quoted='claude --append-system-prompt '\\''be brief'\\'''
"""

FUNCTIONS = """claudeyolo ()
{
    claude "$@" --dangerously-skip-permissions
}
twocalls ()
{
    claude --version;
    claude "$@"
}
"""

ENV = {"MIADI_SRC": "/src/Miadi"}
VOICE = "/src/Miadi/etc/mcp-config-voice.json"
WHEEL = "/src/Miadi/etc/mcp-config-mw-ilex.json"
HONCHO = "/home/mia/workspace/.mcp.honcho.json"


def _launchers():
    return build_launchers(parse_aliases(ALIASES, ENV), parse_function_templates(FUNCTIONS))


def test_aliases_resolve_through_functions_to_the_argv_they_produce() -> None:
    launchers = {launcher.name: launcher for launcher in _launchers()}
    assert "ll" not in launchers
    assert "twocalls" not in launchers  # two claude calls: no single template
    assert launchers["claudeyolo"].prefix == ("claude",)
    assert launchers["claudeyolo"].suffix == ("--dangerously-skip-permissions",)
    assert launchers["claudeyolochroniclehoncho"].prefix == (
        "claude", "--mcp-config", VOICE, WHEEL, "--mcp-config", HONCHO)
    assert launchers["quoted"].prefix == ("claude", "--append-system-prompt", "be brief")


def test_the_most_specific_launcher_wins_and_keeps_the_arguments_typed_after_it() -> None:
    argv = ["/home/mia/.local/bin/claude", "--mcp-config", VOICE, WHEEL, "--mcp-config", HONCHO,
            "--plugin-dir", "/kit/claude/mia-episode-companion", "--resume",
            "--dangerously-skip-permissions"]
    launcher, args = infer_launcher(argv, _launchers())
    assert launcher is not None and launcher.name == "claudeyolochroniclehoncho"
    assert args == ["--plugin-dir", "/kit/claude/mia-episode-companion", "--resume"]


def test_resume_types_the_alias_with_its_own_arguments_and_the_session() -> None:
    agent = {"session_id": "b6ffbf6a", "argv": ["claude", "--mcp-config", VOICE, WHEEL,
             "--plugin-dir", "/p", "--resume", "--dangerously-skip-permissions"]}
    argv, how = resume_argv(agent, _launchers())
    assert argv == ["claudeyolochronicle", "--plugin-dir", "/p", "--resume", "b6ffbf6a"]
    assert how == "inferred alias"


def test_an_exported_launch_alias_wins_when_it_still_matches() -> None:
    agent = {"session_id": "s", "launch_alias": "claudeyolo",
             "argv": ["claude", "--mcp-config", VOICE, WHEEL, "--dangerously-skip-permissions"]}
    argv, how = resume_argv(agent, _launchers())
    assert argv == ["claudeyolo", "--mcp-config", VOICE, WHEEL, "--resume", "s"]
    assert how == "launch alias"


def test_without_a_launcher_the_command_line_itself_resumes() -> None:
    agent = {"session_id": "s", "argv": ["claude", "--model", "haiku", "--fork-session", "-r", "old"]}
    argv, how = resume_argv(agent, [])
    assert argv == ["claude", "--model", "haiku", "--resume", "s"]
    assert how == "command line"
    assert resume_argv({"session_id": "s"}, [])[0] == ["claude", "--resume", "s"]


def test_strip_resume_flags_drops_every_way_of_choosing_a_conversation() -> None:
    assert strip_resume_flags(["--resume", "abc", "-c", "--session-id=x", "--model", "haiku", "--resume"]) == [
        "--model", "haiku"]


def test_a_first_prompt_after_double_dash_is_not_sent_again_on_resume() -> None:
    # mct new --remote --prompt: claude … -n <session> --remote-control <session> -- "<prompt>"
    args = ["--plugin-dir", "/kit/a", "-n", "t1-x", "--remote-control", "t1-x", "--", "Read app/tide/AGENTS.md", "-c"]
    assert strip_resume_flags(args) == ["--plugin-dir", "/kit/a", "-n", "t1-x", "--remote-control", "t1-x"]
    agent = {"session_id": "s", "argv": ["claude", "--model", "haiku", "--", "primer"]}
    assert resume_argv(agent, [])[0] == ["claude", "--model", "haiku", "--resume", "s"]


HERMES = ["/home/mia/.hermes/hermes-agent/venv/bin/python3", "/home/mia/.hermes/hermes-agent/venv/bin/hermes"]
PI = ["/home/mia/.nvm/versions/node/v24.18.0/bin/node", "/home/mia/.nvm/versions/node/v24.18.0/bin/pi"]


def test_hermes_resumes_by_id_keeping_its_model_and_dropping_the_one_shot_prompt() -> None:
    agent = {"kind": "hermes", "session_id": "20260928_191702_8433df",
             "argv": [*HERMES, "-p", "laskmi", "chat", "-Q", "-q", "Reply with ok.", "-m", "gpt-6-astra",
                      "--yolo", "--resume", "20260927_063347_f9c040", "--continue"]}
    argv, how = resume_argv(agent, _launchers())
    assert argv == ["hermes", "-p", "laskmi", "chat", "-m", "gpt-6-astra", "--yolo",
                    "--resume", "20260928_191702_8433df"]
    assert how == "hermes rule"
    agent["argv"] = [*HERMES, "--resume", "20260927_063347_f9c040"]
    assert resume_argv(agent, [])[0] == ["hermes", "--resume", "20260928_191702_8433df"]


def test_a_hermes_gateway_is_not_a_session_to_resume() -> None:
    for argv in ([*HERMES, "gateway", "run"], [HERMES[0], "-m", "hermes_cli.main", "gateway", "run"]):
        command, how = resume_argv({"kind": "hermes", "session_id": "cron_1", "argv": argv}, [])
        assert command == []
        assert how == "not a hermes session the hermes rule resumes"


def test_pi_opens_its_session_again_with_its_flags_and_without_old_messages() -> None:
    agent = {"kind": "pi", "session_id": "01a0ea4d-b392-738e-b3b6-c78d3a4f385b",
             "argv": [*PI, "--session-dir", "/s", "--session-id", "old", "--model=gpt-5", "-e", "/x/ext.ts",
                      "--name", "a6", "--no-context-files", "-p", "fix the bug", "--", "and this"]}
    argv, how = resume_argv(agent, _launchers())
    assert argv == ["pi", "--session-dir", "/s", "--model=gpt-5", "-e", "/x/ext.ts", "--no-context-files",
                    "--session", "01a0ea4d-b392-738e-b3b6-c78d3a4f385b"]
    assert how == "pi rule"


def test_a_kind_without_a_rule_resumes_with_nothing() -> None:
    command, how = resume_argv({"kind": "codex", "session_id": "s", "argv": ["codex", "resume", "s"]}, [])
    assert command == [] and how == "no resume rule for codex"


def test_a_running_command_line_names_the_session_it_holds() -> None:
    hermes, pi = RESUME_RULES["hermes"], RESUME_RULES["pi"]
    assert hermes.session_of([*HERMES, "chat", "--yolo", "--resume", "20261005_1"]) == "20261005_1"
    assert hermes.session_of([*HERMES, "-r", "20261005_2"]) == "20261005_2"
    assert hermes.session_of([*HERMES, "--resume=20261005_3"]) == "20261005_3"
    assert hermes.session_of([*HERMES, "chat"]) == ""
    assert hermes.session_of([*HERMES, "gateway", "run", "--resume", "x"]) == ""
    assert pi.session_of([*PI, "--session-dir", "/s", "--session", "01a0"]) == "01a0"


def test_a_briefing_an_earlier_restore_gave_is_never_sent_again() -> None:
    from tide_runtime.interrupted import Work, briefing
    from tide_runtime.launchers import strip_resume_flags

    said = briefing(Work("sid", "2026-10-31T11:20:00Z", "If that is, I would expand", None, None), host="gaia")
    args = ["--plugin-dir", "/k", "-n", "t2", said, "--resume", "9641541e-8103-47fa-90f0-98e526ac54f7",
            "--dangerously-skip-permissions"]
    assert strip_resume_flags(args) == ["--plugin-dir", "/k", "-n", "t2", "--dangerously-skip-permissions"]
    assert strip_resume_flags(["-n", "t2", "a prompt of the person's"]) == ["-n", "t2", "a prompt of the person's"]


# eury, 2026-10-30 (jgwill/miadi-orchestration-kit#114): one agent, started as plain claude.

def test_a_bare_claude_comes_back_as_claude_not_as_an_alias_that_only_sets_variables() -> None:
    argv, how = resume_argv({"session_id": "adc302f1", "argv": ["claude"]}, _launchers())
    assert argv == ["claude", "--resume", "adc302f1"]
    assert how == "command line"


def test_an_alias_that_chooses_the_conversation_is_never_typed_back() -> None:
    resumed = ["claude", "--resume", "adc302f1"]
    assert resume_argv({"session_id": "adc302f1", "argv": resumed}, _launchers()) == (
        ["claude", "--resume", "adc302f1"], "command line")
    named = {"session_id": "adc302f1", "launch_alias": "clauderesume", "argv": resumed}
    assert resume_argv(named, _launchers())[0] == ["claude", "--resume", "adc302f1"]


def test_an_exported_alias_that_only_sets_variables_still_comes_back_by_its_name() -> None:
    agent = {"session_id": "s", "launch_alias": "claudeissue", "argv": ["claude"]}
    assert resume_argv(agent, _launchers()) == (["claudeissue", "--resume", "s"], "launch alias")
