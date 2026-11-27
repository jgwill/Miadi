# Runtime Layer

Two distinct runtimes — different languages, different build toolchains, different deployment targets. Do not mix concerns between them.

## How to Work Here

The runtime boundary is deliberate and under active stabilization (see root `AGENTS.md`, issue jgwill/Miadi#250). Do not collapse runtime code into `app/` or `mcp_server/`. When working here, you're inside the service layer that Miadi orchestrates — not inside Miadi itself.

## Runtime Index

| Directory | Language | Package | Purpose |
|-----------|----------|---------|---------|
| `tide-runtime/` | Python | `ironsilk` (PyPI) | Domain/workspace context management — `tide` CLI |
| `tide-runtime-plugin/` | Rust (WASM) | Cargo crate | Zellij ambient sidecar plugin |
| `hermes-agent/` | Python | git submodule → upstream `NousResearch/hermes-agent` | Miadi-Agent runtime body, pinned per `hermes-agent.miadi-pin` |
| `hermes-plugins/miadi/` | Python | hermes plugin (symlink-deployed) | MightyEagle's Miadi bridge — 8 tools, two capability tiers |
| `plannotator-tui/` | Rust | git submodule → our fork `miadisabelle/mia-plannotator-tui` | Annotation engine behind `@miadi/tide`'s annotate surface and `tan`, pinned per `plannotator-tui.miadi-pin` |

## Key Decisions

- `tide-runtime/` and `tide-runtime-plugin/` communicate via IPC (`tide-zellij-ingest` CLI), not shared code
- `runtime/hermes-agent` is the Miadi-Agent runtime boundary — populated in ep141 (jgwill/Miadi#493) as a submodule (current pin in `runtime/hermes-agent.miadi-pin`, fork policy Adopted in `rispecs/hermes-agent-runtime/01-submodule-fork-policy.spec.md`)
- `runtime/plannotator-tui` points at our fork, not upstream: fixes are made there and offered upstream, and the fork converges back when upstream takes them. Built and installed by jgwill/gaia `11-plannotator-annotate.sh --system`, kept in step by `11-plannotator-fork-sync.sh` (jgwill/gaia#87)
- Before moving a submodule or syncing a fork, load `skills/miadi-submodules` (jgwill/Miadi#1107)
- Miadi-specific behavior lives in the adapter layer (`hermes-plugins/miadi/`, `.github-hooks/handlers/mightyeagle_dispatch.sh`), never as patches inside the submodule
- Do not rename or restructure runtime paths until launch contracts stabilize

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Mixing Python and Rust build steps | Each runtime has its own build — `Makefile`/`pyproject.toml` vs `Cargo.toml` |
| Adding Miadi app logic here | Runtime owns execution lifecycle; app owns orchestration entrypoints |
