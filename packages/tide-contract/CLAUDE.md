# @miadi/tide-contract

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
| IronSilk tide runtime (Python) | validated against JSON Schema via `jsonschema` |

## Key Decisions

- Schema-first: when runtime and types disagree, fix the code to match the schema
- Python validation against `schema/tide-api.schema.json` is the target CI drift check
- Types are in `dist/` after build — consumers import from `@miadi/tide-contract`, not `src/`

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Updating `src/index.ts` without touching `schema/` | Schema is the covenant — always update both |
| Adding types only in the TypeScript package | Unvalidated Python payloads will drift |
