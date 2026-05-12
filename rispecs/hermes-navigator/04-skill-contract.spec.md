# R8 — Hermes Skill Interface Contract RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 1.0
**Status:** Draft
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Parent:** `rispecs/hermes-navigator/00-hermes-navigator-master.spec.md`
**Date:** 2026-04-29

---

## Core Creative Intent

The Hermes Skill Interface enables William to **create a composable, ecosystem-compatible capability surface** for Hermes Navigator — a surface that any Hermes-class agent can call without knowing the implementation details of universe detection, context collection, or session storage.

Skills are the unit of capability composition in the Hermes ecosystem. The Navigator skill makes multiverse context management a first-class, reusable, provider-neutral capability.

---

## RISE Analysis

### R — Reverse-engineer Current Reality

- Navigator capabilities are currently only accessible via `hnavig` CLI (local shell only)
- No standard interface exists for agents to query universe context
- Action proposals have no structured approval surface
- Session continuity has no agent-callable API

### I — Intent-extract

William wants Navigator capabilities to be **callable from any Hermes-class agent**, including Claude, Gemini, Copilot, and local scripts, through a uniform skill interface. The skill manifest is the contract that makes this possible without coupling to any specific agent implementation.

### S — Specify

See sections below.

---

## Skill Manifest Format

Skills are defined in YAML. The manifest is the machine-readable contract.

```yaml
skill_id: hermes.navigator.v1
name: Hermes Navigator
version: "1.0.0"
compatible_with: ["hermes.navigator.daemon.v1"]
description: "Multiverse context management — universe detection, focus, and session continuity"
issue: "jgwill/Miadi#265"
runtime: "hermes_navigator.cli"
entry_point: "runtime/hermes-navigator"

mode_gated:
  observer:
    - focus.report
    - context.get
    - session.resume
    - session.list
    - propose.send
    - propose.list
    - propose.reject
  active_controller:
    - focus.activate
    - propose.approve
```

**Mode gating:** Actions in `observer` list are always available. Actions in `active_controller` list require the navigator to be in `ACTIVE_CONTROLLER` mode. Calling a controller action in observer mode returns `mode_error: requires active_controller mode`.

Proposal creation is intentionally allowed in observer mode when implemented as
`proposal.create` / `propose.send`: adding an item to the queue is not terminal
execution. Approval and execution remain active-controller gated.

---

## Versioning Policy

- `skill_id: hermes.navigator.v1` is stable for the v1 action namespace.
- `version` follows semantic versioning for the manifest document.
- Adding optional input fields is minor-version compatible.
- Removing fields, changing required input shape, or changing output semantics
  requires `hermes.navigator.v2`.
- `compatible_with` lists daemon/socket contracts the manifest expects.
- Cross-provider parity is not considered proven until the same fixture manifest
  is loaded by at least two Hermes-class caller harnesses.

---

## Action Definitions

### `navigator.focus(universe_name)` — R4 Minimum Primitive

```yaml
focus.report:
  description: "List terminals for a named universe (observer mode)"
  input:
    universe: {type: string, required: true, description: "Universe name or alias"}
  output:
    terminals: {type: array, items: TerminalContext}
    universe_id: {type: string}
    confidence_min: {type: integer}
  errors:
    - universe_not_found
    - no_terminals_detected

focus.activate:
  description: "Switch tmux focus to terminal group for universe"
  input:
    universe: {type: string, required: true}
  output:
    activated: {type: boolean}
    pane_ids: {type: array, items: string}
  approval_required: true
  errors:
    - universe_not_found
    - tmux_unavailable
    - approval_denied
```

### `navigator.context(universe_name?, format?)` — R2 Surface

```yaml
context.get:
  description: "Return current context snapshot, optionally filtered by universe"
  input:
    universe: {type: string, required: false}
    format: {type: string, enum: [json, table, summary], default: summary}
    since: {type: string, required: false, description: "ISO-8601 timestamp"}
  output:
    snapshot: {type: object, schema: ContextSnapshot}
  errors:
    - no_snapshot_available
    - daemon_not_running
```

### `navigator.propose(action)` — R5 Approval Queue

