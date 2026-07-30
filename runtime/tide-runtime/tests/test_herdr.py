# Ref: jgwill/Miadi#265
"""Tests for the Python herdr client — the read-only observer seam.

Mirrors packages/tide/src/herdr.ts (the TypeScript transport) but targets the
`herdr agent list` verb of herdr 0.7.x, which the live host runs. All tests use
an injected command runner so no live herdr instance is needed.
"""

from __future__ import annotations

import json

from tide_runtime.herdr import HerdrResult, HerdrAgent, list_agents


class StubRunner:
    """Injected herdr command runner returning a canned result."""

    def __init__(self, result: HerdrResult) -> None:
        self._result = result
        self.calls: list[list[str]] = []

    def __call__(self, command: list[str]) -> HerdrResult:
        self.calls.append(list(command))
        return self._result


def test_list_agents_parses_result_envelope() -> None:
    payload = json.dumps(
        {
            "result": {
                "agents": [
                    {
                        "agent": "claude",
                        "agent_status": "working",
                        "cwd": "/usr/local/src/ironsilk",
                        "focused": True,
                        "pane_id": "w2:pE",
                        "tab_id": "w2:t1",
                        "workspace_id": "w2",
                        "terminal_id": "term-abc",
                    }
                ]
            }
        }
    )
    runner = StubRunner(HerdrResult(returncode=0, stdout=payload, stderr=""))

    available, agents = list_agents(runner=runner)

    assert available is True
    assert len(agents) == 1
    agent = agents[0]
    assert isinstance(agent, HerdrAgent)
    assert agent.agent == "claude"
    assert agent.agent_status == "working"
    assert agent.pane_id == "w2:pE"
    assert agent.workspace_id == "w2"
    assert agent.tab_id == "w2:t1"
    assert agent.cwd == "/usr/local/src/ironsilk"
    assert agent.focused is True


def test_list_agents_unavailable_when_binary_missing() -> None:
    def raising_runner(command: list[str]) -> HerdrResult:
        raise FileNotFoundError(command[0])

    available, agents = list_agents(runner=raising_runner)

    assert available is False
    assert agents == []


def test_list_agents_unavailable_on_nonzero_exit() -> None:
    runner = StubRunner(HerdrResult(returncode=1, stdout="", stderr="herdr: no server"))

    available, agents = list_agents(runner=runner)

    assert available is False
    assert agents == []


def _agent(name: str, status: str) -> HerdrAgent:
    return HerdrAgent(
        agent=name,
        agent_status=status,
        workspace_id="w1",
        tab_id="w1:t1",
        pane_id="w1:p1",
        cwd="/x",
        focused=False,
        terminal_id=None,
        label=None,
    )


def test_agent_status_weight_orders_claiming_states_first() -> None:
    from tide_runtime.herdr import agent_status_weight

    assert agent_status_weight("blocked") < agent_status_weight("done")
    assert agent_status_weight("done") < agent_status_weight("working")
    assert agent_status_weight("working") < agent_status_weight("idle")
    assert agent_status_weight("idle") < agent_status_weight("unknown")
    # an unrecognized status sinks to the bottom, never above a real claim
    assert agent_status_weight("wat") >= agent_status_weight("unknown")


def test_sort_agents_by_urgency_pins_claiming_states_to_top() -> None:
    from tide_runtime.herdr import sort_agents_by_urgency

    agents = [
        _agent("idle-1", "idle"),
        _agent("working-1", "working"),
        _agent("done-1", "done"),
        _agent("blocked-1", "blocked"),
        _agent("done-2", "done"),
    ]

    ordered = sort_agents_by_urgency(agents)

    # blocked first, then done (stable: done-1 before done-2), then working, idle
    assert [a.agent for a in ordered] == [
        "blocked-1",
        "done-1",
        "done-2",
        "working-1",
        "idle-1",
    ]


def test_list_agents_unavailable_on_non_json() -> None:
    runner = StubRunner(HerdrResult(returncode=0, stdout="not json at all", stderr=""))

    available, agents = list_agents(runner=runner)

    assert available is False
    assert agents == []
