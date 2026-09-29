# R6b - Telegram Bridge RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / Phase 3 contract
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

The Telegram bridge enables William to **create walking continuity**: the same
named session and domain context remain reachable away from the keyboard,
without making Telegram the primary desktop interface.

Telegram is R6b. The desktop overlay is R6a and remains the at-keyboard primary
surface.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- The implementation has `SessionStore` and a CLI `--channel` option, but no
  bridge process.
- The imported survey identifies commercial and open terminal agents with
  messaging integrations, but no off-the-shelf tool provides the exact
  project-aware terminal index William needs.
- The original domain/workspace spec required `/resume <session-name>` and workspace
  preparation from walking mode.
- Security review requires a concrete token, pairing, and authorization model.

### I - Intent-extract

William wants to **continue intent while moving**, then return to a prepared
workspace. Telegram should surface continuity and proposals, not become an
unbounded remote shell.

### S - Specify

See sections below.

---

## Deployment Model

**v1:** same-host bridge process.

```text
Telegram network
  -> local telegram_bridge.py
  -> ~/.miadi/navigator/daemon.sock
  -> SessionStore / ContextEngine / ApprovalQueue
```

The bridge runs on the development host beside the daemon. Remote-host bridge
deployment is out of scope for v1 because it would require a network transport
and stronger authentication than the local Unix socket contract.

### Recommended Library

Use `python-telegram-bot` because it is already represented as an optional
`[telegram]` dependency in `runtime/tide-runtime/pyproject.toml`.

---

## Configuration

```yaml
telegram:
  enabled: false
  token_env_file: "~/.miadi/navigator/secrets/telegram.env"
  allowed_user_ids:
    - 123456789
  default_channel: "telegram"
  allow_approval_from_telegram: false
```

`allow_approval_from_telegram` defaults to `false` until the threat model is
reviewed. Resume and proposal creation are still useful without remote approval.

---

## Command Surface

| Command | Mode | Behavior |
|---------|------|----------|
| `/start` | observer | Show pairing/auth status; no context dump |
| `/help` | observer | List supported commands |
| `/sessions` | observer | List active named sessions |
| `/resume <name>` | observer | Rehydrate named session and append `telegram` to channel history |
| `/context [domain]` | observer | Return compact context summary |
| `/proposals` | observer | List pending proposal cards |
| `/propose <text>` | observer | Create a planning note or action proposal for desktop review |
| `/approve <id>` | active-controller | Optional; disabled by default |
| `/reject <id> [reason]` | observer | Reject a proposal |

Large context responses are summarized. Telegram should never dump full
scrollback or raw context logs by default.

---

## `/resume <name>` Response Contract

```json
{
  "session": {
    "name": "miadi-spec-sprint",
    "last_active": "2026-04-29T23:59:00Z",
    "channels": ["desktop", "telegram"]
  },
  "domain": "miadi",
  "context_summary": {
    "terminal_count": 14,
    "last_cwd": "~/src/Miadi/rispecs/tide-runtime",
    "last_commands": ["git status", "pytest"]
  },
  "pending_proposals": 2,
  "next_desktop_step": "Open overlay to review queued workspace preparation."
}
```

The bridge may include a continuation payload reference but should not send
large transcript bodies through Telegram by default.

---

## Workspace Preparation Flow

Walking requests can prepare, but not silently execute, desktop actions.

1. William sends: "When I get home, prepare the Miadi navigator completion spec."
2. The bridge sends the message to the active Hermes-class agent or records it
   as a session note.
3. The agent queries Tide Runtime context and creates proposals:
   - focus Miadi tmux session
   - open relevant spec pane
   - run read-only status checks
4. The proposals wait in `ApprovalQueue`.
5. At desktop, the overlay shows the proposal cards for approval.

This preserves walking continuity while keeping desktop execution visible.

---

## Creative Advancement Scenarios

### Scenario A - Walking Resume

**Desired Outcome:** William continues a named session from his phone.
**Current Reality:** Desktop context and Telegram are disconnected.
**Natural Progression:** `/resume miadi-spec-sprint` queries the daemon and
returns a compact continuation summary.
**Resolution:** The thought thread stays intact away from the keyboard.

### Scenario B - Home Arrival Prepared

**Desired Outcome:** Returning to the desk reveals prepared, reviewable actions.
**Current Reality:** Walking thoughts vanish into chat history.
**Natural Progression:** Telegram creates proposals, not direct terminal
commands.
**Resolution:** The desktop overlay shows a ready queue without hidden execution.

### Scenario C - Unauthorized Caller

**Desired Outcome:** Strangers cannot query workspace context.
**Current Reality:** Telegram is network-facing.
**Natural Progression:** Bridge checks allowlisted user IDs before any command.
**Resolution:** Unauthorized messages receive no context.

---

## Acceptance Criteria

- `telegram_bridge.py` co-locates with the daemon in v1.
- Bot token is loaded from local secret storage, not from repo config.
- Only allowlisted Telegram user IDs receive session/context data.
- `/resume`, `/sessions`, `/context`, `/proposals`, and `/reject` work before
  remote approval is enabled.
- Remote approval is off by default and governed by `08-threat-model.spec.md`.
- Telegram responses summarize context instead of dumping raw scrollback.
