# Ref: jgwill/Miadi#1162
"""The account a terminal runs in, from the reader to the contract unchanged.

The contract half is packages/tide-contract (TideAccount, $defs/account, test/account.test.ts).
Here the runtime writes the account on a live pane, a terminal row and the agent in a pane,
and each record is checked against the contract's own schema.
"""

from __future__ import annotations

import json
import os
import pwd
import re
import socket
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from tide_runtime.account import account_from_record, local_account
from tide_runtime.context_engine import ContextEngine, _dict_to_snapshot
from tide_runtime.domain_detector import DomainDetector
from tide_runtime.models import ContextSnapshot
from tide_runtime.pane_agents import PaneAgentResolver, agent_from_binding
from tide_runtime.terminal_inventory import TerminalInventory

_SCHEMA = Path(__file__).resolve().parents[3] / "packages" / "tide-contract" / "schema" / "tide-api.schema.json"
GUILLAUME = {"host": "gaia", "user": "guillaume"}


def _schema() -> dict:
    return json.loads(_SCHEMA.read_text())


def _conforms(account: object, record_def: str) -> None:
    """The account matches the definition the contract's record points at."""
    defs = _schema()["$defs"]
    ref = defs[record_def]["properties"]["account"]["$ref"]
    definition = defs[ref.rsplit("/", 1)[-1]]
    assert isinstance(account, dict)
    assert sorted(account) == sorted(definition["required"]) == sorted(definition["properties"])
    for key, prop in definition["properties"].items():
        assert isinstance(account[key], str) and re.search(prop["pattern"], account[key]), key


def test_the_reader_is_hostname_short_and_id_user() -> None:
    assert local_account() == {
        "host": socket.gethostname().split(".")[0],
        "user": pwd.getpwuid(os.geteuid()).pw_name,
    }


def test_a_binding_line_names_an_account_only_with_both_host_and_user() -> None:
    assert account_from_record({"host": "gaia", "user": "guillaume"}) == GUILLAUME
    assert account_from_record({"host": "gaia"}) is None  # a line written before #1085's S1
    assert account_from_record({"host": "gaia", "user": ""}) is None


def _engine(tmp_path: Path, account: dict) -> ContextEngine:
    engine = ContextEngine(detector=DomainDetector(tmp_path / "domains.yml"), store_path=tmp_path / "ctx")
    engine._account = account
    return engine


def test_a_live_pane_carries_its_account_through_the_snapshot_unchanged(tmp_path: Path) -> None:
    engine = _engine(tmp_path, GUILLAUME)
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = MagicMock(stdout="4242|/home/guillaume|1|0|0|first|bash\n")
        pane = engine._collect_pane("%3", "2026-12-02T10:30:00+00:00")
    assert pane is not None and pane.account == GUILLAUME

    written = ContextSnapshot(terminals=[pane]).to_dict()["terminals"][0]
    assert written["account"] == GUILLAUME
    _conforms(written["account"], "terminalContext")

    read_back = _dict_to_snapshot(json.loads(json.dumps({"terminals": [written]}))).terminals[0]
    assert read_back.account == GUILLAUME
    assert ContextSnapshot(terminals=[read_back]).to_dict()["terminals"][0]["account"] == GUILLAUME


def test_a_pane_from_a_snapshot_before_the_field_has_no_account_key(tmp_path: Path) -> None:
    old = {"terminals": [{"pid": 1, "cwd": "/", "tmux_pane": "%1"}]}
    pane = _dict_to_snapshot(old).terminals[0]
    assert pane.account is None
    assert "account" not in ContextSnapshot(terminals=[pane]).to_dict()["terminals"][0]


