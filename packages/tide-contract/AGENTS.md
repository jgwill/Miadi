# package `@miadi/tide-contract`

Schema-first contract for the Tide operator cockpit boundary — the shared covenant between ironsilk tide runtime, `@miadi/tide` client, `/api/tide/*` routes, and the `/tide` cockpit UI.

## How to Work Here

The JSON Schema in `schema/tide-api.schema.json` is the intended source of truth. TypeScript types in `src/index.ts` are currently hand-written (migration debt — future goal: generate from schema). When updating types, update the JSON Schema first, then the TypeScript types. Never diverge the two.

Divergence is machine-checked: after any schema change run `npm run generate:reference`, then `npm test` — the drift gate (`test/drift-gate.test.ts`) fails on a stale reference file and on any public type that is no longer exactly assignable to its schema-derived reference. Known pre-existing divergences live in that file's waiver section; do not add new ones.

Runtime identity constants must stay aligned across schema metadata and TypeScript exports:
`tide`, `MIADI_HOME`, `~/.miadi/navigator`, and `miadi.tide.daemon.v2`.

## Consumers

| Consumer | Direction |
|----------|-----------|
| `@miadi/tide` (TypeScript client) | uses types for verb return shapes |
| `/api/tide/*` route handlers | uses types for request/response validation |
| `/tide` cockpit UI | uses types for component props |
| IronSilk tide runtime (`runtime/tide-runtime`, PyPI `ironsilk`) | is to validate its payloads against the JSON Schema with Python `jsonschema` (not yet, see Drift posture) |

## Key Decisions

- Schema-first: when runtime and types disagree, fix the code to match the schema
- Python validation against `schema/tide-api.schema.json` is the target CI drift check
- Types are in `dist/` after build — consumers import from `@miadi/tide-contract`, not `src/`

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Updating `src/index.ts` without touching `schema/` | Schema is the covenant — always update both |
| Adding types only in the TypeScript package | Unvalidated Python payloads will drift |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

### Version history (moved from the README)
- 0.2.0: the `multiplexer` discriminator (`"tmux" | "herdr"`, absent ⇒ `"tmux"`), pane targets
  in both formats, optional `pane_label`, the `TideSendKeysResult` union, optional
  `agent_status` on `EpisodeLane` / `TidePendingApproval`.
- 0.2.1: herdr pane ids corrected from the EP137 live smoke (herdr 0.7.4): `w1:p2`, legacy `1-2`,
  session-scoped and monotonic, `pane_not_found` on a stale id, `pane rename` sets `label`.
- 0.2.2: `TideHerdrPaneInfo`, `TideHerdrWaitOutputResult`, `TideHerdrAgentStatusEvent`
  (`wait agent-status` prints an EVENT envelope, not a result envelope).
- 0.2.3: `TideHerdrInventory` (+ workspace/tab info) behind `getHerdrInventory()`; pane-id
  patterns widened to alphanumeric (`w2:pE` observed 2026-07-18).
- 0.2.4: `TidePeekResult` became the tmux/herdr union from EP152 cockpit receipts (the earlier
  `pane?`/`lines?` fields were fiction), and the schema→TS drift gate landed.

### Drift posture (jgwill/Miadi#378)
Steps 1–2 of the intended CI shape are live in `npm test`:
1. `scripts/generate-schema-reference.mjs` emits reference types from the schema into
   `test/schema-reference.generated.ts` (committed; `npm run generate:reference`).
2. `test/drift-gate.test.ts` byte-checks the reference (`npm run drift:check`) and
   compile-asserts exact assignability between every public export and its reference type.
   Pre-existing divergences sit in waiver sections whose pins fail once reconciled. The
   byte-check is the schema-movement tripwire (constraint-only edits reach it through the
   emitted `SCHEMA_CONSTRAINTS` manifest; unknown schema constructs make generation throw); the
   type layer proves parity at assignability granularity only. A `.generated.ts` diff *is* the
   schema change: read it.
3. Not yet: validate runtime fixture JSON from IronSilk.
4. Not yet: fail when contract, client, routes and runtime drift.

### Development notes in this folder (not shipped)
- `BRANCH-C-HANDOFF.md`, `IMPLEMENTATION-SUMMARY.md`, `rispecs/`, `fixtures/`.
