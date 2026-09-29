# R3/R5 - Mode And Safety RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / safety-critical
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

Mode and safety enable William to **create trustable agency at terminal scale**.
The system can observe broadly, propose precisely, and act only when the human
approval path is explicit, visible, and auditable.

This spec owns R3 (observer vs active-controller mode) and the safety parts of
R5 (approval queue). It complements the security threat model in
`08-threat-model.spec.md`.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- The implementation has `NavigatorMode.OBSERVER` and
  `NavigatorMode.ACTIVE_CONTROLLER` persisted in `~/.miadi/navigator/config.yml`.
- `focus.activate` and proposal execution are intended to require approval.
- The imported survey and OpenDev-style terminal-agent research highlight three
  persistent risks: finite context, destructive command execution, and capability
  growth without clear permission boundaries.
- The current specs mention mode gating in multiple places but no file owns the
  state machine, audit semantics, or permission vocabulary.

### I - Intent-extract

William wants to **create an agent that can help without taking the wheel by
surprise**. Observer mode must always be useful. Controller mode must be a
deliberate ceremonial threshold, not a flag an agent can silently flip.

### S - Specify

See sections below.

---

## Mode State Machine

```text
OBSERVER
  | human CLI/overlay enables controller
  v
ACTIVE_CONTROLLER
  | timeout, explicit disable, daemon restart policy, or safety fault
  v
OBSERVER
```

### Transition Rules

| Transition | Allowed actor | Requirement |
|------------|---------------|-------------|
| `observer -> controller` | Human only | CLI confirmation or overlay confirmation |
| `controller -> observer` | Human, daemon, safety policy | Always allowed |
| `controller -> controller` | Any caller | No-op; returns current mode |
| `observer -> observer` | Any caller | No-op; returns current mode |

Agents and skill calls cannot enable `ACTIVE_CONTROLLER`. They may request an
upgrade, but the daemon returns `requires_human_mode_enable`.

### Persistence Rules

- Mode is persisted in `~/.miadi/navigator/config.yml`.
- On daemon startup, the default policy is **downgrade to observer** unless
  `persist_controller_across_restart: true` is explicitly set.
- Controller mode has an optional TTL. Recommended v1 default: 30 minutes.
- Expired controller mode downgrades to observer and logs
  `mode.expired`.

---

## Permission Vocabulary

Controller actions are typed before they enter the approval queue.

| Permission | Examples | Default |
|------------|----------|---------|
| `focus` | switch tmux pane/window/session | Allowed with approval |
| `send_keys` | send text to a tmux pane | Allowed with approval |
| `spawn_terminal` | create tmux window/pane/session | Allowed with approval |
| `run_local_command` | run subprocess outside tmux | Denied unless configured |
| `filesystem_write` | edit/delete/move files | Out of scope for Tide Runtime v1 |
| `network_send` | send data to remote service | Out of scope except Telegram bridge |

Tide Runtime v1 is primarily a terminal focus and terminal message layer. It does
not replace the Miadi-Agent runtime policy for coding-file writes.

---

## Approval Lifecycle

```text
PROPOSED
  -> PENDING_REVIEW
  -> APPROVED
  -> EXECUTING
  -> EXECUTED

PENDING_REVIEW -> REJECTED
PENDING_REVIEW -> EXPIRED
EXECUTING -> FAILED
```

The implementation may store `pending`, `executed`, `rejected`, and `failed`
while exposing the fuller lifecycle in audit logs.

### Proposal Fields

```python
class ProposedAction:
    id: str
    description: str
    action_type: str              # focus | send_keys | spawn_terminal | run_local_command
    target_domain: str
    terminal_id: str | None
    command: str
    command_preview: str
    required_permission: str
    requested_by: str             # provider/user/interface identity
    status: str
    created_at: str
    resolved_at: str | None
    expires_at: str
    rejection_reason: str | None
```

The visible approval UI must show the exact command bytes before approval. A
natural-language description is helpful but never sufficient.

### Proposal Creation Is Free

`proposal.create` / `propose.send` is available in observer mode because it only
adds work to the queue. Execution remains gated by active-controller mode and
explicit approval.

---

## Audit Trail

All mode changes and proposal lifecycle events append to:

```text
~/.miadi/navigator/audit/actions.ndjson
```

Example:

```json
{
  "event": "proposal.approved",
  "action_id": "uuid",
  "target_domain": "miadi",
  "terminal_id": "%42",
  "command_sha256": "hex",
  "approved_by": "local-user",
  "approved_via": "desktop-overlay",
  "timestamp": "2026-04-29T23:59:00Z"
}
```

Secrets are not written verbatim to audit logs. Commands are logged as exact
preview text when safe and as hashes when they match redaction rules.

---

## Creative Advancement Scenarios

### Scenario A - Useful Observer Mode

**Desired Outcome:** William gets orientation without enabling execution.
**Current Reality:** Most assistance can be read-only.
**Natural Progression:** `focus.report`, `context.get`, and session resume work
in observer mode.
**Resolution:** The system is useful by default.

### Scenario B - Deliberate Controller Threshold

**Desired Outcome:** William permits terminal actions for a focused work period.
**Current Reality:** An agent could otherwise turn a suggestion into execution.
**Natural Progression:** The human enables controller mode with a TTL, then
approves specific proposal cards.
**Resolution:** Action becomes possible without surrendering broad control.

### Scenario C - Rejection Becomes Learning Data

**Desired Outcome:** Rejected proposals improve future agent behavior.
**Current Reality:** A rejection can disappear as a UI event.
**Natural Progression:** Rejections record action type, reason, domain, and
command hash.
**Resolution:** Future agents can avoid patterns William has rejected.

---

## Acceptance Criteria

- Agents cannot enable active-controller mode.
- Controller mode can expire automatically.
- Proposal creation works in observer mode; execution does not.
- Every approval, rejection, expiration, failure, and mode transition is audited.
- Approval UI displays exact command bytes before execution.
- `run_local_command` outside tmux is denied by default.
