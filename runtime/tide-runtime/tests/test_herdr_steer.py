# Ref: jgwill/Miadi#265
"""Tests for the herdr steering seam — the write side (`send_line`, `read_pane`).

Mirrors tests/test_herdr.py style: plain pytest, an injected command runner, no
live herdr and no Textual. Every argv is asserted to be a list[str] so the
no-shell security requirement (mirrored from herdr.ts) is verified, not assumed.
"""

from __future__ import annotations

import json

from tide_runtime.herdr import (
    HerdrReadResult,
    HerdrResult,
    HerdrSteerResult,
    build_agent_send_command,
    build_pane_send_keys_command,
    read_pane,
    send_line,
)


class ScriptedRunner:
    """Injected herdr runner returning queued results in order, recording argv."""

    def __init__(self, results: list[HerdrResult]) -> None:
        self._results = list(results)
        self.calls: list[list[str]] = []

    def __call__(self, command: list[str]) -> HerdrResult:
        # No-shell contract: the runner is always handed an argv list of strings.
        assert isinstance(command, list)
        assert all(isinstance(part, str) for part in command)
        self.calls.append(list(command))
        if self._results:
            return self._results.pop(0)
        return HerdrResult(returncode=0, stdout="", stderr="")


def _ok() -> HerdrResult:
    return HerdrResult(returncode=0, stdout="", stderr="")


# --- argv builders -----------------------------------------------------------


def test_build_agent_send_command_shape(monkeypatch) -> None:
    monkeypatch.setenv("TIDE_HERDR_BIN", "/opt/herdr")
    assert build_agent_send_command("w2:pE", "hello world") == [
        "/opt/herdr", "agent", "send", "w2:pE", "hello world",
    ]


def test_build_pane_send_keys_command_shape(monkeypatch) -> None:
    monkeypatch.setenv("TIDE_HERDR_BIN", "/opt/herdr")
    assert build_pane_send_keys_command("w2:pE", "Enter") == [
        "/opt/herdr", "pane", "send-keys", "w2:pE", "Enter",
    ]


def test_builders_default_to_herdr_on_path(monkeypatch) -> None:
    monkeypatch.delenv("TIDE_HERDR_BIN", raising=False)
    assert build_agent_send_command("p", "t")[0] == "herdr"
    assert build_pane_send_keys_command("p", "Enter")[0] == "herdr"


# --- send_line ---------------------------------------------------------------


def test_send_line_runs_send_then_enter_in_order() -> None:
    runner = ScriptedRunner([_ok(), _ok()])
    result = send_line("w2:pE", "y", runner=runner)

    assert isinstance(result, HerdrSteerResult)
    assert result.ok is True
    assert result.submitted is True
    assert result.target == "w2:pE"
    assert result.text == "y"
    assert len(runner.calls) == 2
    # order: the literal `agent send` first, the `pane send-keys Enter` second
    assert runner.calls[0][1:4] == ["agent", "send", "w2:pE"]
    assert runner.calls[0][4] == "y"
    assert runner.calls[1][1:] == ["pane", "send-keys", "w2:pE", "Enter"]
    assert result.literal_command == runner.calls[0]
    assert result.submit_command == runner.calls[1]


def test_send_line_respects_tide_herdr_bin(monkeypatch) -> None:
    monkeypatch.setenv("TIDE_HERDR_BIN", "/opt/herdr")
    runner = ScriptedRunner([_ok(), _ok()])
    send_line("w2:pE", "y", runner=runner)
    assert runner.calls[0][0] == "/opt/herdr"
    assert runner.calls[1][0] == "/opt/herdr"


def test_send_line_submit_false_types_only_no_enter() -> None:
    runner = ScriptedRunner([_ok()])
    result = send_line("w2:pE", "draft text", submit=False, runner=runner)

    assert result.ok is True
    assert result.submitted is False
    assert result.submit_command is None
    assert len(runner.calls) == 1
    assert runner.calls[0][1:3] == ["agent", "send"]


def test_send_line_send_failure_names_agent_send_and_skips_enter() -> None:
    runner = ScriptedRunner([HerdrResult(returncode=1, stdout="", stderr="no such pane")])
    result = send_line("gone:pX", "y", runner=runner)

    assert result.ok is False
    assert result.submitted is False
    assert "agent send failed" in result.error
    assert "no such pane" in result.error
    # once the literal send failed, the Enter step is never attempted
    assert len(runner.calls) == 1


