# Deep-Dive Review

> **2026-05-30 refresh.** The Tide stack now exists in code (the `@miadi/tide` package, the daemon
> Unix-socket transport, and the `/api/tide/*` routes, all landed 2026‑05‑29). For *what we have today*,
> read **[`07-tide-stack-inventory.md`](./07-tide-stack-inventory.md)** — the authoritative, end-to-end
> Tide inventory. The `01`–`06` files below are the **2026-04-29 spec-recommendation set** for
> `.mia/multiverse-context-spec.md`; keep them as proposals, but they predate the runtime/package work.

## Current

| File | Purpose |
| --- | --- |
| `07-tide-stack-inventory.md` | **What we have, end to end** — runtime (`ironsilk`/`tide`), `@miadi/tide`, `/api/tide/*`, UI, foundations, issues, and what's next. |

## Historical — Multiverse Context Spec Recommendations (2026-04-29)

Recommendation artifacts for evolving `.mia/multiverse-context-spec.md` without directly mutating the draft.

| File | Purpose |
| --- | --- |
| `01-deep-dive-review.md` | Main review: inconsistencies, grounding notes, hallucination risks, and priority recommendations. |
| `02-proposed-multiverse-context-spec-additions.md` | Patch-ready sections for `.mia/multiverse-context-spec.md`, including Creative Advancement Scenarios and the R1+R4 first proof slice. |
| `03-a2a-runtime-contract-recommendations.md` | Contract recommendations for A2A/IA2A task envelopes, request/result schemas, startup handshake, ack/retry, and long polling. |
| `04-miadi-code-parity-matrix.md` | Parity matrix mapping Miadi-Code capabilities to runtime APIs, commands, logs, and ownership boundaries. |
| `05-miadi-wiki-upgrade-proposal.md` | Suggested `/workspace/wikis/Miadi` page additions and edits, following the wiki promotion lifecycle. |
| `06-application-checklist.md` | Ordered checklist for applying the recommendations across the target specs. |
| `schemas/*.schema.json` | Draft JSON schemas for the proposed state, envelope, task, result, continuity, and approval contracts. |

## Evidence Snapshot

The review used these local sources:

- `.mia/multiverse-context-spec.md`
- `rispecs/context-layer.spec.md`
- `rispecs/miadi-code/SPEC.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md`
- `rispecs/a2a/*.spec.md`
- `rispecs/miadi-code/stc/SPEC.md`
- `lib/a2a-message-broker.ts`
- `app/api/a2a/*`
- `app/api/a2a-test/route.ts`
- `miadi_py/ia2a.py`
- `miadi_py/routes/ia2a.py`
- `miadi_py/hermes_ia2a_adapter/*`
- `tests/test_ia2a_receiver.py`
- `tests/test_hermes_ia2a_adapter.py`
- `/workspace/wikis/Miadi/*.md`

QMD was queried through `scripts/qmd_remote.sh`. It found indexed A2A/session-inheritance and Miadi wiki layer material, but did not find established `UniverseContextState`, Telegram walking-resume, or IA2A wiki pages. Those should be treated as proposed upgrades, not existing canon.

## Recommended Promotion Order

1. Add terminology and Creative Advancement Scenarios to `.mia/multiverse-context-spec.md`.
2. Promote `UniverseContextState` into `rispecs/context-layer.spec.md` as a Miadi-specific operational extension.
3. Update A2A specs to acknowledge both the TypeScript A2A foundation and the Python IA2A alpha adapter proof.
4. Add the Miadi-Code parity matrix to `rispecs/miadi-code/miadi-agent/SPEC.md`.
5. Extend STC spec from chart hierarchy to multi-universe tension maps.
6. Add concise wiki pages after the spec language stabilizes.
