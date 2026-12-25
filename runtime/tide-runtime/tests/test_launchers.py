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
    command, how = resume_argv({"kind": "gemini", "session_id": "s", "argv": ["gemini", "--resume", "s"]}, [])
    assert command == [] and how == "no resume rule for gemini"


# Command lines as the codex plugin wrote them on eury (terminal_bindings.jsonl, 2026-11 and 12).
CODEX = ["/home/gmusic/.local/bin/codex"]
CODEX_ID = "01a25062-7872-76c2-8f33-23e39faf4067"


def test_codex_resumes_with_its_subcommand_keeping_model_and_config_and_dropping_the_prompt() -> None:
    agent = {"kind": "codex", "session_id": CODEX_ID,
             "argv": [*CODEX, "-m", "gpt-5.5", "--search", "-c", 'model_reasoning_effort="high"',
                      "--worktree", "--cloud", "--env", "e1", "-i", "shot.png", "fix the bug"]}
    argv, how = resume_argv(agent, _launchers())
    assert argv == ["codex", "resume", "-m", "gpt-5.5", "--search", "-c", 'model_reasoning_effort="high"', CODEX_ID]
    assert how == "codex rule"
    agent["argv"] = [*CODEX, "resume", "--all", "01a1e7b0-ffcb-7f21-acbf-e5b740563efb"]
    assert resume_argv(agent, [])[0] == ["codex", "resume", CODEX_ID]
    agent["argv"] = ["/home/mia/.nvm/versions/node/v24.22.2/bin/codex", "--dangerously-bypass-approvals-and-sandbox"]
    assert resume_argv(agent, [])[0] == ["codex", "resume", "--dangerously-bypass-approvals-and-sandbox", CODEX_ID]


def test_a_codex_resume_leaves_add_dir_out_and_a_new_session_keeps_it() -> None:
    # Guillaume's session of 2026-12-23 stayed down after the reboot of 2026-12-25: codex refused the flag.
    argv = [*CODEX, "--yolo", "--add-dir", "/a/src/Miadi", "--add-dir=/opt/eury"]
    assert resume_argv({"kind": "codex", "session_id": CODEX_ID, "argv": argv}, [])[0] == [
        "codex", "resume", "--yolo", CODEX_ID]
    assert RESUME_RULES["codex"].start(argv) == ["codex", *argv[1:]]


def test_a_codex_line_without_a_command_line_still_resumes_its_session() -> None:
    # The lines of a resume and of an end carry no argv: the session id is enough for `codex resume`.
    argv, how = resume_argv({"kind": "codex", "session_id": CODEX_ID, "argv": []}, [])
    assert argv == ["codex", "resume", CODEX_ID] and how == "codex rule"


def test_a_codex_exec_run_or_another_subcommand_is_not_a_session_to_resume() -> None:
    for argv in ([*CODEX, "exec", "--skip-git-repo-check", "Dis seulement le mot bonjour."],
                 [*CODEX, "e", "--json", "ok"], [*CODEX, "app-server"], [*CODEX, "mcp", "list"],
                 [*CODEX, "-m", "gpt-5.5", "review"]):
        command, how = resume_argv({"kind": "codex", "session_id": "s", "argv": argv}, [])
        assert command == [] and how == "not a codex session the codex rule resumes", argv


def test_hermes_started_through_its_launcher_stub_resumes_like_hermes() -> None:
    # hermes-agent's launcher stub of 2026-12: no word of the command line is `hermes`.
    stub = ["/home/mia/.hermes/tools/python-3.14.9+20261021-linux-x64/bin/python3", "-I", "-c",
            "import os, re, sys\nsys._hermes_pin_default_home = True\nfrom hermes_cli.main import main\nsys.exit(main())\n"]
    agent = {"kind": "hermes", "session_id": "20261203_222434_07c1ea", "argv": [*stub, "chat", "-m", "gpt-6-astra"]}
    argv, how = resume_argv(agent, [])
    assert argv == ["hermes", "chat", "-m", "gpt-6-astra", "--resume", "20261203_222434_07c1ea"]
    assert how == "hermes rule"
    gateway = resume_argv({"kind": "hermes", "session_id": "20260818_174323_411820", "argv": [*stub, "gateway", "run"]}, [])
    assert gateway == ([], "not a hermes session the hermes rule resumes")
    assert RESUME_RULES["hermes"].session_of([*stub, "--resume", "20261005_4"]) == "20261005_4"


