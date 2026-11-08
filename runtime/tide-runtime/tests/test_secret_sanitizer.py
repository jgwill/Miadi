# Ref: jgwill/Miadi#745
"""Credential redaction for pane captures.

Samples are split so this file never holds a whole credential.
"""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from tide_runtime.herdr import HerdrResult, read_pane
from tide_runtime.secret_sanitizer import RULES_PATH, redact_secret_value, sanitize_secrets
from tide_runtime.terminal_inventory import capture_target
from tide_runtime.transcript import _redacted

CONTRACT_RULES = Path(__file__).resolve().parents[3] / "packages" / "tide-contract" / "schema" / "secret-redaction.json"

SAMPLES = {
    "openai": "sk-b45abcDEF1234567890" + "XYZ",
    "anthropic": "sk-ant-api03-ABCDEFGHIJKLM" + "NOPQRSTUVWX",
    "github": "ghp_ABCDefgh1234" + "IJKLmnop5678QRSTuvwx9012",
    "aws": "AKIAIOSFODNN7" + "EXAMPLE",
    "slack": "xoxb-1234567890-" + "abcdefghijklmno",
    "google": "AIzaSyA1234567890abcde" + "fghijklmnopqrstuvw",
    "hf": "hf_ABCDEFGHIJKLMNO" + "PQRSTUVWXYZ123456",
    "npm": "npm_abcdefghijklmnop" + "qrstuvwxyz1234567890",
    "stripe": "sk_live_abcdefghijklm" + "nopqrstuvwxyz",
    "mwt": "mwt_Qn5pB2ctOgl0-xY_" + "abcdefghijklmnopqrstuvwxyz0",
    "mr": "mr_ABCDEFGHIJKLMNOPQRST" + "abcdefghijklmnopqrst",
    "jwt": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" + ".eyJzdWIiOiIxMjM0NQ.SflKxwRJSMeKKF2QT4fwpMeJ",
}
MWT = SAMPLES["mwt"]


@pytest.mark.skipif(not CONTRACT_RULES.is_file(), reason="no Miadi checkout around this package")
def test_rules_copy_equals_the_contract() -> None:
    assert json.loads(RULES_PATH.read_text()) == json.loads(CONTRACT_RULES.read_text())


def test_every_known_token_keeps_its_prefix() -> None:
    out = sanitize_secrets("\n".join(f"{name}: {value}" for name, value in SAMPLES.items()))
    for value in SAMPLES.values():
        assert value not in out
    for shown in ("mwt_Qn***", "mr_ABC***", "sk-ant***", "ghp_AB***"):
        assert shown in out


def test_assignment_and_bearer_keep_their_label() -> None:
    text = "export MIADI_API_TOKEN_READER=" + "abc123def456ghi789\nAuthorization: Bearer " + "abcdefghijklmnopqrstuvwxyz"
    assert sanitize_secrets(text) == "export MIADI_API_TOKEN_READER=abc123***\nAuthorization: Bearer abcdef***"


def test_private_key_block_is_replaced_whole() -> None:
    key = "-----BEGIN OPENSSH PRIVATE KEY-----\nsecret-material\n-----END OPENSSH " + "PRIVATE KEY-----"
    assert sanitize_secrets(f"before\n{key}\nafter") == "before\n-----BEGIN PRIVATE KEY-----***-----END PRIVATE KEY-----\nafter"


def test_words_that_only_contain_a_prefix_are_left_alone() -> None:
    text = "git switch task-notification-handler-x && cat disk-usage-report-for-gaia.txt"
    assert sanitize_secrets(text) == text


def test_redacting_twice_changes_nothing() -> None:
    once = sanitize_secrets(" ".join(SAMPLES.values()) + " DATABASE_PASSWORD=" + "s3cr3tP4ssw0rdValue")
    assert sanitize_secrets(once) == once


def test_redact_secret_value_keeps_6_then_4() -> None:
    assert redact_secret_value("abcdefgh") == "abcdef***"
    assert redact_secret_value("abcde") == "abcd***"


def test_tmux_capture_is_redacted() -> None:
    with patch("tide_runtime.terminal_inventory.subprocess.run") as run:
        run.return_value = MagicMock(returncode=0, stdout=f"$ echo {MWT}\n{MWT}\n")
        output = capture_target(None, "%7", lines=40)
    assert output == "$ echo mwt_Qn***\nmwt_Qn***"


def test_herdr_read_is_redacted() -> None:
    payload = json.dumps({"result": {"read": {"text": f"token {MWT}"}}})
    result = read_pane("w1:p2", runner=lambda _command: HerdrResult(returncode=0, stdout=payload, stderr=""))
    assert result.text == "token mwt_Qn***"


def test_transcript_entries_are_redacted() -> None:
    entry = {"role": "tools", "kind": "tools", "text": f"use {MWT}", "at": "",
             "tools": [{"name": "Bash", "brief": f"curl -H 'Authorization: Bearer {MWT}'"}]}
    out = _redacted(entry)
    assert out["text"] == "use mwt_Qn***"
    assert out["tools"][0]["brief"] == "curl -H 'Authorization: Bearer mwt_Qn***'"
    assert entry["text"] == f"use {MWT}"
