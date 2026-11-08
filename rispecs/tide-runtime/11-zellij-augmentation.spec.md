# R11 — Zellij Augmentation Layer RISE Spec
<!-- Ref: jgwill/Miadi#265 -->

**Version:** 0.3
**Status:** Spike Validated — scaffold partial (ingest script + KDL layout outstanding; see RISE-CRITIQUE-ZELLIJ.md)
**RISE-Critique:** `.pde/2605190203--6f129af3-0c46-473f-a55e-391d35f801e3/RISE-CRITIQUE-ZELLIJ.md`
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Spike ID:** `f44563e6-c4fd-49ab-a12f-2d72a5c9028c`
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Companion:** `rispecs/tide-runtime/05-ui-surface.spec.md`
**Survey Artefact:** `f44563e6-c4fd-49ab-a12f-2d72a5c9028c`
**Date:** 2026-05-19

> **State-root note (2026-09-29):** the daemon, `domains.yml` and `daemon.sock` live under
> `MIADI_HOME` (default `~/.miadi/navigator`). The Zellij ingest script and
> `tide_runtime/zellij_bridge.py` still use `~/.hermes/zellij-events.ndjson` (`HERMES_HOME`,
> `HERMES_EVENTS_FILE`). Moving the Zellij event file to the state root is migration debt.

---

## Core Creative Intent

The Zellij augmentation layer enables Tide Runtime to **be present inside the
multiplexer itself** — not only as an external daemon, CLI, or desktop surface,
but as an ambient in-terminal awareness layer that can see pane churn in
real-time and render domain state where William is already working.

This is an augmentation layer, not a substrate replacement mandate. Hermes
Tide Runtime remains tmux-first in v1. Zellij adds a second, richer terminal
surface beside tmux and beside the future `tide studio` desktop surface.

---

## Provenance

This spec is grounded in:

- `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
- `rispecs/tide-runtime/05-ui-surface.spec.md`
- `runtime/tide-runtime/tide_runtime/domain_detector.py`
- `runtime/tide-runtime/tide_runtime/context_engine.py`
- `runtime/tide-runtime/tide_runtime/daemon.py`
- `runtime/tide-runtime/tide_runtime/approval_queue.py`
- survey artefact `f44563e6-c4fd-49ab-a12f-2d72a5c9028c`
- `runtime/tide-runtime/tide_runtime/tui/app.py` — Textual TUI (659 lines, delivered; `tide studio` registered in `cli.py` line 2521)
- `runtime/tide-runtime/tide_runtime/zellij_bridge.py` — Python bridge (`ZellijEventBridge`, delivered)
- `runtime/hermes-navigator-plugin/` — Rust WASM scaffold (partial; ingest script + KDL layout outstanding)
- RISE critique: `.pde/2605190203--6f129af3-0c46-473f-a55e-391d35f801e3/RISE-CRITIQUE-ZELLIJ.md`

The survey artefact identified Zellij as the closest open source substrate to
“tmux + framework to build apps on top of” because its plugin system can render
UI and react to pane/session events rather than only scripting an external
control interface.

---

## Spike Validation Results

> Spike `f44563e6` completed 2026-05-19. Answers to the five validation
> questions below are authoritative for implementation.

### V1 — Zellij Plugin API (confirmed)

`zellij-tile` exposes the following `EventType` variants relevant to Tide Runtime:

| EventType | What it carries | Phase |
|-----------|-----------------|-------|
| `PaneUpdate` | full `PaneManifest` with pane ID, title, cwd, command, is_focused, is_floating | 1 |
| `TabUpdate` | tab index, name, active pane ID, pane count | 1 |
| `SessionUpdate` | session name, connected clients | 1 |
| `PermissionRequestResult` | granted/denied result for each `PermissionType` | 1 |
| `RunCommandResult` | exit code + stderr from `run_command` calls | 1 |
| `Timer` | periodic tick (call `set_timeout` to arm) | 3 |
| `Visible` | plugin pane focus/visibility changes | 3 |
| `CustomMessage` | arbitrary byte payloads from other plugins | 4 |

**Subscription rule:** subscribe only to the types used. Over-subscription causes
unnecessary `update()` calls and slows the render loop.

The `ZellijPlugin` trait (via `register_plugin!` macro) requires exactly three
methods: `load(&mut self, config: BTreeMap<String, String>)`,
`update(&mut self, event: Event) -> bool`, and `render(&mut self, rows: usize, cols: usize)`.

### V2 — IPC Feasibility (resolved: file-based NDJSON)

**WASM sandbox constraint:** Zellij plugins run as `wasm32-wasi` guests. The
host provides a restricted WASI environment. Two mechanisms exist for reaching
the host filesystem:

| Mechanism | Availability | Verdict |
|-----------|-------------|---------|
| WASI direct `open()` with `FullHdAccess` | Zellij >= 0.40; read confirmed, write varies by platform | **read-only only in Phase 1** |
| `run_command(cmd, env, cwd, context)` | stable since 0.38; runs as the host user process | **YES — write path for Phase 1** |
| Unix domain socket from WASM | not exposed by Zellij WASI runtime | **NO — not available** |

**Phase 1 IPC contract:**

```
plugin (WASM)
  |- run_command ["tide-zellij-ingest", "<json-line>"]
       | (host process, runs as the login user)
       v
  tide-zellij-ingest (shell script)
       | appends JSON line to
       v
  ~/.hermes/zellij-events.ndjson   (newline-delimited JSON, append-only)
       | tailed by
       v
  ZellijEventStream (Python async generator in zellij_bridge.py)
       | yields ZellijEvent
       v
  DomainDetector.detect(cwd=...) -> DomainMatch(signal_type="ZELLIJ_EVENT", confidence=85)
       |
       v
  ContextEngine.ingest_external_match(source="zellij", ...)
