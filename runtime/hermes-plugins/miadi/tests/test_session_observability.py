import json
from pathlib import Path
import subprocess
from unittest.mock import patch

import miadi
from miadi import session_observability as so


def _completed(stdout: str = "") -> subprocess.CompletedProcess[str]:
    return subprocess.CompletedProcess([], 0, stdout=stdout, stderr="")


def test_tmux_lifecycle_writes_tide_compatible_binding(tmp_path: Path):
    env = {
        "MIADI_SESSIONDATA_ROOT": str(tmp_path),
        "TMUX_PANE": "%7",
        "MIADI_LAUNCH_ALIAS": "mightyeagle",
        "MIADI_TEAM": "T1",
        "MIADI_EPISODE": "141",
    }

    record = so.record_session_lifecycle(
        "session.start",
        {
            "session_id": "hermes-123",
            "platform": "cli",
            "model": "gpt-5.6",
            "at": "2026-10-06T20:00:00+00:00",
        },
        env=env,
        pid=4242,
        argv=["hermes", "--cli"],
        run=lambda *args, **kwargs: _completed(
            "miadi-hermes\t0\t1\t%7\t/tmp/tmux-1007/default\n"
        ),
    )

    assert record["agent"] == "hermes"
    assert record["session_id"] == "hermes-123"
    assert record["tmux"]["session"] == "miadi-hermes"
    assert record["pid"] == 4242
    assert record["team"] == {"id": "T1", "source": "environment"}
    lines = (tmp_path / "data" / "terminal_bindings.jsonl").read_text().splitlines()
    assert [json.loads(line) for line in lines] == [record]


def test_gateway_lifecycle_writes_index_without_fake_tmux(tmp_path: Path):
    record = so.record_session_lifecycle(
        "session.start",
        {
            "session_id": "telegram-8754600172",
            "platform": "telegram",
            "model": "gpt-5.6",
            "at": "2026-10-06T20:00:00+00:00",
        },
        env={"MIADI_SESSIONDATA_ROOT": str(tmp_path)},
    )

    assert "tmux" not in record
    assert not (tmp_path / "data" / "terminal_bindings.jsonl").exists()
    indexed = json.loads((tmp_path / "data" / "session_index.jsonl").read_text())
    assert indexed["session_id"] == "telegram-8754600172"
    assert indexed["platform"] == "telegram"
    lifecycle = json.loads((tmp_path / "telegram-8754600172" / "_hermes_lifecycle.jsonl").read_text())
    assert lifecycle["event"] == "session.start"


def test_tide_agents_status_is_observer_only_json():
    output = '{"terminal":"s:0.0","agent":{"kind":"hermes","state":"running"}}\n'
    with patch.object(so.shutil, "which", return_value="/usr/bin/tide"):
        result = so.tide_agents_status(
            run=lambda *args, **kwargs: _completed(output)
        )
    assert result == {
        "available": True,
        "count": 1,
        "agents": [{"terminal": "s:0.0", "agent": {"kind": "hermes", "state": "running"}}],
    }


def test_tide_agents_status_degrades_when_cli_is_missing():
    with patch.object(so.shutil, "which", return_value=None):
        assert so.tide_agents_status() == {
            "available": False,
            "error": "tide CLI not found",
        }


class FakeContext:
    def __init__(self):
        self.tools = []
        self.hooks = []
        self.commands = []

    def register_tool(self, **kwargs):
        self.tools.append(kwargs)

    def register_hook(self, name, callback):
        self.hooks.append((name, callback))

    def register_command(self, name, **kwargs):
        self.commands.append((name, kwargs))


def test_memory_requires_a_bounded_scope():
    assert "error" in miadi.mc.memory_query("search", "lantern", {})


def test_memory_search_calls_the_wheel_read_surface():
    with patch.object(miadi.mc, "http_json", return_value={"status": 200, "body": {"mode": "search"}}) as call:
        result = miadi.mc.memory_query(
            "search",
            "lantern",
            {"episode_path": "2026-07-22-episode-294"},
            limit=200,
        )
    assert result["status"] == 200
    call.assert_called_once_with(
        "POST",
        f"{miadi.mc.MW_API_URL}/api/memory/search",
        {
            "query": "lantern",
            "scope": {"episode_path": "2026-07-22-episode-294"},
            "limit": 50,
        },
        timeout=miadi.mc.API_TIMEOUT,
    )


def test_plugin_registers_readonly_inventory_and_lifecycle_hooks():
    ctx = FakeContext()
    miadi.register(ctx)

    tools = {tool["name"]: tool for tool in ctx.tools}
    assert tools["miadi_agents_status"]["toolset"] == "miadi-readonly"
    assert tools["miadi_memory"]["toolset"] == "miadi-readonly"
    assert {name for name, _ in ctx.hooks} == {
        "on_session_start",
        "on_session_finalize",
        "on_session_reset",
    }
