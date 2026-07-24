# Foundation — Software Supply-Chain & Release Engineering

**Date:** 2026-07-24 · **Method:** `deep-research-foundations` · **Verification:** mixed

Grounds the session that resolved pnpm's supply-chain cooldown vs. daily first-party
delivery (jgwill/Miadi#521), the guarded prod switch, and the migration of the ops layer
into the repo. Distils **two transferable contributions**:

1. **Trust-boundary-aware provenance-policy scoping** — a quarantine/provenance policy
   should key on the trust boundary it defends, not apply uniformly.
2. **Fail-safe deployment state ordering** — never mutate serving state ahead of a verified
   artifact.

## Packet contents

| File | Layer |
|---|---|
| `context-layer.md` | shared language, MECE fields, provenance rules, placement, crosswalk |
| `intent-understanding.md` | why now, audience, desired outcome, structural tension |
| `synthesis.md` | the two contributions, tension resolved, engineering implications |
| `software-supply-chain-security.md` | field: the cooldown, provenance, scope-glob decision |
| `release-engineering-and-continuous-delivery.md` | field: the guarded prod switch |
| `configuration-management.md` | field: versioned ops, `/etc/miadi`, lockfile integrity |
| `source-ledger.yaml` | sources with URLs/DOIs and verification status |

## Fields

Software Supply-Chain Security · Release Engineering & Continuous Delivery · Configuration
Management — cross-cut by **fail-safe defaults & least privilege** (Saltzer & Schroeder, 1975).

## Consumed by

- Engineers touching `pnpm-workspace.yaml` dependency policy or `scripts/ops/` deploy paths.
- `@miadi/foundations` (bundles this packet for external audiences).
- The proposed `inquiry-weave` foundation relation (a weavable grounding identity).

🌸: The fix now stands on named ground — three fields and one 1975 principle holding up two
small truths about trust and about the order in which we dare to change a running thing.
