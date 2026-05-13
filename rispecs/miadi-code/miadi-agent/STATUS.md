# Miadi-Agent Runtime STATUS

**Version**: 1.0  
**Status**: 📝 Specified

---

## Summary

Miadi-Agent is the forked Hermes-agent runtime boundary intended to live under the Miadi service ecosystem as `./runtime/hermes-agent`.

## What is defined

- Purpose: agentic runtime for the Miadi service boundary
- Baseline: capability parity with Miadi-Code
- Shape: thin adapter + replaceable runtime boundary
- Relationship: successor to the older “intelligent agent” idea
- A2A runtime interpretation: specified under `./a2a/` as historical/reference contract material pending runtime revalidation
- ACP-backed editor surface: proposed as the first operator-facing session seam for Mighty Eagle / IronSilk

## What is not yet built

- checkout / fork wiring
- service launcher
- real runtime launcher implementation through the accepted contract
- delegation orchestration
- ACP-backed Miadi operator extension/preset wiring
- parity validation against Miadi-Code

## What is now being specified for phase 1

- launch contract draft: `./contracts/01-launch-contract.spec.md`
- orchestration contract draft: `./contracts/02-orchestration-contract.spec.md`
- responsibility split draft: `./contracts/03-responsibility-table.spec.md`

## Next step

Accept ACP as the first editor-session seam, then define the Miadi-specific launch preset, workspace context injection, and artifact-routing contract around it.
