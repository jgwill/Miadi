# Ref: jgwill/Miadi#1319
"""A parked session comes back when a person opens it; an exited one is only named."""

from __future__ import annotations

from tide_runtime.agent_restore import PaneNow
from tide_runtime.pane_drafts import PaneView
from tide_runtime.recovery import VIEWED_AGAIN_SECONDS, Noted, open_viewed


class Host:
    def __init__(self, state: str = "parked", **view) -> None:
        self.view = {"in_view": True, "command": "bash", **view}
        self.note = {"state": state, "session_id": "4f65c095-1", "name": "t1-cont", "command": "claude --resume 4f65c095-1"}
        self.empty, self.memory, self.at = True, 64 * 1024**3, 1000.0
        self.sent: list[tuple[str, str, bool]] = []
        self.said: list[str] = []
        self.handled: dict[str, float] = {}

    def look(self, during_the_wait=lambda host: None) -> list[str]:
        def items() -> list[Noted]:
            if not self.note:
                return []
            return [Noted(PaneNow("t1-cont", 0, 0, "%17", "bash", "/w", 42, "$17"), self.note)]

        done = open_viewed(None, 1.0, self.handled, items=items,
                           views=lambda: {"%17": PaneView("t1-cont", 0, 0, "%17", self.view["command"], "/w",
                                                          self.view["in_view"], pane_pid=42)},
                           empty=lambda pane: self.empty, waits=lambda pid: True,
                           show=lambda pane, line: self.said.append(line), sleep=lambda s: during_the_wait(self),
                           now=lambda: self.at, available=lambda: self.memory, current_command=lambda pane: "bash",
                           send=lambda pane, line, enter: self.sent.append((pane, line, enter)),
                           unnote=lambda pane: self.note.clear())
        return [outcome for _, outcome in done]


def test_a_parked_session_comes_back_once_it_is_opened() -> None:
    host = Host()
    assert host.look() == ["opened"]
    assert host.sent == [("%17", "claude --resume 4f65c095-1", True)]
    assert "t1-cont" in host.said[0]
    assert host.look() == [] and len(host.sent) == 1


def test_it_stays_down_while_nobody_looks_at_it_or_someone_only_passes_through() -> None:
    assert Host(in_view=False).look() == []
    assert Host(command="vim").look() == []
    host = Host()
    assert host.look(lambda h: h.view.update(in_view=False)) == [] and host.sent == []
    host.view["in_view"] = True  # and then they come back to it
    assert host.look() == ["opened"]


def test_words_at_its_prompt_and_a_full_memory_hold_it_for_a_while() -> None:
    host = Host()
    host.empty = False
    assert host.look() == ["held: its prompt holds words"] and host.sent == []
    assert host.look() == []  # not asked again every 20 seconds
    host.empty, host.memory, host.at = True, 1024**3, host.at + VIEWED_AGAIN_SECONDS + 1
    assert host.look() == ["held: memory is at the floor"] and host.sent == []
    host.memory, host.at = 64 * 1024**3, host.at + VIEWED_AGAIN_SECONDS + 1
    assert host.look() == ["opened"]


def test_an_exited_agent_is_named_and_never_started(monkeypatch) -> None:
    host = Host(state="exited")
    assert host.look() == ["named"] and host.sent == []
    assert "tide agents resume" in host.said[0]
    monkeypatch.setenv("MIADI_TIDE_OPEN_PARKED", "0")
    assert Host().look() == []
