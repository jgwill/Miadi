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


def test_a_second_command_typed_onto_the_same_line_is_never_resumed() -> None:
    # t5-presession-draft-audience-2610310555, 2026-11-05 and 2026-11-06: a kept draft typed back,
    # then the resume typed after it. claude read the second "claudeissue" as a first prompt.
    sid = "d7ffa698-340e-4ab0-b9cd-c70f87857486"
    own = ["--plugin-dir", "/k", "-n", "t5", "--remote-control", "t5", "--dangerously-skip-permissions"]
    launchers = [*_launchers(), *build_launchers(
        parse_aliases("alias claudeissue='MIADI_LAUNCH_ALIAS=x MIADI_SESSION_ISSUE=1 claude '"), {})]
    once = ["claude", *own, "--resume", sid, "claudeissue", *own, "--resume", sid]
    twice = ["claude", *own, "--resume", sid, "claudeissue", *own, "--resume", f"{sid}claudeissue", *own,
             "claudeissue", *own, "--resume", sid]
    for argv in (once, twice):
        agent = {"session_id": sid, "launch_alias": "claudeissue", "argv": argv}
        assert resume_argv(agent, launchers)[0] == ["claudeissue", *own, "--resume", sid]
    # A name flag keeps its value, whatever it is.
    agent = {"session_id": "s", "argv": ["claude", "-n", "claudeyolo", "--model", "haiku"]}
    assert resume_argv(agent, _launchers())[0] == ["claude", "-n", "claudeyolo", "--model", "haiku", "--resume", "s"]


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

    said = [
        briefing(Work("sid", "2026-10-31T11:20:00Z", "If that is, I would expand", None, None)),
        briefing(Work("sid", "2026-10-31T11:20:00Z", "<task-notification> done", None, None)),
        # What releases before 0.9.73 wrote: agents still run with it on their command line.
        'gaia powered off while you were working on my request of 2026-10-31 07:20: "x". Check it, then finish it.',
    ]
    for line in said:
        args = ["--plugin-dir", "/k", "-n", "t2", line, "--resume", "9641541e-8103-47fa-90f0-98e526ac54f7",
                "--dangerously-skip-permissions"]
        assert strip_resume_flags(args) == ["--plugin-dir", "/k", "-n", "t2", "--dangerously-skip-permissions"]
    assert strip_resume_flags(["-n", "t2", "a prompt of the person's"]) == ["-n", "t2", "a prompt of the person's"]


def test_the_first_prompts_a_restore_writes_are_never_sent_again() -> None:
    for word in ("/plan", "/plan You were cut off while your plan was waiting for my answer. Do not carry it out.",
                 "You were cut off while your question was waiting for my answer.",
                 "You were cut off while writing a plan. Finish it.",
                 "You were cut off while the plan you serve was waiting for my answer.",
                 "You were cut off while background work you started was still running."):
        assert strip_resume_flags(["--dangerously-skip-permissions", word]) == ["--dangerously-skip-permissions"]


def test_a_session_named_slash_plan_keeps_its_name() -> None:
    assert strip_resume_flags(["-n", "/plan"]) == ["-n", "/plan"]