```

The `~/.hermes/zellij-events.sock` path referenced in Version 0.1 is
**deferred to Phase 2** pending WASI socket support stabilisation. The ndjson
file is the authoritative Phase 1 transport.

**Permission required:** `RunCommands` (to call `run_command`).
**Optional Phase 1 read permission:** `FullHdAccess` (to read
`~/.hermes/context-snapshot.json` for status rendering).

### V3 — Coexistence Topology (confirmed)

Zellij and tmux **should not nest** — running Zellij inside a tmux pane produces
terminal control sequence conflicts (mouse, alternate screen, resize signals) and
is not a supported configuration.

**Recommended topology:**

```
Terminal emulator (Kitty / Konsole / foot)
+-- window A: tmux (v1 primary substrate)
|     +-- sessions, windows, panes  <-- ContextEngine polling
+-- window B: Zellij (augmentation surface)
      +-- hermes-status layout      <-- HermesNavPlugin renders here
```

Both windows talk to the **single Tide Runtime daemon** via `~/.miadi/navigator/`.
The daemon integrates tmux-polled context and Zellij-pushed events into one
`ContextSnapshot`.

### V4 — Plugin Dev Loop (confirmed)

```bash
# 1. Add wasm32-wasi target (one-time)
rustup target add wasm32-wasi

# 2. Build
cd runtime/hermes-navigator-plugin
cargo build --release --target wasm32-wasi

# 3. Install
cp target/wasm32-wasi/release/tide_runtime_plugin.wasm \
   ~/.config/zellij/plugins/

