# hermes-navigator-plugin

> **Ref:** jgwill/Miadi#265 — Zellij Augmentation Layer (R11)

A [Zellij](https://zellij.dev) WASM plugin that acts as an ambient sidecar
to the Hermes Navigator Python daemon. It pushes real-time pane/tab/session
events into the Hermes context pipeline without replacing tmux support.

---

## What it does

- Subscribes to Zellij's `PaneUpdate`, `TabUpdate`, and `SessionUpdate` events
- Serialises each event to a compact JSON line
- Calls `hnavig-zellij-ingest <json>` via Zellij's `run_command` host function
  (the only WASM-safe write path — direct file I/O from WASM is not used)
- Reads `~/.hermes/context-snapshot.json` (with `FullHdAccess` permission) and
  renders a one-line status bar showing active universe, mode, and pending proposals

## IPC contract

```
plugin (WASM, wasm32-wasi)
  └─ run_command ["hnavig-zellij-ingest", "<json-line>"]
       │ (host process, login user, outside WASM sandbox)
       ▼
  scripts/hnavig-zellij-ingest
       │ appends one JSON line to
       ▼
  ~/.hermes/zellij-events.ndjson   (newline-delimited JSON)
       │ tailed by
       ▼
  hermes_navigator/zellij_bridge.py
       │ ZellijEventStream async generator
       ▼
  ContextEngine.ingest_external_match(source="zellij", ...)
```

The socket path `~/.hermes/zellij-events.sock` referenced in R11 v0.1 is
deferred to Phase 2. NDJSON file is the Phase 1 transport.

## Build instructions

```bash
# 1. Install the WASI target (one-time)
rustup target add wasm32-wasi

# 2. Build the plugin
cargo build --release --target wasm32-wasi

# 3. Install
mkdir -p ~/.config/zellij/plugins
cp target/wasm32-wasi/release/hermes_navigator_plugin.wasm \
   ~/.config/zellij/plugins/

# 4. Install the ingest script
mkdir -p ~/.local/bin
cp scripts/hnavig-zellij-ingest ~/.local/bin/
chmod +x ~/.local/bin/hnavig-zellij-ingest
# Ensure ~/.local/bin is on PATH

# 5. Launch Zellij with the hermes layout
zellij --layout layouts/hermes-status.kdl
```

## Live reload (no Zellij restart needed)

After rebuilding and copying the `.wasm`:

```
# In any Zellij pane — open command mode:
Ctrl-g
:reload-plugin hermes_navigator_plugin
```

## Permissions

The plugin requests two permissions on first load:

| Permission | Why |
|---|---|
| `RunCommands` | call `hnavig-zellij-ingest` to write events to ndjson |
| `FullHdAccess` | read `~/.hermes/context-snapshot.json` for status rendering |

Zellij will prompt the user on first run. Grant both for full functionality.
If `FullHdAccess` is denied the plugin degrades gracefully: `hermes: waiting for daemon`.

## Status bar output

```
◉ miadi  14 panes  observer  2 pending
```

- **◉** — universe dot (color matches Medicine Wheel direction)
- **miadi** — active universe name from daemon snapshot
- **14 panes** — pane count in active universe
- **observer** — current daemon mode (`observer` | `controller`)
- **2 pending** — approval queue depth

## File structure

```
runtime/hermes-navigator-plugin/
├── Cargo.toml              — crate manifest (cdylib, zellij-tile dep)
├── src/
│   ├── lib.rs              — ZellijPlugin impl (load/update/render)
│   └── events.rs           — HermesEvent enum (serialisable)
├── layouts/
│   └── hermes-status.kdl   — Zellij layout loading the plugin
├── scripts/
│   └── hnavig-zellij-ingest — shell script bridge (appends to ndjson)
└── README.md               — this file
```

## Related

- `rispecs/hermes-navigator/11-zellij-augmentation.spec.md` — full R11 RISE spec
- `runtime/hermes-navigator/hermes_navigator/zellij_bridge.py` — Python bridge
- `runtime/hermes-navigator/hermes_navigator/universe_detector.py` — detection engine
- Survey artefact `f44563e6-c4fd-49ab-a12f-2d72a5c9028c`
