# Ref: jgwill/Miadi#378
"""EP152 G5/G6 — the python half of the cross-language Tide covenant fixtures.

The node half lives in packages/tide/test/steer-plan-fixture.test.ts and
terminals-fixture.test.ts. Both sides read the SAME JSON fixtures under
packages/tide/test/fixtures/, so the tmux steer argv (G5) and the inventory
pane-format field order (G6) cannot drift between @miadi/tide and tide_runtime
without a test failing on one side. Editing a fixture means renegotiating the
covenant on both sides.
"""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from tide_runtime.domain_detector import DomainDetector
from tide_runtime.terminal_inventory import _TMUX_PANE_FORMAT
from tide_runtime.terminal_send import MessageSource, build_operator_send_plan

_FIXTURES = Path(__file__).resolve().parents[3] / "packages" / "tide" / "test" / "fixtures"


def _load(name: str) -> dict:
    with (_FIXTURES / name).open() as fh:
        return json.load(fh)


def test_steer_plan_argv_matches_typescript_fixture(tmp_path: Path) -> None:
    """G5: build_operator_send_plan argv == ["tmux", *fixture argv], byte-for-byte."""
    fixture = _load("steer-plan.fixture.json")
    assert fixture["cross_language_cases"], "fixture must carry cross-language cases"
    for case in fixture["cross_language_cases"]:
        # Unresolved target passes through verbatim (the fixture uses %-prefixed
        # pane ids both sides accept unchanged) — same seam as test_terminal_send.
        with patch(
            "tide_runtime.terminal_send.TerminalInventory.find_target",
            return_value=None,
        ):
            plan = build_operator_send_plan(
                DomainDetector(tmp_path / "missing.yml"),
                target=case["pane"],
                message=case["message"],
                message_source=MessageSource(kind="inline", value=case["message"]),
                source_command="test_tide_covenant_fixtures",
            )
        expected = case["expected"]
        assert plan.command_plan.literal_command == ["tmux", *expected["literal_command"]], case["name"]
        assert plan.command_plan.submit_command == ["tmux", *expected["submit_command"]], case["name"]
        assert plan.message == expected["message"], case["name"]


def test_tmux_pane_format_matches_terminals_fixture() -> None:
    """G6: _TMUX_PANE_FORMAT is exactly the fixture's 10 fields, in order."""
    fixture = _load("terminals.fixture.json")
    expected = "\t".join(f"#{{{field}}}" for field in fixture["tmux_pane_format_fields"])
    assert _TMUX_PANE_FORMAT == expected