# 4. Reload without restarting Zellij
# In any Zellij pane: Ctrl-g then :reload-plugin tide_runtime_plugin
```

**Typical incremental compile time:** 5-15 s for a small plugin (cold: 60-90 s).
The `zellij-tile` crate is pure Rust with no C deps; CI is feasible.

**Template scaffold:** `runtime/hermes-navigator-plugin/` (produced by this spike).

### V5 — Status Bar Rendering (confirmed)

A Zellij plugin renders its UI by writing ANSI sequences to **stdout inside
`render(rows, cols)`**. No special `UiComponent` object model is required; the
render function owns the entire pane rectangle.

```rust
fn render(&mut self, _rows: usize, _cols: usize) {
    // ANSI bold + reset
    print!("\x1b[0;1m{} {}\x1b[0m  {} panes  {}  {} pending",
        domain_dot, domain_label, pane_count, mode_label, pending_count);
}
```

**Status-bar positioning:** place the plugin in a `size=2 borderless=true` pane
at the bottom of the layout. Call `set_selectable(false)` in `load()` so it does
not steal keyboard focus. This is simpler than replacing Zellij's native status
bar and avoids conflicts with default keybindings.

**Ribbon-style render** (Zellij DCS palette sequences) is available but optional
for Phase 1; plain ANSI is sufficient and more portable.


---

## RISE Analysis

### R — Reverse-engineer Current Reality

Tide Runtime already has a coherent runtime spine:

- **tmux-centric terminal awareness** via `DomainDetector` and
  `ContextEngine.collect_terminal_snapshot()`
- **domain detection** today driven by pane cwd, git remote, tmux naming, and
  environment signals
- **observer/controller safety model** via `NavigatorMode` and `ApprovalQueue`
- **Python daemon with Unix socket IPC** via `~/.miadi/navigator/daemon.sock`
- **desktop/UI line** already specified in `05-ui-surface.spec.md` as the
  R6a primary desktop surface (`tide studio` direction), separate from the
  tmux substrate
- **Textual/desktop-scale interaction need** already established: approval cards,
  domain map, session continuity, and ambient status are all desktop-surface
  concerns even when not yet fully implemented in the runtime tree

What Tide Runtime does **not** currently have:

- no native Zellij adapter
- no push-based pane event ingestion from a terminal multiplexer
- no in-multiplexer rendered status surface tied to daemon context
- no way to draw approval affordances *inside* a multiplexer pane rather than in
  an external overlay/TUI

### I — Intent-extract

Zellij adds capabilities tmux cannot provide natively:

- **WASM plugin runtime** (`zellij-tile`) for first-class in-multiplexer UI
- **real-time event stream** for pane/tab/session changes rather than pure
  polling
- **custom status bars and floating panes** that are native Zellij surfaces
- **host/plugin protocol abstraction** already carried by Zellij’s plugin system
  (plugin commands/events cross the host boundary through the `zellij-tile`
  interface rather than shelling out to tmux)
- **UI rendered alongside terminal content** inside the multiplexer itself,
  which tmux does not provide beyond status lines and pane titles

The intent is therefore not “replace tmux with Zellij”. The intent is to create
an **augmentation sidecar**:

1. tmux remains the proven v1 substrate
2. Zellij becomes the richer native-terminal UI substrate
3. Tide Runtime daemon remains the single local source of truth
4. `tide studio` remains the high-bandwidth desktop/TUI surface
5. the plugin becomes the low-bandwidth ambient surface inside terminal work

### S — Specify

See sections below.

### E — Export

This spec exports as:

- Rust plugin: `runtime/hermes-navigator-plugin/` (spike scaffold produced)
- Python bridge: `runtime/tide-runtime/tide_runtime/zellij_bridge.py` (spike scaffold produced)
- Derived daemon snapshot: `~/.hermes/context-snapshot.json`
- Local event ingress (Phase 1): `~/.hermes/zellij-events.ndjson` (append-only file via `run_command`)
- Local event ingress (Phase 2, deferred): `~/.hermes/zellij-events.sock` (Unix domain socket)
- Layouts: `runtime/hermes-navigator-plugin/layouts/`
- Ingest script: `runtime/hermes-navigator-plugin/scripts/tide-zellij-ingest`

---

## Zellij Capability Delta

| Capability | tmux today | Zellij augmentation |
|------------|------------|---------------------|
| Pane awareness | polled via CLI | pushed via `Event::PaneUpdate` |
| Tab awareness | indirect / shell naming | pushed via `Event::TabUpdate` |
| Session awareness | tmux session name only | pushed via `Event::SessionUpdate` |
| In-terminal UI | status line only | plugin pane, ribbons, floating panes |
| Approval UI inside multiplexer | no | yes, Phase 4 |
| Host/plugin protocol | shell subprocesses | Zellij host ↔ WASM plugin contract |
| Domain ambient display | external CLI/TUI | native plugin status bar |

---

## Architectural Positioning

```text
┌──────────────────────────────────────────────────────────────────┐
│                    Tide Runtime Daemon                       │
│      daemon.sock  |  context/latest.json  |  approval queue      │
└───────────────┬───────────────────────────────┬───────────────────┘
                │                               │
                │ writes compact UI snapshot    │ tails NDJSON event log
                │                               │ (ZellijEventBridge task)
                ▼                               ▲
      ~/.hermes/context-snapshot.json      ~/.hermes/zellij-events.ndjson
                │                               ▲
                │ read for render               │ NDJSON append (Phase 1)
                ▼                               │ Unix socket (Phase 2)
┌──────────────────────────────────────────────────────────────────┐
│          HermesNavPlugin (Rust / zellij-tile / WASM)            │
│  subscribe(events) -> update() -> render() -> run_command sink  │
└──────────────────────────────────────────────────────────────────┘
                ▲
                │ protobuf-backed host/plugin messages abstracted by
                │ `zellij-tile`
                │
