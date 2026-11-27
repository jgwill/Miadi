# @miadi/claude-platform-webhooks

The factory's door for the webhooks platform.claude.com sends about what the factory runs there: Managed Agents sessions, threads, outcomes, budgets, vaults, credentials, agents, deployments, deployment runs, environments and memory stores (jgwill/Miadi#1108).

Each delivery is verified, recorded in the factory event ledger as `anthropic.claude-platform.<data.type>`, and handed to the subscriptions that name that event. Nothing processes these events yet.

## What a delivery is

```json
{
  "type": "event",
  "id": "whe_…",
  "created_at": "2026-11-27T19:00:00Z",
  "data": { "type": "session.status_idled", "id": "session_…", "organization_id": "…", "workspace_id": "…" }
}
```

The payload holds the type and ids only. Fetch the resource by `data.id` for its state. Retries carry the same `id`, events arrive in any order, and an event dropped after three attempts is not replayed. Thread events carry the session in `data.id` and the thread in `data.session_thread_id`.

## Use

```ts
import { receiveClaudePlatformWebhook, sdkUnwrap, signingKey } from "@miadi/claude-platform-webhooks"

const answer = await receiveClaudePlatformWebhook(
  { rawBody, headers },                          // the raw body, never a re-serialized one
  { unwrap: sdkUnwrap(signingKey()!), eventsDir, subscriptions },
)
// answer.status: 200 recorded (state "accepted" | "duplicate") · 401 unverified · 400 not an event · 500 retry
```

- `sdkUnwrap(key)` verifies with the Anthropic SDK (`client.beta.webhooks.unwrap`): the `webhook-id`, `webhook-timestamp` and `webhook-signature` headers under the `whsec_` key, and no delivery older than five minutes. The client makes no API request.
- `toHookEnvelope(event)` builds the `@miadi/hooks-core` envelope: `canonical_event` `anthropic.claude-platform.<data.type>`, idempotency key from the event id, `trace_id` `anthropic.claude-platform:<resource>:<data.id>`, so every event about one session shares a trace.
- `CLAUDE_PLATFORM_EVENTS` is the Console's list of 38 types with the resource `data.id` names and whether the event is final (the resource is deleted, nothing to fetch). A type outside the list is still recorded, with `listed: false`.

## In the Miadi app

`app/api/webhooks/anthropic/claude-platform/route.ts` is the endpoint, `POST https://miadi.sanctuaireagentique.com/api/webhooks/anthropic/claude-platform`. The path follows the naming of every webhook door (`rispecs/webhook-endpoints`). It needs `ANTHROPIC_WEBHOOK_SIGNING_KEY` (the `whsec_` secret the Console shows once) in the service environment, and answers 503 without it. Events land in `MIADI_EVENTS_DIR/ledger/ledger.jsonl` (default `/srv/miadi/events`).

A reaction to an event is one line in `SUBSCRIPTIONS` of `lib/factory-events.ts`:

```ts
{ name: "session-ends", events: ["anthropic.claude-platform.session.status_terminated"] }
```

From then on `MIADI_EVENTS_DIR/inbox/session-ends/` receives one file per such event, and the subscriber moves what it took to `done/` or `rejected/`.

## Test

```sh
pnpm --filter @miadi/claude-platform-webhooks test
```

The tests sign deliveries the way the Console does and run them through the real SDK `unwrap`.
