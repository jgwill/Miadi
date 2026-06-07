# Runtime Layer

Two distinct runtimes — different languages, different build toolchains, different deployment targets. Do not mix concerns between them.

## How to Work Here

The runtime boundary is deliberate and under active stabilization (see root `CLAUDE.md`, issue jgwill/Miadi#250). Do not collapse runtime code into `app/` or `mcp_server/`. When working here, you're inside the service layer that Miadi orchestrates — not inside Miadi itself.

## Runtime Index

| Directory | Language | Package | Purpose |
|-----------|----------|---------|---------|
| `tide-runtime/` | Python | `ironsilk` (PyPI) | Domain/workspace context management — `tide` CLI |
| `tide-runtime-plugin/` | Rust (WASM) | Cargo crate | Zellij ambient sidecar plugin |

## Key Decisions

- `tide-runtime/` and `tide-runtime-plugin/` communicate via IPC (`tide-zellij-ingest` CLI), not shared code
- `runtime/hermes-agent` is the **target** runtime boundary for Miadi-Agent — it is not yet populated (see jgwill/Miadi#250)
- Do not rename or restructure runtime paths until launch contracts stabilize

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Mixing Python and Rust build steps | Each runtime has its own build — `Makefile`/`pyproject.toml` vs `Cargo.toml` |
| Adding Miadi app logic here | Runtime owns execution lifecycle; app owns orchestration entrypoints |