def test_send_line_enter_failure_names_enter_step_and_warns_unsubmitted() -> None:
    runner = ScriptedRunner([_ok(), HerdrResult(returncode=1, stdout="", stderr="enter boom")])
    result = send_line("w2:pE", "y", runner=runner)

    assert result.ok is False
    assert result.submitted is False
    assert "pane send-keys Enter failed" in result.error
    assert "left unsubmitted" in result.error
    assert "enter boom" in result.error
    assert len(runner.calls) == 2


def test_send_line_filenotfound_degrades_gracefully() -> None:
    def raising(command: list[str]) -> HerdrResult:
        raise FileNotFoundError(command[0])

    result = send_line("w2:pE", "y", runner=raising)
    assert result.ok is False
    assert result.submitted is False
    assert "agent send failed" in result.error


def test_send_line_never_shells_injection_text_stays_one_argv() -> None:
    seen: dict[str, object] = {}

    def capture(command: list[str]) -> HerdrResult:
        seen["command"] = command
        return _ok()

    send_line("w2:pE", "y; rm -rf /", submit=False, runner=capture)
    command = seen["command"]
    assert isinstance(command, list)
    # the injection-looking text is a single argv element — never shell-parsed
    assert command[-1] == "y; rm -rf /"


# --- read_pane ---------------------------------------------------------------


def test_read_pane_parses_nested_result_envelope() -> None:
    payload = json.dumps({"result": {"read": {"text": "line1\nline2"}}})
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout=payload, stderr="")])
    result = read_pane("w2:pE", lines=12, runner=runner)

    assert isinstance(result, HerdrReadResult)
    assert result.available is True
    assert result.text == "line1\nline2"
    # argv carries the read verb plus the source + lines flags
    assert runner.calls[0][1:4] == ["agent", "read", "w2:pE"]
    assert "--source" in runner.calls[0]
    assert "recent" in runner.calls[0]
    assert "--lines" in runner.calls[0]
    assert "12" in runner.calls[0]


def test_read_pane_tolerates_bare_read_envelope() -> None:
    payload = json.dumps({"read": {"text": "bare read"}})
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout=payload, stderr="")])
    result = read_pane("w2:pE", runner=runner)
    assert result.available is True
    assert result.text == "bare read"


def test_read_pane_tolerates_bare_text() -> None:
    payload = json.dumps({"text": "just text"})
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout=payload, stderr="")])
    result = read_pane("w2:pE", runner=runner)
    assert result.available is True
    assert result.text == "just text"


def test_read_pane_respects_source_argument() -> None:
    payload = json.dumps({"result": {"read": {"text": "full scrollback"}}})
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout=payload, stderr="")])
    read_pane("w2:pE", lines=30, source="full", runner=runner)
    assert "full" in runner.calls[0]
    assert "recent" not in runner.calls[0]


def test_read_pane_respects_tide_herdr_bin(monkeypatch) -> None:
    monkeypatch.setenv("TIDE_HERDR_BIN", "/opt/herdr")
    payload = json.dumps({"result": {"read": {"text": "x"}}})
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout=payload, stderr="")])
    read_pane("w2:pE", runner=runner)
    assert runner.calls[0][0] == "/opt/herdr"


def test_read_pane_degrades_on_nonzero_exit() -> None:
    runner = ScriptedRunner([HerdrResult(returncode=1, stdout="", stderr="no server")])
    result = read_pane("w2:pE", runner=runner)
    assert result.available is False
    assert result.text == ""


def test_read_pane_degrades_on_filenotfound() -> None:
    def raising(command: list[str]) -> HerdrResult:
        raise FileNotFoundError(command[0])

    result = read_pane("w2:pE", runner=raising)
    assert result.available is False
    assert result.text == ""


def test_read_pane_degrades_on_non_json() -> None:
    runner = ScriptedRunner([HerdrResult(returncode=0, stdout="not json at all", stderr="")])
    result = read_pane("w2:pE", runner=runner)
    assert result.available is False
    assert result.text == ""
