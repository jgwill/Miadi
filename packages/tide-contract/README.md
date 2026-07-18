# @miadi/tide-contract

Schema-first contract for the Tide operator cockpit boundary.

This package is the shared covenant between:

- the IronSilk `tide` runtime,
- the `@miadi/tide` TypeScript client,
- the `/api/tide/*` Next.js routes,
- and the cockpit UI at `/tide`.

## Current shape

- `schema/tide-api.schema.json` is the planned source of truth.
- `src/index.ts` carries hand-written TypeScript types for this scaffold, edited in lockstep with the schema (guarded by `npm test`, `test/schema-patterns.test.ts`).
- 0.2.0 adds the `multiplexer` discriminator (`"tmux" | "herdr"`, absent ⇒ `"tmux"`), pane targets in both formats, optional `pane_label`, the `TideSendKeysResult` discriminated union, and optional `agent_status` on `EpisodeLane` / `TidePendingApproval`.
- 0.2.1 corrects the herdr pane-id story from the EP137 live smoke (herdr 0.7.4): real ids are `w1:p2` (legacy `1-2` still accepted), **session-scoped and monotonic** — they do not compact or get reused when panes close, a stale id fails loudly with `pane_not_found`, and `pane rename` sets the `label` field that label→id resolution matches at action time.
- 0.2.2 types the remaining live-verified herdr envelopes: `TideHerdrPaneInfo` (`pane list` rows), `TideHerdrWaitOutputResult` (`wait output` hit), and `TideHerdrAgentStatusEvent` (`wait agent-status` hits print an EVENT envelope, not a result envelope).
- 0.2.3 adds the one-call inventory snapshot `TideHerdrInventory` (+ `TideHerdrWorkspaceInfo`/`TideHerdrTabInfo`) behind `getHerdrInventory()`, and widens every pane-id pattern to ALPHANUMERIC segments — live herdr allocates pane suffixes past `p9` as letters (`w2:pE` observed 2026-07-18), which the digits-only patterns rejected.
- Runtime identity constants are exported from `src/index.ts` and mirrored in the schema `x-tide` metadata: `tide`, `MIADI_HOME`, `~/.miadi/navigator`, and `miadi.tide.daemon.v2`.
- Future work should generate the TypeScript types from the schema and validate IronSilk runtime payloads with Python `jsonschema`.

## Drift posture

The intended CI shape is:

1. Generate TypeScript types from `schema/tide-api.schema.json`.
2. Compare generated output against committed types.
3. Validate runtime fixture JSON from IronSilk.
4. Fail when the contract, client, routes, and runtime drift.

Ref: jgwill/Miadi#378
