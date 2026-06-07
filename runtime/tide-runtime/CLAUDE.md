# tide-runtime (ironsilk)

Python package for domain/workspace context management. Published to PyPI as `ironsilk`. CLI entry point: `tide`. Import path: `tide_runtime` (migration debt — not yet changed).

## How to Work Here

Naming is in flux — use the table below as the source of truth. When you see `HNAVIG_HOME`, `HERMES_HOME`, or `hnavig` CLI references in code, they are migration debt to be cleaned up, not patterns to follow. `MIADI_HOME` and `~/.miadi/navigator` are the canonical targets.

## Naming Migration Debt Table

| Identifier | Status | Use instead |
|-----------|--------|-------------|
| `ironsilk` | Current PyPI name | (keep until renamed) |
| `tide` CLI | ✅ Current | canonical entry point |
| `hnavig` CLI | ❌ Delete/rename | `tide` |
| `tide_runtime` (import) | ⚠️ Debt | future: `ironsilk`/new name |
| `MIADI_HOME` | ✅ Current | preferred state-root env var |
| `HNAVIG_HOME` / `HERMES_HOME` | ❌ Debt | `MIADI_HOME` |
| `~/.miadi/navigator` | ✅ Current | default state root |
| `~/.hermes` | ❌ Debt | `~/.miadi/navigator` |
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
| Using `HNAVIG_HOME` in new code | Use `MIADI_HOME` |
| Creating new `hnavig` CLI alias | `tide` only |
| Hardcoding `~/.hermes` paths | Use `MIADI_HOME` or `~/.miadi/navigator` default |
