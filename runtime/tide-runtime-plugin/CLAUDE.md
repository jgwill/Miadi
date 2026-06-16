# tide-runtime-plugin

Rust/WASM Zellij plugin — ambient sidecar that pushes real-time pane/tab/session events into the Hermes/tide context pipeline. Referenced in jgwill/Miadi#265 as R11.

## How to Work Here

You are inside a WASM sandbox. There is no direct file I/O available to WASM code. All writes go through `run_command` calling the `tide-zellij-ingest` host binary. This is the only safe write path — do not attempt direct file writes from `lib.rs`.

## IPC Contract

```
lib.rs (WASM)
  └─ run_command ["tide-zellij-ingest", "<json-line>"]
       │  (host process, outside sandbox)
       ▼
  scripts/tide-zellij-ingest
       └─ appends JSON line → ~/.hermes/zellij-events.ndjson
```

Status bar reads `~/.hermes/context-snapshot.json` via `FullHdAccess` permission.

## Patterns

- Subscribed events: `PaneUpdate`, `TabUpdate`, `SessionUpdate`
- Each event serialized to compact JSON, passed to `run_command`
- `events.rs` — event type definitions
- `lib.rs` — plugin entrypoint, event subscription, render loop
- Build: `cargo build --target wasm32-wasi` (Zellij WASM target)

## Key Decisions

- Uses `FullHdAccess` permission for reading the context snapshot (read-only) — write path goes through host binary only
- Status bar shows: active domain, mode, pending proposals count
- Legacy state path `~/.hermes/` used here — coordinate with tide-runtime migration when `~/.miadi/navigator` transition happens

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Direct file write from WASM | Use `run_command ["tide-zellij-ingest", ...]` |
| Blocking in render | Zellij render loop must be non-blocking |
| Targeting wrong WASM target | Must be `wasm32-wasi`, not `wasm32-unknown-unknown` |
