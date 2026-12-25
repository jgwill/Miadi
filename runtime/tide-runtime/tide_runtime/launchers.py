# Ref: jgwill/Miadi#691
"""The shell aliases and functions that launch claude, which one launched an agent, and the
command that resumes an agent of each kind.

An agent's command line keeps the flags its launch alias expanded to (its MCP configs,
its plugin folders) and loses the alias name. A restore types the alias back with the
arguments that followed it, so the agent returns with the tools its alias loads.

The alias comes from ``MIADI_LAUNCH_ALIAS`` when the launcher exported it. Otherwise it is
inferred: each alias and simple function is expanded to the argv it produces, and the one
that brackets the agent's argv most specifically wins. With no match, argv itself is used.

Other agents resume through a rule of their kind (``RESUME_RULES``): codex, hermes and pi. A kind
with no rule resumes with nothing, and the restore skips it.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import json
import os
import re
import shlex
import subprocess

from tide_runtime.interrupted import BRIEFING_OPENING

# Code Mode: Claude Code works with its tools through code, for the agent started with this
# variable. Claude Code refuses to resume such a session without it (jgwill/Miadi#1082).
CODE_MODE_ENV = "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE"

AGENT = "claude"
_MARK = "__TIDE_LAUNCHERS_SPLIT__"
_ALIAS_LINE = re.compile(r"^alias ([^=\s]+)='(.*)'$")
_FUNCTION_HEADER = re.compile(r"^(\S+) \(\)\s*$")
_VARIABLE = re.compile(r"\$(\w+)|\$\{(\w+)\}")
_ASSIGNMENT = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*=")

# Flags that choose which conversation to open. A resume replaces them with its own.
_DROP_FLAGS = {"--continue", "-c", "--fork-session"}
_FLAGS_WITH_VALUE = {"--resume", "-r", "--session-id"}
_BRIEFING = re.compile(BRIEFING_OPENING)


@dataclass(frozen=True)
class Launcher:
    name: str
    prefix: tuple[str, ...]  # argv before the arguments typed after the launcher
    suffix: tuple[str, ...]  # argv after them


def read_shell_definitions(timeout: float = 20.0) -> tuple[str, str, dict[str, str]]:
    """``alias`` and ``declare -f`` output of an interactive bash, and its environment."""
    script = f"alias; echo {_MARK}; declare -f; echo {_MARK}; env"
    try:
        result = subprocess.run(
            ["bash", "-ic", script],
            capture_output=True,
            timeout=timeout,
            stdin=subprocess.DEVNULL,
        )
    except (OSError, subprocess.TimeoutExpired):
        return "", "", {}
    parts = result.stdout.decode(errors="replace").split(_MARK)
    if len(parts) < 3:
        return "", "", {}
    env: dict[str, str] = {}
    for line in parts[2].splitlines():
        key, sep, value = line.partition("=")
        if sep and key.isidentifier():
            env[key] = value
    return parts[0], parts[1], env


def parse_aliases(text: str, env: dict[str, str] | None = None) -> dict[str, list[str]]:
    """Alias name to its words, with ``$VAR`` expanded from ``env``."""
    env = env or {}
    aliases: dict[str, list[str]] = {}
    for line in text.splitlines():
        match = _ALIAS_LINE.match(line.strip())
        if not match:
            continue
        value = match.group(2).replace("'\\''", "'")
        value = _VARIABLE.sub(lambda m: env.get(m.group(1) or m.group(2), m.group(0)), value)
        try:
            words = shlex.split(value)
        except ValueError:
            continue
        while words and _ASSIGNMENT.match(words[0]):
            words = words[1:]
        if words:
            aliases[match.group(1)] = words
    return aliases


def parse_function_templates(text: str) -> dict[str, tuple[list[str], list[str]]]:
    """Functions whose body runs claude once with ``"$@"``: name to (prefix, suffix)."""
    templates: dict[str, tuple[list[str], list[str]]] = {}
    name: str | None = None
    body: list[str] = []
    for line in text.splitlines():
        header = _FUNCTION_HEADER.match(line)
        if header:
            name, body = header.group(1), []
            continue
        if name is None:
            continue
        if line == "}":
            template = _function_template(body)
            if template:
                templates[name] = template
            name = None
            continue
        body.append(line.strip())
    return templates


def _function_template(body: list[str]) -> tuple[list[str], list[str]] | None:
    calls = []
    for line in body:
        try:
            words = shlex.split(line.rstrip(";"))
        except ValueError:
            continue
        if words and words[0] == "command":
            words = words[1:]
        if words and words[0] == AGENT:
            calls.append(words)
    if len(calls) != 1 or calls[0].count("$@") != 1:
        return None
    words = calls[0]
    at = words.index("$@")
    return words[:at], words[at + 1:]


def build_launchers(aliases: dict[str, list[str]], functions: dict[str, tuple[list[str], list[str]]]) -> list[Launcher]:
    """Every alias and simple function that ends in claude, with the argv it produces."""

    def resolve(name: str, depth: int = 0) -> tuple[list[str], list[str]] | None:
        if depth > 10:
            return None
        if name in functions:
            prefix, suffix = functions[name]
            return list(prefix), list(suffix)
        words = aliases.get(name)
        if not words:
            return None
        head, rest = words[0], words[1:]
        if head == AGENT:
            return [AGENT, *rest], []
        inner = resolve(head, depth + 1)
        if inner is None:
            return None
        return [*inner[0], *rest], inner[1]

    launchers = []
    for name in sorted(set(aliases) | set(functions)):
        resolved = resolve(name)
        if resolved and resolved[0] and resolved[0][0] == AGENT:
            launchers.append(Launcher(name, tuple(resolved[0]), tuple(resolved[1])))
    return launchers


def load_launchers(timeout: float = 20.0) -> list[Launcher]:
    aliases_text, functions_text, env = read_shell_definitions(timeout)
    return build_launchers(parse_aliases(aliases_text, env), parse_function_templates(functions_text))


def _normalized(argv: list[str]) -> list[str]:
    if argv and Path(argv[0]).name == AGENT:
        return [AGENT, *argv[1:]]
    return list(argv)


def bracket(argv: list[str], launcher: Launcher) -> list[str] | None:
    """The arguments typed after ``launcher`` when it produced ``argv``, or None."""
    argv = _normalized(argv)
    head, tail = len(launcher.prefix), len(launcher.suffix)
    if len(argv) < head + tail or tuple(argv[:head]) != launcher.prefix:
        return None
    if tail and tuple(argv[len(argv) - tail:]) != launcher.suffix:
        return None
    return argv[head:len(argv) - tail]


def infer_launcher(argv: list[str], launchers: list[Launcher]) -> tuple[Launcher | None, list[str]]:
    """The most specific launcher that brackets ``argv``, and the arguments given to it."""
    best: tuple[int, Launcher, list[str]] | None = None
    for launcher in launchers:
        args = bracket(argv, launcher)
        if args is None:
            continue
        score = len(launcher.prefix) + len(launcher.suffix)
        if best is None or score > best[0]:
            best = (score, launcher, args)
    if best is None:
        return None, _normalized(argv)[1:]
    return best[1], best[2]


_NAME_FLAGS = {"-n", "--name", "--remote-control"}  # their value is a name, which may be anything


def starts_a_command(word: str, names: frozenset[str] | set[str]) -> bool:
    """True when ``word`` is where a second typed command begins: a launcher's name, alone or
    glued to the end of the word before it (``<session id>claudeissue``)."""
    if word in names:
        return True
    return any(word.endswith(name) and _SESSION_GLUED.match(word[:-len(name)]) for name in names)


_SESSION_GLUED = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


def strip_resume_flags(args: list[str], names: frozenset[str] | set[str] = frozenset()) -> list[str]:
    """Drop the flags that pick a conversation, so the resume can pick its own.

    ``--`` and every word after it are a first prompt (``mct new --prompt`` launches
    ``claude … -- "<prompt>"``): a restore must not send an old prompt again. Nor the briefing an
    earlier restore gave a session cut off by a power-off: it sits on the command line as a plain
    word, and T2 received the same briefing after four reboots on 2026-10-31.

    A word in ``names`` (the launchers) starts a second command that was typed onto the same shell
    line, so it and every word after it are dropped. claude reads the first of those words as a
    first prompt: from 2026-11-05 the restores typed a kept draft back and then the resume after
    it, and agents received ``claudeissue`` as a prompt at every restore while their command line
    grew by one copy of itself, to 322 words for one session by 2026-11-06.

    Nor a first prompt given as a plain word (``claude -n <name> "<prompt>"``): a word that is no
    option's value is that prompt. A finished seat launched that way received its brief again at
    every restore from 2026-12-09 (jgwill/Miadi#1263). Which words an option
    takes follows claude's own options: none for a switch, every word up to the next option for a
    list (``--add-dir a b``), one for any other, so an option this table does not know keeps its value.
    """
    kept: list[str] = []
    takes = 0  # words the option before may still take: 0 none, 1 one, -1 every word up to the next option
    index = 0
    while index < len(args):
        arg = args[index]
        if arg == "--":
            break
        is_option = arg.startswith("-") and arg != "-"
        after_name_flag = not is_option and takes != 0 and bool(kept) and kept[-1] in _NAME_FLAGS
        if names and not after_name_flag and starts_a_command(arg, names):
            break
        if arg in _DROP_FLAGS or arg.startswith(("--resume=", "--session-id=")) or (
                _BRIEFING.match(arg) and not after_name_flag):
            takes = 0 if is_option or takes == 1 else takes
            index += 1
            continue
        if arg in _FLAGS_WITH_VALUE:
            has_value = index + 1 < len(args) and not args[index + 1].startswith("-")
            if has_value and names and starts_a_command(args[index + 1], names):
                break
            takes = 0
            index += 2 if has_value else 1
            continue
        if is_option:
            kept.append(arg)
            takes = _words_taken(arg)
        elif takes:
            kept.append(arg)
            takes = 0 if takes == 1 else takes
        # else: the first prompt, which the conversation already holds
        index += 1
    return kept


# claude's options that take no value, and those that take every word up to the next option
# (claude --help, Claude Code 2.1.346). Any other option takes one word.
_CLAUDE_SWITCHES = frozenset({
    "--allow-account-switch", "--allow-dangerously-skip-permissions", "--ax-screen-reader", "--bg",
    "--background", "--bare", "--brief", "--chrome", "-c", "--continue", "--dangerously-skip-permissions",
    "--desktop", "--disable-slash-commands", "--exclude-dynamic-system-prompt-sections", "--fork-session",
    "--forward-subagent-text", "-h", "--help", "--ide", "--include-hook-events", "--include-partial-messages",
    "--no-chrome", "--no-session-persistence", "-p", "--print", "--replay-user-messages", "--restricted",
    "--safe-mode", "--strict-mcp-config", "--tmux", "--verbose", "-v", "--version",
})
_CLAUDE_LISTS = frozenset({
    "--add-dir", "--allowedTools", "--allowed-tools", "--disallowedTools", "--disallowed-tools", "--betas",
    "--file", "--mcp-config", "--tools",
})


def _words_taken(option: str) -> int:
    if "=" in option or option in _CLAUDE_SWITCHES:
        return 0
    return -1 if option in _CLAUDE_LISTS else 1


@dataclass(frozen=True)
class ResumeRule:
    """How an agent other than claude resumes one session from its command line.

    The flags that load the agent's model and tools are kept. The flags that choose a
    conversation or run a single prompt are dropped, and so are positional words, because a
    restore must not send an old prompt again. Only the commands in ``commands`` are kept as
    positional words: when ``commands`` is set, a process whose first word is another command
    (``hermes gateway run``) is not a session this rule resumes. A first positional word in
    ``not_sessions`` (``codex exec``) is not one either.

    The resume is ``program *kept session_flag id``, or ``program subcommand *kept id`` when the
    agent opens a session with a subcommand (``codex resume <id>``).
    """

    program: str  # what a person types
    session_flag: str = ""  # the flag that names the session to open
    values: frozenset[str] = frozenset()  # kept, with the value that follows
    drop: frozenset[str] = frozenset()  # dropped, alone
    drop_values: frozenset[str] = frozenset()  # dropped, with the value that follows
    optional_values: frozenset[str] = frozenset()  # dropped, with a value when one follows
    commands: frozenset[str] | None = None
    opens: frozenset[str] = frozenset()  # flags whose value is the session a running process holds
    subcommand: str = ""  # the subcommand that opens a session named by the positional after it
    not_sessions: frozenset[str] = frozenset()  # first positional words of runs that are not sessions
    # Python modules that run the program: ``python -m <module>``, or ``python -c <script>`` whose
    # text imports one (hermes-agent's launcher stub of 2026-12 has no word ``hermes``).
    entry_modules: frozenset[str] = frozenset()
    bare: bool = False  # a binding line with no command line still resumes, with the program alone
    new_only: frozenset[str] = frozenset()  # with a value: kept for a new session, dropped on a resume

    def program_start(self, argv: list[str]) -> int | None:
        """The index of the word that stands for the program, or None."""
        for index, arg in enumerate(argv):
            if Path(arg).name == self.program:
                return index
            if index and self.entry_modules:
                before = argv[index - 1]
                if before == "-m" and arg in self.entry_modules:
                    return index
                if before == "-c" and any(f"{module} import" in arg for module in self.entry_modules):
                    return index
        return None

    def _parse(self, args: list[str], *, resuming: bool = False) -> tuple[list[str], list[str]] | None:
        """The flags kept, in order with the command ``commands`` admits, and every positional
        word; None when the words say this is not a session the rule resumes."""
        kept: list[str] = []
        positionals: list[str] = []
        index = 0
        while index < len(args):
            arg = args[index]
            if arg == "--":  # the rest are messages
                break
            name = arg.partition("=")[0] if arg.startswith("--") else arg
            followed = index + 1 < len(args) and not args[index + 1].startswith("-")
            drop_values = self.drop_values | self.new_only if resuming else self.drop_values
            if name in self.drop or (name != arg and name in drop_values | self.optional_values):
                index += 1
            elif name in drop_values:
                index += 2
            elif name in self.optional_values:
                index += 2 if followed else 1
            elif name in self.values and name == arg:
                kept.extend(args[index:index + 2])
                index += 2
            elif arg.startswith("-"):
                kept.append(arg)
                index += 1
            else:
                if not positionals:
                    if arg in self.not_sessions:
                        return None
                    if self.commands is not None:
                        if arg not in self.commands:
                            return None
                        kept.append(arg)
                positionals.append(arg)
                index += 1
        return kept, positionals

    def resume(self, argv: list[str], session_id: str) -> list[str] | None:
        """The command that opens ``session_id`` again, or None when ``argv`` is not one."""
        if not session_id:
            return None
        if not argv and self.bare:
            kept: list[str] = []
        else:
            # The program is argv[0] or, under an interpreter, a later word (python3 .../bin/hermes).
            start = self.program_start(argv)
            if start is None:
                return None
            parsed = self._parse(argv[start + 1:], resuming=True)
            if parsed is None:
                return None
            kept = parsed[0]
        if self.subcommand:
            return [self.program, self.subcommand, *kept, session_id]
        return [self.program, *kept, self.session_flag, session_id]

    def start(self, argv: list[str]) -> list[str] | None:
        """The command that starts a new session as ``argv`` did, or None when ``argv`` names a session, holds
        a prompt or is not a session's command line."""
        start = self.program_start(argv)
        parsed = self._parse(argv[start + 1:]) if start is not None else None
        return [self.program, *parsed[0]] if parsed is not None and not parsed[1] else None

    def session_of(self, argv: list[str]) -> str:
        """The session a running command line holds when it names one, such as
        ``hermes --resume <id>`` or ``codex resume <id>``, else ``""``. A resumed hermes writes no
        binding line until its first turn, so this is how it is seen running before then."""
        start = self.program_start(argv)
        if start is None:
            return ""
        args = argv[start + 1:]
        parsed = self._parse(args)
        if parsed is None:
            return ""
        positionals = parsed[1]
        if self.subcommand and len(positionals) > 1 and positionals[0] == self.subcommand:
            return positionals[1]
        for index, arg in enumerate(args):
            name, equals, value = arg.partition("=")
            if name not in self.opens:
                continue
            if equals:
                return value
            if index + 1 < len(args) and not args[index + 1].startswith("-"):
                return args[index + 1]
        return ""


# Read from each agent's --help on gaia, 2026-09-28: hermes (hermes-agent d6269da7f), pi 0.87.1;
# codex from `codex --help` and `codex resume --help` 0.174.0 on eury, 2026-12-08.
RESUME_RULES: dict[str, ResumeRule] = {
    "codex": ResumeRule(
        program="codex",
        subcommand="resume",
        values=frozenset({"-c", "--config", "--enable", "--disable", "--remote", "--remote-auth-token-env",
                          "-m", "--model", "--local-provider", "-p", "--profile", "-s", "--sandbox",
                          "-C", "--cd", "--add-dir", "-a", "--ask-for-approval"}),
        # --worktree starts in a new worktree, --cloud and --env start a thread on Codex Cloud.
        drop=frozenset({"--last", "--all", "--include-non-interactive", "--worktree", "--cloud"}),
        drop_values=frozenset({"-i", "--image", "--env"}),
        not_sessions=frozenset({"exec", "e", "review", "login", "logout", "mcp", "plugin", "app-server",
                                "remote-control", "completion", "update", "doctor", "sandbox", "debug",
                                "apply", "a", "queue", "archive", "delete", "migrate-rollouts",
                                "migrate-nfs-db", "unarchive", "cloud", "exec-server", "features", "help",
                                "agents", "mcp-server"}),
        # The codex plugin writes no command line on the lines of a resume or an end.
        bare=True,
        # codex 0.180 ends a resume with "Cannot confirm --add-dir in the current workspace" unless the
        # session already holds that directory, and always when a permission flag stands beside it.
        new_only=frozenset({"--add-dir"}),
    ),
    "hermes": ResumeRule(
        program="hermes",
        session_flag="--resume",
        values=frozenset({"-m", "--model", "--provider", "-t", "--toolsets", "-s", "--skills",
                          "-p", "--profile", "--max-turns", "--source"}),
        drop=frozenset({"-Q", "--quiet"}),
        drop_values=frozenset({"-r", "--resume", "-q", "--query", "-z", "--oneshot", "--image"}),
        optional_values=frozenset({"-c", "--continue"}),
        commands=frozenset({"chat"}),
        opens=frozenset({"-r", "--resume"}),
        entry_modules=frozenset({"hermes_cli.main"}),
    ),
    "pi": ResumeRule(
        program="pi",
        session_flag="--session",
        values=frozenset({"--provider", "--model", "--system-prompt", "--append-system-prompt",
                          "--session-dir", "--models", "-t", "--tools", "-xt", "--exclude-tools",
                          "--thinking", "-e", "--extension", "--skill", "--prompt-template", "--theme",
                          "--use-theme", "--tui-mode"}),
        drop=frozenset({"-p", "--print", "-c", "--continue", "-r", "--resume", "--no-session"}),
        # --api-key: the binding line holds it redacted. --name: a later /name must survive.
        drop_values=frozenset({"--session", "--session-id", "--fork", "--mode", "--export",
                               "-n", "--name", "--api-key"}),
        optional_values=frozenset({"--list-models"}),
        opens=frozenset({"--session", "--session-id"}),
    ),
}


def started_in_code_mode(path: str) -> bool:
    """True when the transcript's last ``repl-mode`` record says Code Mode: Claude writes
    ``{"type":"repl-mode","replMode":true}`` when such a session starts, and refuses to resume it
    without CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1."""
    mode = False
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if '"repl-mode"' not in line:
                    continue
                try:
                    record = json.loads(line)
                except ValueError:
                    continue
                if isinstance(record, dict) and record.get("type") == "repl-mode":
                    mode = bool(record.get("replMode"))
    except OSError:
        return False
    return mode


def claude_in_code_mode(agent: dict, home: Path | None = None) -> bool:
    """Whether a Claude agent must be resumed in Code Mode: its process had the variable (read
    while it ran), or its transcript says it was started so (an agent found only on the binding
    line, whose process is gone)."""
    if agent.get("code_mode"):
        return True
    if str(agent.get("kind") or AGENT) != AGENT:
        return False
    path = str(agent.get("transcript_path") or "")
    session_id = str(agent.get("session_id") or "")
    if not path and session_id:
        found = sorted((home or Path.home()).glob(f".claude/projects/*/{session_id}.jsonl"))
        path = str(found[0]) if found else ""
    return bool(path) and started_in_code_mode(path)


MODEL_FALLBACK = "opus"


def account_model(model: str, *, state_path: Path | None = None, environ: dict | None = None) -> str:
    """The model a resume can run on this account.

    A model the plan reaches only with usage credits (Fable, Mythos: Claude Code's cached
    ``tengu_usage_overage_included_models``) becomes ``MIADI_TIDE_MODEL_FALLBACK`` (opus) when Claude
    Code's cached account says it cannot pay with credits (``credits_can_pay`` no). Otherwise Claude Code
    stops the resumed session at "Fable now runs on usage credits" before its first prompt: on 2026-12-05,
    after two crashes, the Episode 587 companion and ten other sessions waited there for a person's Enter.
    ``MIADI_TIDE_KEEP_MODEL=1`` keeps every model as launched.
    """
    environ = os.environ if environ is None else environ
    if environ.get("MIADI_TIDE_KEEP_MODEL") == "1" or not model:
        return model
    try:
        state = json.loads((state_path or Path.home() / ".claude.json").read_text())
    except (OSError, ValueError):
        return model
    utilization = ((state.get("cachedUsageUtilization") or {}).get("utilization") or {})
    can_pay = str((utilization.get("extra_usage") or {}).get("credits_can_pay") or "").lower()
    if can_pay not in ("no", "false"):
        return model
    flags = state.get("cachedFeatureFlags") or state.get("cachedGrowthBookFeatures") or {}
    names = flags.get("tengu_usage_overage_included_models") or ["Fable"]
    families = {str(name).split()[0].lower() for name in names if str(name).strip()}
    if any(family in model.lower() for family in families):
        return environ.get("MIADI_TIDE_MODEL_FALLBACK") or MODEL_FALLBACK
    return model


def with_account_model(command: list[str], **kwargs) -> tuple[list[str], str]:
    """``command`` with each ``--model`` the account cannot run replaced (``account_model``), and a note."""
    out: list[str] = []
    notes: list[str] = []
    i = 0
    while i < len(command):
        arg = command[i]
        if arg == "--model" and i + 1 < len(command):
            model = account_model(command[i + 1], **kwargs)
            if model != command[i + 1]:
                notes.append(f"{command[i + 1]} -> {model}, no usage credits")
            out += [arg, model]
            i += 2
            continue
        if arg.startswith("--model="):
            before = arg.split("=", 1)[1]
            model = account_model(before, **kwargs)
            if model != before:
                notes.append(f"{before} -> {model}, no usage credits")
            out.append(f"--model={model}")
            i += 1
            continue
        out.append(arg)
        i += 1
    return out, "; ".join(notes)


def resume_argv(agent: dict, launchers: list[Launcher]) -> tuple[list[str], str]:
    """``_resume_argv``, with a model the account cannot run replaced for a Claude session."""
    command, how = _resume_argv(agent, launchers)
    if command and str(agent.get("kind") or AGENT) == AGENT:
        command, note = with_account_model(command)
        if note:
            how = f"{how}; model {note}"
    return command, how


def _resume_argv(agent: dict, launchers: list[Launcher]) -> tuple[list[str], str]:
    """The command that resumes ``agent`` with its tools, and how it was chosen.

    An empty command means tide cannot resume this agent. The second value says why.
    """
    session_id = str(agent.get("session_id") or "")
    argv = [str(a) for a in agent.get("argv") or []]
    kind = str(agent.get("kind") or AGENT)
    if kind != AGENT:
        rule = RESUME_RULES.get(kind)
        if rule is None:
            return [], f"no resume rule for {kind}"
        command = rule.resume(argv, session_id)
        if command is None:
            return [], f"not a {kind} session the {kind} rule resumes"
        return command, f"{kind} rule"
    names = {launcher.name for launcher in launchers} | {AGENT}
    alias = str(agent.get("launch_alias") or "")
    if alias:
        names.add(alias)
        named = next((launcher for launcher in launchers if launcher.name == alias), None)
        args = bracket(argv, named) if named else None
        if args is not None:
            return [alias, *strip_resume_flags(args, names), "--resume", session_id], "launch alias"
    launcher, args = infer_launcher(argv, launchers)
    if launcher is not None:
        return [launcher.name, *strip_resume_flags(args, names), "--resume", session_id], "inferred alias"
    if not argv:
        return [AGENT, "--resume", session_id], "no command line"
    normalized = _normalized(argv)
    return [normalized[0], *strip_resume_flags(normalized[1:], names), "--resume", session_id], "command line"
