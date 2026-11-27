# Webhook endpoints — kin

> Speaks for `webhook-endpoints.spec.md`, `01-reverse-engineer.md` and `02-intent.md`.

## Who I am, where I come from

This folder holds where the factory receives what outside senders push, and what those deliveries are called once recorded. It came from one request on jgwill/Miadi#1109, after a first door for platform.claude.com had been placed twice:

> please check what we currently have for many providers/type of webhook we receive to propose a major naming not just for the work you are preparing that we could store as RISE fromework specs about the whole webhooks nedpoints API naming to have somethging that respect some god damn convertions or something....

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's request on jgwill/Miadi#1109, 2026-11-27 | came from | above | One naming for every door, written as RISE specs, in an issue of its own (jgwill/Miadi#1111) |
| The platform.claude.com door | came from, relies on us | `app/api/webhooks/anthropic/claude-platform`, `packages/claude-platform-webhooks`, jgwill/Miadi#1108 | The first door under the rule. A change to the rule changes it first |
| `rispecs/events/` (event spine, factory fact subscriptions) | walks beside | `rispecs/events/`, `events.kin.md` | A door records facts in the one ledger that spec describes. A door never becomes a second ledger or a delivery service |
| `@miadi/hooks-core` | we rely on | `packages/hooks-core` | The envelope `miadi.hooks.v1`, `deriveServiceIdempotencyKey`. Miadi's own facts get their names there |
| `@miadi/hooks-gateway` | we rely on | `packages/hooks-gateway` | Record before dispatch, one inbox per subscriber |
| `lib/factory-events.ts` | we rely on | jgwill/Miadi | `MIADI_EVENTS_DIR` and `SUBSCRIPTIONS`, where a reaction is one line |
| The doors W2 to W12 | relies on us | `01-reverse-engineer.md` | Each moves by "Moving a registered door", one at a time, with its URL changed at the provider |
| GitHub, Notion, ElevenLabs, Langfuse, VoIP.ms settings | holds a decision | the providers' dashboards | A door's URL changes there. Its old path stays an alias until a delivery arrives at the new one |
| The review service | holds a decision | a v0 project outside this repository (`packages/review-service/AGENTS.md`) | Its door moves only through a v0 prompt (H4) |
| `@medicine-wheel/github-ceremony` | walks beside | jgwill/medicine-wheel | The ceremony door (W4) folds into a subscription only with its keepers (H3) |
| Guillaume | holds a decision | — | H1 to H5 |
