# Miadi-Agent Contracts

This directory is the Mighty Eagle contract surface for Miadi-Agent phase 1.

The first three contracts were ported from IronSilk so Mighty Eagle can carry the same runtime boundary vocabulary locally. The fourth contract advances `jgwill/Miadi#299` by defining the ACP-backed editor session preset and metadata layer grounded in the existing Hermes VS Code reference. The fifth contract prepares Copilot payloads. The next contract should turn the `jgwill/Miadi#428` Gas Town / BridgeMind runtime crosswalk into a Miadi-owned WorkspaceCockpit composition surface rather than copying external vocabulary.

| Contract | Purpose |
|---|---|
| `01-launch-contract.spec.md` | File-based request/result envelope for launching `runtime/hermes-agent`. |
| `02-orchestration-contract.spec.md` | Provider-neutral supervision layer above one bounded runtime launch. |
| `03-responsibility-table.spec.md` | Ownership split across Miadi platform, adapter, runtime, provider shim, and orchestration kit. |
| `04-acp-session-preset-contract.spec.md` | Miadi-owned context, metadata, artifact routing, and policy above raw ACP editor sessions. |
| `05-copilot-payload-preparation-contract.spec.md` | Copilot delegation payload preparation and traceability boundary. |
| `06-workspace-cockpit-runtime-composition-contract.spec.md` | WorkspaceCockpit runtime composition: registry, sessions, layouts, focus, provider boundaries, and gates grounded by `rise-operating-surface/01-gastown-bridgemind-runtime-crosswalk-428.md`; v1 schema and fixture live under `schemas/` and `fixtures/`. |

## Tracking Anchors

- Primary ACP operator surface issue: `jgwill/Miadi#299`
- Runtime boundary: `jgwill/Miadi#250`
- Gas Town / BridgeMind runtime-crosswalk inspiration: `jgwill/Miadi#428`
- Supporting direction: `jgwill/Miadi#252`, `jgwill/Miadi#298`, `jgwill/Miadi#296`, `jgwill/Miadi#230`

## Next Smallest Action

Use `06-workspace-cockpit-runtime-composition-contract.spec.md` plus `schemas/workspace-cockpit.v1.schema.json` as the next implementation gate: validate one emitted cockpit payload before building a visual cockpit surface.