```yaml
propose.send:
  description: "Add a proposed action to the approval queue"
  input:
    action:
      type: object
      properties:
        description: {type: string, required: true}
        target_universe: {type: string}
        terminal_id: {type: string}
        command: {type: string, required: true}
  output:
    action_id: {type: string}
    status: {type: string, enum: [pending]}
  approval_required: false
  errors:
    - universe_not_found
    - invalid_action_type

propose.list:
  description: "List pending proposed actions"
  input:
    target_universe: {type: string, required: false}
  output:
    actions: {type: array, items: ProposedAction}
  errors:
    - daemon_not_running

propose.reject:
  description: "Reject a pending proposed action"
  input:
    action_id: {type: string, required: true}
    reason: {type: string, required: false}
  output:
    rejected: {type: boolean}
    action_id: {type: string}
  errors:
    - action_not_found
    - action_already_resolved
    - action_expired

propose.approve:
  description: "Approve and execute a proposed action"
  input:
    action_id: {type: string, required: true}
  output:
    executed: {type: boolean}
    result: {type: string}
  errors:
    - action_not_found
    - action_already_resolved
    - action_expired
    - execution_failed
```

### `navigator.session.resume(name)` — R7 Rehydration

```yaml
session.resume:
  description: "Rehydrate named session context and continuation payload"
  input:
    name: {type: string, required: true}
  output:
    session: {type: object, schema: NamedSession}
    continuation: {type: object, nullable: true}
  errors:
    - session_not_found

session.list:
  description: "List all named sessions"
  input:
    include_archived: {type: boolean, default: false}
  output:
    sessions: {type: array, items: NamedSession}
```

---

## Approval Queue Data Model

```python
@dataclass
class ProposedAction:
    id: str                   # UUID
    description: str          # human-readable: "Close all Aureon test terminals"
    target_universe: str      # "aureon"
    terminal_id: str | None   # tmux pane id, if known
    command: str              # shell command to execute
    status: str               # "pending" | "approved" | "rejected" | "executed" | "failed"
    created_at: str           # ISO-8601
    resolved_at: str | None
    rejection_reason: str | None
```

`signal_type`, action `status`, and action type fields should become enums or
literal unions in implementation code before broadening provider callers.

### Action Lifecycle

```
PENDING → approved? → APPROVED → execute() → EXECUTED
                                           ↘ FAILED
       → rejected? → REJECTED
```

Actions expire after 10 minutes if not resolved (configurable).

Lifecycle events append to `~/.hermes/audit/actions.ndjson`. Rejected, expired,
executed, and failed actions are terminal states and cannot be replayed by
changing their status back to pending.

---

## Observer vs Active-Controller Mode Gating

| Mode | Available Actions | How to activate |
|------|------------------|-----------------|
| `OBSERVER` (default) | `focus.report`, `context.get`, `session.resume`, `session.list`, `propose.send`, `propose.list`, `propose.reject` | Default on install |
| `ACTIVE_CONTROLLER` | All observer actions + `focus.activate`, `propose.approve` | `hnavig mode controller` |

**Safety rule:** `ACTIVE_CONTROLLER` mode must be explicitly enabled. It does not activate automatically, even if a skill call requests it. A mode error is returned to the caller.

**Persistence:** Mode is stored in `~/.hermes/config.yml`. It survives daemon restarts.

Recommended safety policy: controller mode downgrades to observer on daemon
restart unless `persist_controller_across_restart: true` is explicitly set.
Controller mode may also carry a TTL.

---

## Creative Advancement Scenarios

### Scenario A — Agent Skill Call

A Claude agent receives a task: "focus my terminal on the Miadi universe". It calls `navigator.focus` with `{universe: "miadi"}`. In observer mode, it receives the terminal list and reports them. William approves an activation, the agent calls `focus.activate`, and the pane switch happens.

### Scenario B — Cross-Provider Parity

The same `navigator.skill.yml` manifest is loaded by a Gemini-based Hermes agent. The agent discovers the same actions with the same input/output contracts. No implementation knowledge is shared; only the manifest. Both agents surface the same capability to William.

### Scenario C — Approval Queue as Safety Net

An agent proposes 5 terminal cleanup actions. All 5 enter the approval queue. William reviews with `hnavig propose list`. He approves 3 and rejects 2. Only the approved actions execute. The rejected ones are logged with his rejection reason for agent learning.

### Scenario D — Cross-Provider Fixture

A Claude harness and a Gemini harness load the same `navigator.skill.yml`
fixture. Both discover `context.get`, `session.resume`, and `proposal.create`
with the same input/output schemas. The parity test proves the manifest, not
provider prose, is the shared capability contract.
