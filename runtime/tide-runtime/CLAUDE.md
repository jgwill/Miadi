# tide-runtime (ironsilk)

Python package for domain/workspace context management. Published to PyPI as `ironsilk`. CLI entry point: `tide`. Import path: `tide_runtime` (migration debt — not yet changed).

## How to Work Here

Naming is in flux — use the table below as the source of truth. `tide` is the only console entry point in this package. `MIADI_HOME` and `~/.miadi/navigator` are the canonical state-root targets.

## Naming Migration Debt Table

| Identifier | Status | Use instead |
|-----------|--------|-------------|
| `ironsilk` | Current PyPI name | (keep until renamed) |
| `tide` CLI | ✅ Current | canonical entry point |
| `tide_runtime` (import) | ⚠️ Debt | future: `ironsilk`/new name |
| `MIADI_HOME` | ✅ Current | preferred state-root env var |
| `~/.miadi/navigator` | ✅ Current | default state root |
| `.miadi/tide.yaml` | ✅ Current | workspace config filename |

## Key Modules

- `cli.py` — `tide` CLI entrypoint
- `daemon.py` — Background context collector service
- `context_engine.py` — Terminal activity snapshot builder
- `terminal_registry.py` — tmux pane → domain mapping
- `session_store.py` — Named persistent session resumption
- `approval_queue.py` — Proposed terminal actions gating
- `zellij_bridge.py` — Zellij event ingestion bridge

## Build & Install

```bash
cd runtime/tide-runtime
pip install -e .          # Dev install
make test                 # Run tests
python bump.py            # Version bump
```

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Creating a second CLI alias | `tide` only |
| Hardcoding alternate state roots | Use `MIADI_HOME` or `~/.miadi/navigator` default |