┌──────────────────────────────────────────────────────────────────┐
│                          Zellij Host                             │
│     PaneUpdate | TabUpdate | SessionUpdate | floating panes      │
└──────────────────────────────────────────────────────────────────┘
```

This keeps the responsibility split clean:

- **Zellij host** owns pane lifecycle and plugin hosting
- **HermesNavPlugin** owns in-terminal presentation + event summarization
- **ZellijEventBridge** owns translation into Tide Runtime semantics
- **Tide Runtime daemon** remains the local authority for context, sessions, and
  approval state

---

## WASM / Host Model

HermesNavPlugin must be designed around Zellij’s actual plugin model rather than
around tmux habits.

### Runtime facts

- The plugin is a **WASM guest** implementing `zellij_tile::prelude::ZellijPlugin`
- It is loaded by Zellij from a `file:` plugin URL in the layout
- It receives state via subscribed `EventType`s in `update()`
- It renders UI from `render()` by printing ANSI / Zellij DCS UI components to
  stdout
- It should call `set_selectable(false)` when used as a status-bar pane
- It should request only the minimum permissions required for each phase

### Required permissions by phase

| Phase | Permission | Why |
|-------|------------|-----|
| 1 | `RunCommands` | **required** — calls `run_command(["tide-zellij-ingest", ...])` to write events to the host filesystem; without this, the entire IPC path is blocked at the WASM boundary |
| 1 | `ReadApplicationState` | read pane/tab/session state |
| 1 | `FullHdAccess` (conditional) | read `~/.hermes/context-snapshot.json` for status rendering; required if the snapshot path is outside Zellij's host folder sandbox |
| 3 | `OpenTerminalsOrPlugins` (optional) | open a floating approval pane or helper plugin |
| 4 | `ChangeApplicationState` (optional) | if plugin initiates Zellij-native pane focus actions |

> **RISE note (v0.3):** `RunCommands` was absent from v0.2 but is present and required in the Rust implementation (`lib.rs` line 203). This omission is corrected here. Any port of the spec that lacks `RunCommands` in Phase 1 will silently fail to emit any events.

### Technical caution

The Phase 1 IPC transport is `run_command → tide-zellij-ingest → ~/.hermes/zellij-events.ndjson`.
The Phase 2 transport (deferred) is a Unix domain socket. The plugin must hide
this behind an `EventSink` abstraction so the switch is a single-impl change:

```rust
trait EventSink {
    fn emit(&mut self, line: &str);
}
```

**Transport contract (Phase 1):** the WASM plugin calls:

```rust
run_command(
    &["tide-zellij-ingest", json_line],
    BTreeMap::new(),
    PathBuf::from("/"),
    BTreeMap::new(),
);
```

The ingest script appends the JSON line to `~/.hermes/zellij-events.ndjson`.
The Python bridge tails that file. The `.sock` path is **Phase 2 only**.

### Technical caution — pane CWD field

In `zellij-tile 0.14`, `PaneInfo::pane_content_filepath` is the path of captured
pane content (scroll buffer), **not** the shell's current working directory.
The current working directory is not directly exposed in `PaneInfo` in most
zellij-tile versions.

**Implementation rule:** before relying on `pane_content_filepath` for CWD-based
domain detection, validate against the actual `zellij-tile 0.14` API. If absent,
fall back to session name / tab name matching. Domain detection by CWD will
require either:
- A Zellij version that exposes `pane_cwd` directly in `PaneInfo`, or
- A `FullHdAccess` read of `/proc/<pid>/cwd` for the pane's shell process

This is a Phase 1 implementation risk; the spec accepts degraded CWD detection
until the correct field is confirmed.

---

## Component 1 — `HermesNavPlugin`

### Purpose

A Zellij plugin that turns Zellij-native events into Tide Runtime event
summaries and renders a compact domain-aware status bar inside the
multiplexer.

### Required subscriptions

```rust
subscribe(&[
    EventType::PaneUpdate,
    EventType::TabUpdate,
    EventType::SessionUpdate,
    EventType::PermissionRequestResult,
]);
```

`PaneUpdate`, `TabUpdate`, and `SessionUpdate` are the mandatory v1 sources.
`PermissionRequestResult` is required because the plugin must degrade cleanly if
permissions are denied.

### Plugin responsibilities

1. Subscribe to Zellij pane/tab/session lifecycle events
2. Normalize the current active pane/session/tab state into a compact JSON line
3. Emit that line via `run_command(["tide-zellij-ingest", ...])` → appends to `~/.hermes/zellij-events.ndjson` (Phase 1); Phase 2 will use Unix socket
4. Read `~/.hermes/context-snapshot.json` and cache the latest compact domain
   state for rendering
5. Render a borderless, one-line or two-line status bar pane
6. Stay read-only in Phases 1-3; no silent focus, no direct approval execution

### Suggested Rust shape

```rust
use std::collections::BTreeMap;
use zellij_tile::prelude::*;

