# R9 - Daemon Lifecycle RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 0.1
**Status:** Draft / implementation-facing
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Framework:** RISE (Reverse-engineer -> Intent-extract -> Specify -> Export)
**Date:** 2026-04-29

---

## Core Creative Intent

The Tide Runtime daemon enables William to **create a dependable context hearth**:
a local process that keeps domain context warm, queryable, and recoverable
without turning Miadi routes or agent providers into hidden runtime code.

The daemon is not the agent runtime. It is the local context service that
Hermes-class agents, the desktop overlay, the CLI, and the Telegram bridge can
query through one narrow contract.

---

## RISE Analysis

### R - Reverse-engineer Current Reality

- The current implementation has `tide daemon`, a Unix socket server, a PID
  file, and a continuous `ContextEngine` polling loop.
- The specs mention the daemon from several directions but no document owns its
  lifecycle, socket permissions, recovery behavior, or supervisor story.
- The imported terminal-management survey points toward a project-aware index
  service layered over tmux/WezTerm/tmuxp-style session definitions rather than
  replacing the terminal substrate.
- The Miadi-Agent runtime boundary still belongs to `runtime/hermes-agent`; the
  Tide Runtime daemon must not become the provider runtime.

### I - Intent-extract

William wants to **create one local source of truth for environment state** that
survives channel switches and can be reached by every interface without each
interface rediscovering tmux, parsing logs, or owning persistence.

### S - Specify

See sections below.

### E - Export

- Python daemon: `runtime/tide-runtime/tide_runtime/daemon.py`
- CLI entrypoint: `tide daemon`
- Socket contract: newline-delimited JSON over Unix domain socket
- Supervisor templates: future `runtime/tide-runtime/supervisors/`

---

## Lifecycle Contract

### Process Model

**v1 shape:** one user-local daemon process per host.

```text
tide daemon
  -> write ~/.miadi/navigator/daemon.pid
  -> bind ~/.miadi/navigator/daemon.sock
  -> start ContextEngine polling loop
  -> serve newline-delimited JSON requests
  -> remove PID/socket on clean shutdown
```

The daemon runs as William's user. It must not require root and must not bind a
network socket in v1.

### Supervisor Policy

| Host OS | v1 support | Supervisor path |
|---------|------------|-----------------|
| Linux | Supported | manual foreground first; `systemd --user` template before Phase 2 exit |
| macOS | Supported | manual foreground first; `launchd` plist before desktop overlay alpha |
| Windows/WSL | Best effort | WSL tmux path only; native Windows daemon deferred |

Manual foreground mode is acceptable for Phase 1 smoke tests. A supervised user
service is required before the desktop overlay becomes always-on.

### Single Instance Rule

Before binding the socket, the daemon checks whether `~/.miadi/navigator/daemon.pid`
points at a live process owned by the same user. If it does, startup exits with
a structured error:

```json
{
  "ok": false,
  "error": {
    "code": "daemon_already_running",
    "pid": 12345,
    "socket": "~/.miadi/navigator/daemon.sock"
  }
}
```

If the PID file is stale and the socket is not live, startup may remove both
and continue. Stale cleanup must be logged.

---

## Socket Contract

### Transport

- Unix domain socket at `~/.miadi/navigator/daemon.sock`
- File mode: `0600`
- Parent directory mode: `0700`
- Protocol: one JSON request per line, one JSON response per line
- Maximum request size: 64 KiB in v1
- Timeout: 5 seconds per request unless an action declares a longer timeout

### Request Envelope

```json
{
  "contract_version": "hermes.navigator.daemon.v1",
  "request_id": "uuid",
  "action": "get_context",
  "payload": {
    "domain": "miadi"
  }
}
```

The current implementation accepts a smaller shape (`{"action": "get_context"}`)
for Phase 1 compatibility. The versioned envelope is the target contract before
desktop overlay alpha.

### Response Envelope

```json
{
  "contract_version": "hermes.navigator.daemon.v1",
  "request_id": "uuid",
  "ok": true,
  "data": {}
}
```

Errors are structured:

```json
{
  "contract_version": "hermes.navigator.daemon.v1",
  "request_id": "uuid",
  "ok": false,
  "error": {
    "code": "unknown_action",
    "message": "Unknown action: focus.activate",
    "retryable": false
  }
}
```

---

## Owned Actions

| Action | Mode | Purpose |
|--------|------|---------|
| `ping` | observer | Health check |
| `detect` | observer | Detect domain for cwd or tmux pane |
| `get_context` | observer | Return latest context snapshot |
| `session.create` | observer | Create named session |
| `session.resume` | observer | Resume named session |
| `session.list` | observer | List sessions |
| `proposal.create` | observer | Add proposed action to queue; does not execute |
| `proposal.list` | observer | List pending actions |
| `proposal.approve` | active-controller | Execute approved action |
| `proposal.reject` | observer | Reject action |
| `focus.report` | observer | Report terminals in a domain |
| `focus.activate` | active-controller | Switch tmux focus after approval |

The daemon may delegate implementation to `DomainDetector`, `ContextEngine`,
`SessionStore`, `ApprovalQueue`, and `DomainFocus`, but the socket response
shape stays stable.

---

## Persistence And Recovery

### Files

```text
~/.miadi/navigator/
  daemon.pid
  daemon.sock
  config.yml
  domains.yml
  sessions.db
  context/
    latest.json
    log.ndjson
  audit/
    actions.ndjson
    daemon.ndjson
```

### Recovery Rules

- `latest.json` is written atomically: write temp file, fsync when practical,
  rename into place.
- `log.ndjson` is append-only. On startup, truncated final lines are ignored and
  recorded in `audit/daemon.ndjson`.
- Pending approvals survive restart because they live in SQLite.
- In-flight socket requests are not durable; callers retry with `request_id`.
- Context polling resumes from current environment state; it does not replay
  missed host events.

---

## Creative Advancement Scenarios

### Scenario A - Desk Return

**Desired Outcome:** William returns to the desk and immediately sees current
Miadi state.
**Current Reality:** Terminals have changed since he walked away.
**Natural Progression:** The supervised daemon kept polling and wrote
`latest.json`; the overlay reads the socket instead of scanning tmux itself.
**Resolution:** The desktop overlay opens in under 5 seconds with current pane
counts and last activity.

### Scenario B - Stale Daemon Recovery

**Desired Outcome:** A reboot does not leave confusing stale state.
**Current Reality:** A PID file can remain after a crash.
**Natural Progression:** Startup checks live process ownership, removes stale
PID/socket files, logs the cleanup, and starts fresh.
**Resolution:** `tide daemon` becomes predictable enough for launchd/systemd.

### Scenario C - Interface Parity

**Desired Outcome:** CLI, overlay, and Telegram see the same session state.
**Current Reality:** Each interface could grow its own local logic.
**Natural Progression:** All interfaces call the daemon socket and receive the
same response envelope.
**Resolution:** Adding a front-end does not fork the context model.

---

## Acceptance Criteria

- `tide daemon` refuses a second live instance with a structured error.
- Socket and parent directory permissions are user-only.
- `ping`, `detect`, and `get_context` work through the versioned envelope.
- Context writes use atomic `latest.json` replacement.
- Daemon shutdown removes socket and PID file.
- Linux `systemd --user` and macOS `launchd` templates are documented before
  desktop overlay alpha.
