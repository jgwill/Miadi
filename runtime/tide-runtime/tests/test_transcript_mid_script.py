# Ref: jgwill/Miadi#1119
"""The Code Mode fixture the cockpit's tests read (tests/fixtures/tide-code-mode-mid-script): the
dialogue `read_dialogue` gives for its transcript is the one the TypeScript tests assert on, so the
two sides cannot drift apart."""

import json
from pathlib import Path

from tide_runtime.transcript import read_dialogue

FIXTURE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "tide-code-mode-mid-script"


def test_mid_script_dialogue_matches_the_cockpit_fixture():
    entries = read_dialogue(FIXTURE / "transcript.jsonl")
    assert entries == json.loads((FIXTURE / "dialogue.json").read_text(encoding="utf-8"))
    # The turn ended on the agent's words while script #7 still runs.
    assert entries[-1]["role"] == "agent"
    running = [t for e in entries if e["role"] == "tools" for t in e["tools"] if t.get("pending")]
    assert [t["script"] for t in running] == [7]