#[derive(Default)]
struct HermesNavPlugin {
    permissions_granted: bool,
    session_name: Option<String>,
    active_tab_name: Option<String>,
    snapshot: Option<ContextSnapshotSummary>,
    event_sink_path: String,
}

impl ZellijPlugin for HermesNavPlugin {
    fn load(&mut self, _config: BTreeMap<String, String>) {
        set_selectable(false);
        request_permission(&[
            PermissionType::ReadApplicationState,
            PermissionType::FullHdAccess,
        ]);
        subscribe(&[
            EventType::PaneUpdate,
            EventType::TabUpdate,
            EventType::SessionUpdate,
            EventType::PermissionRequestResult,
        ]);
    }

    fn update(&mut self, event: Event) -> bool {
        self.handle_event(event);
        true
    }

    fn render(&mut self, rows: usize, cols: usize) {
        self.render_status_bar(rows, cols);
    }
}

register_plugin!(HermesNavPlugin);
```

### Event summary contract

Each emitted line is newline-delimited JSON.

```json
{
  "contract_version": "hermes.navigator.zellij.v1",
  "timestamp": "2026-05-19T12:34:56Z",
  "event_type": "PaneUpdate",
  "zellij_pid": 18422,
  "client_id": 1,
  "session_name": "miadi-dev",
  "tab_name": "spec-work",
  "tab_position": 0,
  "focused_pane": {
    "pane_id": "terminal:7",
    "title": "editor",
    "cwd": "/usr/local/src/ironsilk",
    "command": ["nvim"],
    "is_floating": false,
    "is_focused": true
  },
  "pane_count": 6,
  "tab_count": 2
}
```

### Render contract

The plugin renders the **active domain**, not a full desktop map.

Minimum status-line payload:

```json
{
  "contract_version": "hermes.navigator.zellij.snapshot.v1",
  "generated_at": "2026-05-19T12:34:54Z",
  "mode": "observer",
  "active_domain": {
    "id": "miadi",
    "label": "Miadi",
    "direction": "east",
    "color": "#E8A02D"
  },
  "pending_proposals": 2,
  "domain_counts": {
    "miadi": 14,
    "aureon": 8,
    "medicine-wheel": 5
  }
}
```

Suggested compact render:

```text
◉ miadi  14 panes  observer  2 pending
```

Suggested enhanced render using Zellij ribbons:

```text
[◉ MIADI] [14 panes] [observer] [2 pending]
```

### Degraded states

| Condition | Render |
|-----------|--------|
| no permissions | `hermes: permission needed` |
| no snapshot file | `hermes: waiting for daemon` |
| no domain resolved | `hermes: domain unknown` |
| bridge unavailable | `hermes: event sink offline` |

---

## Component 2 — `ZellijEventBridge`

**Target file:** `runtime/tide-runtime/tide_runtime/zellij_bridge.py`

### Purpose

Consume Zellij plugin event summaries, convert them into Tide Runtime
signals, and feed them into the existing `ContextEngine` / daemon state as a
high-confidence substrate adapter.

### Public types

> **RISE note (v0.3):** Implementation class is `ZellijEventBridge` (not `HermesZellijBridge`).
> File: `runtime/tide-runtime/tide_runtime/zellij_bridge.py`.

```python
from __future__ import annotations

from collections.abc import AsyncIterator
from dataclasses import dataclass
from pathlib import Path

from tide_runtime.models import DomainMatch

@dataclass
class ZellijEvent:
    contract_version: str
    timestamp: str
    event_type: str
    session_name: str | None
    tab_name: str | None
    tab_position: int | None
    pane_id: str | None
    pane_title: str | None
    pane_cwd: str | None
    command: list[str]
    pane_count: int
    tab_count: int
    raw: dict

