# Tide Runtime Threat Model RISE Spec
<!-- Ref: jgwill/Miadi#263, jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / security review input
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Security Anchors:** [jgwill/Miadi#263](https://github.com/jgwill/Miadi/issues/263), [jgwill/Miadi#264](https://github.com/jgwill/Miadi/issues/264)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

The threat model enables William to **create a context navigator that remains
worthy of trust when it becomes powerful**. Safety is not a bolt-on review; it
is part of the shape that lets active control exist at all.

This document intentionally stays high-level enough for public PR discussion.
Exploit details and local secrets belong in private review artifacts.

---

## Assets

| Asset | Why it matters |
|-------|----------------|
| Terminal focus | Wrong focus can route commands into the wrong domain |
| Shell command bytes | Misleading proposal text can hide destructive commands |
| `~/.miadi/navigator/sessions.db` | Stores session continuity and pending action state |
| `~/.miadi/navigator/context/log.ndjson` | Reveals working directories and recent commands |
| `~/.miadi/navigator/daemon.sock` | Local control plane for every interface |
| Telegram bot token | Remote channel access to session and proposal surfaces |
| Domain registry | Determines where actions and context are scoped |
| Audit logs | Evidence for review and recovery |

---

## Trust Boundaries

```text
Human UI boundary
  CLI / Desktop Overlay / Telegram
      |
      v
Daemon socket boundary (~/.miadi/navigator/daemon.sock, local user only)
      |
      v
Tide Runtime service boundary
  ContextEngine / SessionStore / ApprovalQueue / DomainFocus
      |
      v
Terminal boundary
  tmux pane/window/session
```

The v1 daemon socket is local only. Telegram bridge messages cross the network
but must terminate into a same-host bridge process that calls the local socket.

---

## Threats And Required Controls

| Threat | Scenario | Required control |
|--------|----------|------------------|
| Wrong-domain action | Ambiguous path routes a command to Aureon instead of Miadi | Confidence thresholds, visible target domain, approval shows pane and cwd |
| Misleading proposal | Agent says "rerun tests" but command deletes files | Approval shows exact command bytes; command type classification; audit hash |
| Local socket spoofing | Another same-user process sends approve requests | `0600` socket, request IDs, active-controller human enable, audit all approvals |
| Replay of rejected action | Old action ID is resubmitted after rejection | Terminal states are one-way; rejected/expired IDs cannot return to pending |
| Token compromise | Telegram token leaks and attacker resumes sessions | Token stored outside repo, allowlisted Telegram user IDs, revoke/pairing process |
| Context leakage | Recent commands expose secrets in logs | Redaction rules, configurable command capture, private `0700` data directory |
| Silent privilege creep | Tide Runtime starts writing files or using network | Permission vocabulary; deny unknown action types by default |
| Crash corruption | Partial `log.ndjson` write breaks context reads | Ignore malformed final line, log recovery, atomic `latest.json` replacement |
| Provider overreach | Hermes/Copilot/Gemini asks Tide Runtime to enable controller | Agents cannot enable active-controller mode |

---

## Security Posture By Mode

### Observer Mode

Observer mode may:

- read context snapshots
- detect domains
- list sessions
- create proposals
- reject proposals

Observer mode may not:

- switch tmux focus
- send keys
- spawn terminals
- execute local commands
- enable active-controller mode

### Active-Controller Mode

Active-controller mode may execute approved actions only when:

- the human explicitly enabled controller mode
- the action is still pending and unexpired
- the required permission is allowed
- the approval UI showed the exact target and command
- the target pane/session still exists

---

## Telegram Security Contract

- Single-user v1: only allowlisted Telegram user IDs can call the bridge.
- Bot token lives in `~/.miadi/navigator/secrets/telegram.env` or equivalent local secret
  storage; it never appears in `domains.yml`, specs, commits, or PR comments.
- Pairing is explicit: first-run CLI command prints the authorized user ID flow;
  unauthenticated messages receive no session data.
- Telegram can create proposals and resume sessions; executing proposals from
  Telegram requires the same active-controller and approval constraints as the
  desktop overlay.
- Remote bridge hosting is out of scope for v1. The bridge co-locates with the
  daemon on the development host.

---

## Audit And Review

Required logs:

```text
~/.miadi/navigator/audit/actions.ndjson
~/.miadi/navigator/audit/daemon.ndjson
~/.miadi/navigator/audit/telegram.ndjson
```

Audit records must include:

- timestamp
- actor (`local-cli`, `desktop-overlay`, `telegram:<user-id>`, `agent:<provider>`)
- request ID
- target domain
- target terminal ID when available
- action type
- result status
- redacted command preview or command hash

---

## Creative Advancement Scenarios

### Scenario A - Misleading Description Caught

**Desired Outcome:** William approves only what he can see.
**Current Reality:** Natural language can be wrong or manipulative.
**Natural Progression:** Proposal cards show exact command bytes and target pane
beside the description.
**Resolution:** William rejects the mismatch; the rejection is logged.

### Scenario B - Token Compromise Contained

**Desired Outcome:** A leaked Telegram token does not expose all workspace state.
**Current Reality:** Bot tokens are powerful remote handles.
**Natural Progression:** The bridge requires an allowlisted user ID and stores
tokens outside the repo.
**Resolution:** Unrecognized callers receive no data, and the token can be
rotated without changing session state.

### Scenario C - Crash Recovery Preserves Trust

**Desired Outcome:** A daemon crash does not hide action history.
**Current Reality:** Process failure can interrupt writes.
**Natural Progression:** Pending actions live in SQLite and lifecycle events
append to audit logs.
**Resolution:** After restart, unresolved proposals remain visible.

---

## Acceptance Criteria

- Threat model is reviewed before active-controller is treated as production.
- Socket and data directories are private to the user.
- Telegram token storage and allowlisted user IDs are specified before bridge work.
- Rejected, expired, and executed actions cannot be replayed.
- Sensitive strings are redacted from context and audit logs where configured.
- Unknown action types fail closed.
