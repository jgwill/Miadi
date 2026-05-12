# Inventory — issue #314 narrative clustering

Status: scaffold for cloud-agent completion.

## Runtime/API surfaces

Python narrative routes are parity surfaces for what the TypeScript app does or did. Upgrading Python parity is acceptable, but every Python-side recommendation must also say whether TypeScript needs reverse parity, shared contract extraction, or intentional retirement of the duplicated surface.

| Path | Role | Notes |
|---|---|---|
| `miadi_py/routes/github_narrative_integration.py` | Python parity / narrative integration surface | Check TypeScript equivalent and reverse-parity needs. |
| `miadi_py/routes/narrative_bridge.py` | Python parity / bridge surface | Check TypeScript equivalent and reverse-parity needs. |
| `miadi_py/routes/narrative_bridge_beats.py` | Python parity / beat read surface | Connect to Story Beat model; check TypeScript equivalent. |
| `miadi_py/routes/narrative_bridge_create_beat.py` | Python parity / beat write surface | Connect to Story Beat creation; check TypeScript equivalent. |
| `miadi_py/routes/narrative_performance.py` | Python parity / performance surface | Check TypeScript equivalent and reverse-parity needs. |

## MCP/tool surfaces

| Path | Role | Notes |
|---|---|---|
| `mcp_server/src/tools/narrative-bridge-tools.ts` |  |  |
| `mcp_server/src/tools/narrative-performance-tools.ts` |  |  |

## Specs/docs

| Path | Role | Notes |
|---|---|---|
| `narrative-map.md` |  |  |
| `rispecs/coaia-narrative-integration.spec.md` |  |  |
| `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md` |  |  |
| `rispecs/skills/mcp/03-narrative-creation.spec.md` |  |  |
| `rispecs/skills/mcp/05-github-narrative-bridge.spec.md` |  |  |

## Samples/webhooks

| Path | Role | Notes |
|---|---|---|
| `samples/issues/` |  |  |
| `samples/push/` |  |  |

## Submodules/upstream references

| Path | Upstream | Role | Notes |
|---|---|---|---|
| `lib/ncp` | `avadisabelle/holisticagnostic-narrative-context-protocol` | Narrative Context Protocol authority |  |
| `lib/coaia-narrative` | `avadisabelle/coaia-narrative` | COAIA narrative reference |  |