ZellijEventStream = AsyncIterator[ZellijEvent]

class ZellijEventBridge:
    def __init__(self, events_file: Path, detector, context_engine) -> None: ...
    async def zellij_event_stream(self) -> ZellijEventStream: ...
    async def run_forever(self) -> None: ...
    def event_to_match(self, event: ZellijEvent) -> DomainMatch | None: ...
```

### Responsibilities

1. Tail `~/.hermes/zellij-events.ndjson` (Phase 1 transport)
2. Read one JSON event per line
3. Parse into `ZellijEvent`
4. Convert each event into `DomainMatch(signal_type="ZELLIJ_EVENT")`
5. Feed the match into `ContextEngine` via `ingest_external_match` (see seam below)
6. Maintain a short-lived in-memory cache keyed by Zellij pane identity

### `ZELLIJ_EVENT` signal

`domain_detector.py` gains a new signal type:

| Signal | Confidence | Meaning |
|--------|------------|---------|
| `ZELLIJ_EVENT` | 85 | Real-time Zellij pane/tab/session event resolved into a domain |

It sits between `TMUX_NAME` (90) and `GIT_REMOTE` (80):

```text
EXPLICIT 100
TMUX_NAME 90
ZELLIJ_EVENT 85
GIT_REMOTE 80
PATH_PREFIX 70
HEURISTIC 50
```

### Match conversion rule

The bridge should not fake tmux pane IDs. It should instead translate Zellij
state into a domain detection using the existing config registry.

```python
def event_to_match(self, event: ZellijEvent) -> DomainMatch | None:
    if not event.pane_cwd and not event.session_name and not event.tab_name:
        return None

    base = None
    if event.pane_cwd:
        base = self._detector.detect(cwd=event.pane_cwd, env={})

    if base:
        return DomainMatch(
            domain_id=base.domain_id,
            confidence=85,
            signal_type="ZELLIJ_EVENT",
            source_detail=(
                f"zellij session={event.session_name!r} tab={event.tab_name!r} "
                f"pane={event.pane_id!r} cwd={event.pane_cwd!r}"
            ),
        )

    return self._match_from_aliases(event.session_name, event.tab_name)
```

### ContextEngine integration contract — REQUIRED SEAM (Phase 2)

> **RISE note (v0.3):** This method does not yet exist in `context_engine.py`.
> It is currently called via `getattr(..., None)` in the bridge, which silently
> no-ops. This seam **must** be added to `context_engine.py` before Phase 2
> can function. It is a blocking deliverable for Phase 2, not an optional extension.

Because `TerminalContext` is tmux-shaped today (`tmux_pane`), the bridge should
**not** overload Zellij panes into that field. Instead, add a new method:

```python
# context_engine.py — REQUIRED addition for Phase 2
def ingest_external_match(
    self,
    *,
    source: str,           # e.g. "zellij"
    surface_id: str,       # e.g. "zellij:miadi-dev:0:terminal:7"
    match: DomainMatch,  # confidence=85, signal_type="ZELLIJ_EVENT"
    metadata: dict,        # raw event payload for provenance
) -> None:
    """Merge an external substrate match into the active context snapshot.

    Keeps tmux identity and Zellij identity distinct: both contribute to
    domain confidence but neither overwrites the other's surface record.
    """
    ...
```

The implementation should:
1. Update the `ContextSnapshot` domain confidence using `match`
2. Record provenance as `source="zellij"`, not as a tmux pane
3. Not break existing tmux polling loop

**Phase 2 exit criterion:** `ingest_external_match` must exist and be called
successfully. Verify with a test that logs `source="zellij"` entries in the
running daemon before claiming Phase 2 complete.


### Daemon wiring

The daemon remains the same process boundary for both tmux and Zellij:

```text
NavigatorDaemon
  ├─ ContextEngine polling loop (tmux, desktop observer)
  ├─ ZellijEventBridge task (zellij event ingestion)
  └─ daemon.sock request server (CLI / studio / Telegram)
