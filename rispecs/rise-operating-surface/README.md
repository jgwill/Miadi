# RISE Operating Surface

This family is a repo-local operating surface for RISE specs. It is not a second copy of the RISE framework; the framework source remains the external `llms-rise-framework.txt` file named below.

RISE still means **Reverse-engineer → Intent-extract → Specify → Export**, but in this repo it must produce reviewable runtime contracts, not only poetic intent. Use this folder when a feature crosses package, runtime, adapter, or human/operator boundaries.

## Files

| File | Purpose |
| --- | --- |
| `00-rise-framework-operating-contract.spec.md` | Canonical local usage contract for applying RISE in Miadi runtime/package work. |
| `01-gastown-bridgemind-runtime-crosswalk-428.md` | Issue `jgwill/Miadi#428` crosswalk: what Gas Town / BridgeMind inspire, and what Miadi must not copy. |
| `04-rise-operating-surface-cockpit-plan-428.md` | Export plan for a minimal runnable RISE Operating Surface Cockpit: intent decomposition, placement options, smallest runnable path, validation commands, and lane handoffs grounded by the `06-` cockpit contract and the existing `cockpit-prototype/`. |

> Sibling parallel-lane artifacts also live in this folder and are being numbered by their own lanes: a **Gas Town adaptation playbook** (`*-gastown-adaptation-playbook-428.md`) and a runnable **`cockpit-prototype/`** (`render.mjs` + `index.html`). Consolidate the numeric sequence once the lanes converge.

## Fast path for agents

1. Read the canonical framework source: `/workspace/repos/jgwill/llms-txt/llms-rise-framework.txt`.
2. Decide the RISE mode: archaeology, boundary, parity, runtime, or export.
3. Write the desired outcome in one sentence before listing implementation details.
4. Name current reality from repo evidence and issue anchors.
5. Record structural tension as a decision pressure, not as vague inspiration.
6. Export the result into the closest owning spec family and update an index.
7. Verify by naming affected packages, routes, schemas, or contracts plus the cheapest command that checks the artifact.

## Vocabulary guardrails

- Prefer **Desired Outcome** for the result being created.
- Use **Desired State** only when discussing a static state comparison.
- A RISE spec is not done until it has acceptance criteria and a verification path.
- Runtime inspiration is evidence; runtime ownership is a contract.
