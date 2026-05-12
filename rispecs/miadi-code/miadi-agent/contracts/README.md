# Miadi-Agent Contracts

This directory is the Mighty Eagle contract surface for Miadi-Agent phase 1.

The first three contracts were ported from IronSilk so Mighty Eagle can carry the same runtime boundary vocabulary locally. The fourth contract advances `jgwill/Miadi#299` by defining the ACP-backed editor session preset and metadata layer grounded in the existing Hermes VS Code reference.

| Contract | Purpose |
|---|---|
| `01-launch-contract.spec.md` | File-based request/result envelope for launching `runtime/hermes-agent`. |
| `02-orchestration-contract.spec.md` | Provider-neutral supervision layer above one bounded runtime launch. |
| `03-responsibility-table.spec.md` | Ownership split across Miadi platform, adapter, runtime, provider shim, and orchestration kit. |
| `04-acp-session-preset-contract.spec.md` | Miadi-owned context, metadata, artifact routing, and policy above raw ACP editor sessions. |

## Tracking Anchors

- Primary ACP operator surface issue: `jgwill/Miadi#299`
- Runtime boundary: `jgwill/Miadi#250`
- Supporting direction: `jgwill/Miadi#252`, `jgwill/Miadi#298`, `jgwill/Miadi#296`, `jgwill/Miadi#230`

## Next Smallest Action

Implement a dry-run Miadi ACP preset loader that writes `editor-session.json`, resolves the workspace root, and preserves the existing `hermes acp` JSON-RPC flow unchanged.