```

---

## Component 3 — Layout Contract

### Important note on format

Current Zellij layouts are **KDL**, not YAML. This spec includes a YAML-shaped
intent block because the planning request asked for YAML, but the executable
layout shipped with implementation should be KDL.

### YAML-shaped intent

```yaml
layout:
  direction: vertical
  panes:
    - kind: workspace
      flex: 1
    - kind: plugin
      position: status-bar
      borderless: true
      size: 2
      plugin:
        location: file:~/.config/zellij/plugins/tide_runtime_plugin.wasm
        configuration:
          ingest_script: tide-zellij-ingest
          snapshot_path: ~/.hermes/context-snapshot.json
```

> **RISE note (v0.3):** The plugin reads `ingest_script` (name of the host-side
> script) and `snapshot_path` from layout config (see `lib.rs` `load()`).
> The previous `event_sink` key did not match the implementation and is corrected here.

### Canonical KDL example

```kdl
layout {
    pane split_direction="vertical" {
        pane
        pane size=2 borderless=true {
            plugin location="file:~/.config/zellij/plugins/tide_runtime_plugin.wasm" {
                ingest_script "tide-zellij-ingest"
                snapshot_path "~/.hermes/context-snapshot.json"
            }
        }
    }
}
```

### Positioning rule

Phase 1 uses a **bottom borderless plugin pane** that behaves like a status bar.
It is simpler and more explicit than replacing Zellij’s built-in bar outright.
A true built-in-bar replacement can be explored after the plugin contract is
stable.

---

## Component 4 — Coexistence Contract

Zellij is an augmentation surface, not a fork in system identity.

### Rules

1. **tmux and Zellij may run simultaneously** in different terminal windows/tabs
2. **one Tide Runtime daemon** serves both
3. **one domain registry** (`~/.miadi/navigator/domains.yml`) governs both
4. **one approval queue** remains authoritative
5. **one daemon query socket** (`~/.miadi/navigator/daemon.sock`) remains the public
   interface for CLI, `tide studio`, and Telegram
6. **one Zellij event ingress** (`~/.hermes/zellij-events.ndjson` Phase 1; `.sock` Phase 2) feeds the daemon

### Surface ownership

| Surface | Primary role | Authority |
|---------|--------------|-----------|
| tmux | substrate of record for v1 terminal polling and focus | `ContextEngine`, `DomainFocus` |
| Zellij | event-rich ambient UI + future approval surface | `HermesNavPlugin`, `ZellijEventBridge` |
| `tide studio` | dense map / high-bandwidth review surface | daemon-backed desktop surface |

### Merge rule

If tmux and Zellij both identify the same domain, the daemon merges them into
one domain summary but preserves source provenance:

```json
{
  "domain_id": "miadi",
  "sources": ["tmux", "zellij"],
  "active_surface": "zellij",
  "confidence": 85
}
```

### Safety rule

Phases 1-3 are **observer-only** from the plugin perspective. Rendering state or
opening a review pane is allowed; directly executing terminal actions is not.
All approvals continue to route through the existing `ApprovalQueue` and daemon
mode policy.

---

## Relationship To The Existing UI Surface

The Zellij plugin does not replace `05-ui-surface.spec.md`.

- `tide studio` / R6a remains the **high-information** desktop surface
- HermesNavPlugin is the **ambient** surface visible during terminal work
- The same daemon snapshot can feed both
- The same pending proposal count can appear in both
- Phase 4 may let the plugin render a small approval list, but complex editing,
  history, and full domain mapping still belong to the desktop surface

This preserves the layered UI strategy:

```text
ambient in-pane signal   -> HermesNavPlugin
full domain desktop    -> tide studio
remote continuity        -> Telegram bridge
```

---

## Key Interface Snippets

### Plugin-side snapshot reader

```rust
#[derive(serde::Deserialize, Clone)]
struct ContextSnapshotSummary {
    contract_version: String,
    generated_at: String,
    mode: String,
    active_domain: Option<ActiveDomainSummary>,
    pending_proposals: usize,
    domain_counts: std::collections::BTreeMap<String, usize>,
}

#[derive(serde::Deserialize, Clone)]
struct ActiveDomainSummary {
    id: String,
    label: String,
    direction: Option<String>,
    color: Option<String>,
}
```

### Python bridge task

```python
async def run_forever(self) -> None:
    async for event in self.zellij_event_stream():
        match = self.event_to_match(event)
        if not match:
            continue
        self._context_engine.ingest_external_match(
            source="zellij",
            surface_id=f"zellij:{event.session_name}:{event.tab_position}:{event.pane_id}",
            match=match,
            metadata=event.raw,
        )