def test_a_terminal_row_carries_the_reader_account() -> None:
    row = "\t".join(["$1", "first", "@1", "bash", "%3", "/home/mia", "1", "0", "4242", "bash"])
    with patch("tide_runtime.terminal_inventory.local_account", return_value=GUILLAUME), \
            patch("tide_runtime.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout=row + "\n")
        [target] = TerminalInventory().list_targets()
    assert target.to_dict()["account"] == GUILLAUME
    _conforms(target.to_dict()["account"], "terminalTarget")


def _fake_proc(root: Path, processes: dict[int, tuple[int, str, list[str]]]) -> Path:
    for pid, (ppid, comm, argv) in processes.items():
        entry = root / str(pid)
        entry.mkdir(parents=True)
        (entry / "stat").write_text(f"{pid} ({comm}) S {ppid} 1 1 0 -1\n")
        (entry / "cmdline").write_bytes(b"\0".join(a.encode() for a in argv) + b"\0")
        (entry / "environ").write_bytes(b"")
    return root


def _line(event: str, pane: int, **extra) -> str:
    record = {"at": "2026-12-02T10:00:00Z", "event": event, "agent": "claude", "session_id": f"s{pane}",
              "host": "gaia", "tmux": {"session": "work", "window": 0, "pane": pane, "socket": "/tmp/tmux-1008/default"}}
    record.update(extra)
    return json.dumps(record)


def test_a_running_agent_is_the_readers_and_an_ended_one_is_its_lines(tmp_path: Path) -> None:
    proc = _fake_proc(tmp_path / "proc", {100: (1, "bash", ["bash"]), 200: (100, "claude", ["claude"])})
    sessions = tmp_path / "sessions"
    sessions.mkdir()
    (sessions / "200.json").write_text(json.dumps({"sessionId": "live", "cwd": "/home/guillaume"}))
    bindings = tmp_path / "terminal_bindings.jsonl"
    bindings.write_text("\n".join([
        _line("session.end", 1, user="guillaume"),  # a line written after S1
        _line("session.end", 2),  # a line written before S1: no user
    ]) + "\n")
    resolver = PaneAgentResolver("/tmp/tmux-1008/default", 0.0, sessions_dir=sessions, bindings=bindings,
                                 proc=proc, notes={}, account=GUILLAUME)

    running = resolver.agent_for(100, "work", 0, 0)
    assert (running["state"], running["account"]) == ("running", GUILLAUME)
    _conforms(running["account"], "paneAgent")

    ended = resolver.agent_for(999, "work", 0, 1)
    assert (ended["state"], ended["account"]) == ("exited", GUILLAUME)

    unnamed = resolver.agent_for(999, "work", 0, 2)
    assert unnamed["state"] == "exited" and "account" not in unnamed
    assert "account" not in agent_from_binding(json.loads(_line("session.end", 2)))


def test_live_records_validate_against_the_contract_schema(tmp_path: Path) -> None:
    jsonschema = pytest.importorskip("jsonschema")
    schema = _schema()

    def validator(name: str):
        return jsonschema.Draft202012Validator({"$ref": f"#/$defs/{name}", "$defs": schema["$defs"]})

    row = "\t".join(["$1", "first", "@1", "bash", "%3", "/home/guillaume", "1", "0", "4242", "bash"])
    with patch("tide_runtime.terminal_inventory.local_account", return_value=GUILLAUME), \
            patch("tide_runtime.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout=row + "\n")
        [target] = TerminalInventory().list_targets()
    validator("terminalTarget").validate(target.to_dict())

    engine = _engine(tmp_path, GUILLAUME)
    with patch("tide_runtime.context_engine.subprocess.run") as run:
        run.return_value = MagicMock(stdout="4242|/home/guillaume|1|0|0|first|bash\n")
        pane = engine._collect_pane("%3", "2026-12-02T10:30:00+00:00")
    written = ContextSnapshot(terminals=[pane]).to_dict()["terminals"][0]
    # `tool` (jgwill/Miadi#643) is written by the runtime but not yet in the contract: a drift
    # older than the account, named here rather than hidden.
    written.pop("tool")
    validator("terminalContext").validate(written)

    with pytest.raises(jsonschema.ValidationError):
        validator("account").validate({"host": "gaia", "user": "mia@gaia"})
