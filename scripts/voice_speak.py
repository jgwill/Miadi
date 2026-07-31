#!/usr/bin/env python3
"""Publish a voice message WITH its return address, and verify it survived.

Why this exists
---------------
`24a3c49b` (2026-07-29) gave every voice message a return address, and
`ReturnAddress.tsx` draws the whole cockpit from it — the reach, the
attestation, and the link to `/voice/<id>` where the Send button lives. But
`app/api/voice/publish/route.ts:45` reads `origin` from the REQUEST BODY and
never derives it, and `ReturnAddress.tsx:182` is one line:

    if (!origin) return null;

So a publisher that omits the field ships a card with no way home, and a card
rendering nothing is indistinguishable from a broken feature.

On 2026-07-31 three voices went out through the documented curl in
`packages/voice/TUSHELL-SESSIONS.md`, which carried no origin. William opened
the portal, saw a stump where the cockpit belonged, and reasonably concluded a
branch had been lost. Nothing had been lost. The recipe was three days older
than the feature and no helper existed to close the interval.

Two traps this file exists to hold, both paid for
-------------------------------------------------
1. The input shape is FLAT. `resolveOrigin` (packages/voice/src/origin.ts:181)
   reads `input.multiplexer`, `input.session`, `input.pane` at the TOP level.
   The nested ``{"target": {...}}`` shape is what it RETURNS. The first version
   of this helper sent the stored shape back as input, so `declared` was
   undefined, the else branch took it, and the message published as
   ``multiplexer: "none"`` — unanswerable, by the very tool written to make
   voices answerable. Copying an output shape into an input is how that happens.

2. A 200 is not success. The server downgrades an unresolvable target to
   ``multiplexer: "none"`` and STILL returns 200 with an origin object attached.
   So the check below reads the RESOLVED multiplexer and the server's own
   verdict, never the presence of an envelope.

`reach` and `attested` are deliberately not sent: origin.ts says outright that a
publisher cannot talk its way into "steerable". Claiming them would be asserting
an attestation this process has not earned (MINO.md §9).
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

PORTAL = os.environ.get("MIADI_PORTAL", "http://127.0.0.1:3335")


def tmux(fmt: str) -> str | None:
    """Ask tmux, in the same invocation that sends. Never a cached id."""
    try:
        out = subprocess.run(
            ["tmux", "display-message", "-p", fmt],
            capture_output=True, text=True, timeout=5,
        )
        value = out.stdout.strip()
        return value or None
    except Exception:
        return None


def main(argv: list[str]) -> int:
    dry = False
    if argv and argv[0] == "--print":
        dry, argv = True, argv[1:]
    if len(argv) < 2:
        print('usage: voice_speak.py [--print] <persona> "text"', file=sys.stderr)
        return 2
    persona, text = argv[0], argv[1]

    # A pane id copied from another message would be worse than none — it would
    # point a reply at somebody else's terminal. So: refuse rather than invent.
    if not os.environ.get("TMUX"):
        print("voice-speak: not inside tmux — refusing to invent a return address.", file=sys.stderr)
        print("  A voice published without one cannot be answered. Run this from", file=sys.stderr)
        print("  the pane you want replies to reach.", file=sys.stderr)
        return 2

    session = tmux("#{session_name}")
    pane = os.environ.get("TMUX_PANE") or tmux("#{pane_id}")
    if not session:
        print("voice-speak: tmux did not report a session name; refusing.", file=sys.stderr)
        return 2

    cwd = os.getcwd()
    payload = {
        "persona": persona,
        "lang": "en",
        "source": "agent",
        "project_path": cwd,
        "text": text,
        "origin": {                      # FLAT — see trap 1 above
            "user": os.environ.get("USER") or "unknown",
            "host": os.uname().nodename.split(".")[0],
            "cwd": cwd,
            "multiplexer": "tmux",
            "session": session,
            "pane": pane,
        },
    }

    if dry:
        print(json.dumps(payload, indent=2))
        return 0

    req = urllib.request.Request(
        f"{PORTAL}/api/voice/publish",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = json.load(resp)
    except urllib.error.HTTPError as e:
        print(f"voice-speak: HTTP {e.code} — {e.read()[:300]!r}", file=sys.stderr)
        return 1
    except Exception as e:
        print(f"voice-speak: publish failed — {e}", file=sys.stderr)
        return 1

    msg = body.get("message") or {}
    mid = (msg.get("id") or "?")[:8]
    origin = msg.get("origin") or {}
    target = origin.get("target") or {}
    mux = target.get("multiplexer")

    if mux and mux != "none":            # see trap 2 — resolved, not merely present
        print(f"spoke: {mid}  answerable at {mux} {target.get('session')}:{target.get('pane')}"
              f"  (reach={origin.get('reach')}, attested={origin.get('attested')})")
        return 0

    print(f"voice-speak: NOT ANSWERABLE ({mid}) — server resolved "
          f"multiplexer={mux!r}, reach={origin.get('reach')!r}.", file=sys.stderr)
    print("  The message published, but that card has no way home.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