```

### Domain detector extension

```python
_CONFIDENCE = {
    "EXPLICIT": 100,
    "TMUX_NAME": 90,
    "ZELLIJ_EVENT": 85,
    "GIT_REMOTE": 80,
    "PATH_PREFIX": 70,
    "HEURISTIC": 50,
}
```

---

## Roadmap

### Phase 1 — Rust plugin skeleton

**Deliverables**

- `hermes-navigator-plugin` crate using `zellij-tile` ✅ (`src/lib.rs`, `src/events.rs`, `Cargo.toml`)
- `load()`, `update()`, `render()` skeleton ✅
- event subscriptions for pane/tab/session updates ✅
- line-delimited event writer via `run_command` → `~/.hermes/zellij-events.ndjson` ✅ (RunCommandSink)
- `tide-zellij-ingest` shell script (appends JSON line to NDJSON file) ❌ **MISSING — blocks Phase 1 exit**
- KDL layout file in `runtime/hermes-navigator-plugin/layouts/hermes-nav.kdl` ❌ **MISSING — blocks usability**
- Basic status-bar rendering in plugin pane ✅ (Phase 1 fallback render implemented)

> **RISE note (v0.3):** The Rust scaffold is substantive but Phase 1 cannot
> be declared complete until `tide-zellij-ingest` and the KDL layout exist.
> The ingest script must be installable (added to `hermes-navigator` Python
> package as a console_script or distributed separately via the Rust crate).
> Decide the installation path before writing the script.

**Exit criteria**

- plugin loads in Zellij with `RunCommands`, `ReadApplicationState`, and `FullHdAccess` granted
- pane/tab/session events produce parseable JSON lines in `~/.hermes/zellij-events.ndjson`
- plugin degrades cleanly when snapshot file is absent (shows `hermes: waiting for daemon`)
- `tide-zellij-ingest` script exists, is on PATH, and appends correctly

### Phase 2 — Python bridge + ContextEngine seam

**Deliverables**

- `tide_runtime/zellij_bridge.py` ✅ (`ZellijEventBridge`, `ZellijEvent`, `run_forever`)
- `ZellijEvent` parser + `ZellijEventStream` ✅
- `DomainMatch(signal_type="ZELLIJ_EVENT", confidence=85)` mapping ✅
- `ContextEngine.ingest_external_match(source, surface_id, match, metadata)` method ❌ **MISSING — bridge silently no-ops without it**
- `ZELLIJ_EVENT` confidence constant added to `domain_detector.py` ❌ **MISSING**
- daemon task wiring so bridge runs beside tmux polling ❌ **not yet wired in daemon.py**

**Exit criteria**

- daemon ingests Zellij events without breaking tmux polling
- `ingest_external_match` is called and logged with `source="zellij"`
- Zellij-derived matches appear as high-confidence context signals
- provenance remains visible as `source="zellij"` in daemon logs

### Phase 3 — Plugin status rendering

**Deliverables**

- compact status-bar rendering using snapshot file
- domain color + name + mode + pending proposal count
- cached snapshot read path with mtime guard

**Exit criteria**

- plugin visibly shows active domain state from Hermes context
- observer/controller mode is legible in the bar
- stale snapshot state renders as degraded, not misleading

### Phase 4 — Bidirectional approval UI

**Deliverables**

- plugin renders pending approval items in a floating or expanded pane
- plugin can send approve/reject intents to daemon
- `tide studio` and plugin share one approval queue contract

**Exit criteria**

- plugin approval UI is additive, not authority-splitting
- controller gating still lives in daemon policy
- no action bypasses approval logging or audit

---

## Acceptance Criteria

- A reader can build a Rust `zellij-tile` plugin from this spec without guessing
  the event subscriptions or render role
- A reader can build `zellij_bridge.py` from this spec without guessing the
  Python public types or socket path
- `DomainDetector` extension is explicit: `ZELLIJ_EVENT` at confidence 85
- Coexistence is explicit: tmux and Zellij share one daemon and one domain
  registry
- The spec is honest about Zellij realities: WASM plugin guest, KDL layouts,
  event subscription model, and sandboxed local I/O considerations

---

## Non-goals

- replacing tmux as the required v1 substrate
- moving Tide Runtime runtime authority out of the Python daemon
- collapsing the desktop `tide studio` surface into the plugin
- inventing network transport for Zellij in v1
- bypassing approval/audit policy through plugin-side direct execution
