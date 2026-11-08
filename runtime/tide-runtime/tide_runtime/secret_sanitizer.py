# Ref: jgwill/Miadi#745
"""Credential redaction for pane captures.

The rules are ``secret_redaction.json`` beside this module, a copy of
``@miadi/tide-contract``'s ``schema/secret-redaction.json``. ``tests/test_secret_sanitizer.py``
holds the copy equal to the contract when the Miadi checkout is present. Change the
contract first, then copy it here.

A token keeps its first 6 characters followed by ``***`` (``mwt_Qn***``), a
``NAME_TOKEN=value`` or ``Bearer value`` keeps its label, and a private key block is
replaced whole. Running ``sanitize_secrets`` twice changes nothing.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

RULES_PATH = Path(__file__).with_name("secret_redaction.json")


@lru_cache(maxsize=1)
def _compiled() -> tuple[tuple[str, re.Pattern[str], str], ...]:
    data = json.loads(RULES_PATH.read_text(encoding="utf-8"))
    mask = data.get("mask", "***")
    rules = []
    for rule in data["rules"]:
        # re.ASCII keeps \b and \s as JavaScript reads them.
        flags = re.ASCII | (re.IGNORECASE if "i" in rule.get("flags", "") else 0)
        rules.append((rule["kind"], re.compile(rule["pattern"], flags), rule.get("replacement", mask)))
    return tuple(rules)


def redact_secret_value(value: str) -> str:
    """A secret as its first 6 characters (4 when shorter than 7) followed by ``***``."""
    keep = 6 if len(value) >= 7 else (4 if len(value) >= 4 else len(value))
    return value[:keep] + "***"


def sanitize_secrets(text: str) -> str:
    """Text with every credential the rules know redacted."""
    if not text:
        return text
    for kind, pattern, replacement in _compiled():
        if kind == "block":
            text = pattern.sub(lambda _m, r=replacement: r, text)
        elif kind == "labelled":
            text = pattern.sub(lambda m: m.group(1) + redact_secret_value(m.group(2)), text)
        else:
            text = pattern.sub(lambda m: redact_secret_value(m.group(0)), text)
    return text