def test_a_running_command_line_names_the_session_it_holds() -> None:
    hermes, pi = RESUME_RULES["hermes"], RESUME_RULES["pi"]
    assert hermes.session_of([*HERMES, "chat", "--yolo", "--resume", "20261005_1"]) == "20261005_1"
    assert hermes.session_of([*HERMES, "-r", "20261005_2"]) == "20261005_2"
    assert hermes.session_of([*HERMES, "--resume=20261005_3"]) == "20261005_3"
    assert hermes.session_of([*HERMES, "chat"]) == ""
    assert hermes.session_of([*HERMES, "gateway", "run", "--resume", "x"]) == ""
    assert pi.session_of([*PI, "--session-dir", "/s", "--session", "01a0"]) == "01a0"
    codex = RESUME_RULES["codex"]
    assert codex.session_of([*CODEX, "resume", CODEX_ID]) == CODEX_ID
    assert codex.session_of([*CODEX, "-m", "gpt-5.5", "resume", "--all", CODEX_ID]) == CODEX_ID
    assert codex.session_of([*CODEX, "resume", "--last"]) == ""
    assert codex.session_of([*CODEX, "exec", "resume", CODEX_ID]) == ""
    assert codex.session_of([*CODEX, "fix the bug"]) == ""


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
    # The person's own first prompt is in the conversation already (jgwill/Miadi#1263).
    assert strip_resume_flags(["-n", "t2", "a prompt of the person's"]) == ["-n", "t2"]


def test_the_first_prompts_a_restore_writes_are_never_sent_again() -> None:
    for word in ("/plan", "/plan You were cut off while your plan was waiting for my answer. Do not carry it out.",
                 "You were cut off while your question was waiting for my answer.",
                 "You were cut off while writing a plan. Finish it.",
                 "You were cut off while the plan you serve was waiting for my answer.",
                 "You were cut off while background work you started was still running."):
        assert strip_resume_flags(["--dangerously-skip-permissions", word]) == ["--dangerously-skip-permissions"]


def test_a_session_named_slash_plan_keeps_its_name() -> None:
    assert strip_resume_flags(["-n", "/plan"]) == ["-n", "/plan"]


def test_a_first_prompt_given_as_a_plain_word_is_not_sent_again_on_resume() -> None:
    # The seat of jgwill/Miadi#1263: launched with its brief as a plain word, it received it at every restore.
    kit = "/workspace/repos/jgwill/miadi-orchestration-kit/claude"
    own = ["--plugin-dir", f"{kit}/miadi-chronicle-episode-kit", "--plugin-dir", f"{kit}/ava-companion",
           "--model", "claude-opus-5-5", "-n", "t8-miadi-chronicle-019-tide-release-2612080708"]
    brief = "Read the brief at /srv/miadi/episodes/x/brief-261208.md and carry it out, step 1 to step 8."
    sid = "05bddf12-1284-4342-992f-d49743b71d4f"
    launchers = [*_launchers(), *build_launchers(
        parse_aliases("alias claudeissue='MIADI_LAUNCH_ALIAS=x MIADI_SESSION_ISSUE=1 claude '"), {})]
    for argv in (["claude", *own, brief], ["claude", *own, brief, "--resume", sid]):
        agent = {"session_id": sid, "launch_alias": "claudeissue", "argv": argv}
        assert resume_argv(agent, launchers)[0] == ["claudeissue", *own, "--resume", sid]
        assert resume_argv({"session_id": sid, "argv": argv}, [])[0] == ["claude", *own, "--resume", sid]


def test_an_option_keeps_the_words_claude_gives_it() -> None:
    # A switch takes no word, so the word after it is the first prompt.
    assert strip_resume_flags(["--dangerously-skip-permissions", "fix it", "--verbose"]) == [
        "--dangerously-skip-permissions", "--verbose"]
    # A list takes every word up to the next option, as claude reads it.
    assert strip_resume_flags(["--add-dir", "/a", "/b", "--mcp-config", "x.json", "y.json", "-n", "t", "go"]) == [
        "--add-dir", "/a", "/b", "--mcp-config", "x.json", "y.json", "-n", "t"]
    # Any other option takes one word, an option this table does not know included.
    assert strip_resume_flags(["--model", "haiku", "--some-new-option", "v", "--effort=high", "prompt"]) == [
        "--model", "haiku", "--some-new-option", "v", "--effort=high"]
    # A name, even one that reads like a prompt or a launcher, stays.
    assert strip_resume_flags(["--remote-control", "t1 x", "-n", "/plan"]) == ["--remote-control", "t1 x", "-n", "/plan"]
