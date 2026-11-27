# Webhook endpoints: where the factory receives what outside senders push

**Status:** PROPOSED. Only the Anthropic door (W1) follows it today.

**Version:** 0.1.0

**Written:** 2026-11-27 on hu, at Guillaume's request on jgwill/Miadi#1109: "propose a major naming … that respect some god damn conventions".

**Tracking:** jgwill/Miadi#1111. Reads: `01-reverse-engineer.md` (what exists), `02-intent.md` (desired outcome, tension, beloved qualities). Kin: `webhook-endpoints.kin.md`.

## Desired outcome

Every push the factory receives from an outside sender arrives at a door whose path names who signed it and which of their webhook surfaces sent it. The door records it in the factory event ledger under a name derived from that path, and every reaction subscribes to that name. `02-intent.md` lists the four observations that show the outcome exists.

## Current reality

Twelve doors from eight senders, in nine naming shapes (`01-reverse-engineer.md`, W1 to W12). One door, W1, follows this specification.

## The path

```
POST /api/webhooks/<provider>/<source>[/<scope>]
```

| Segment | Is | Rule | Examples |
|---|---|---|---|
| `webhooks` | the one root for every door | fixed, plural | |
| `<provider>` | the organization whose key signs the delivery, or whose servers send it | lowercase, digits and `-`. The name the provider uses for itself in its own domain, without its TLD. `miadi` for Miadi's own services that sign their deliveries | `anthropic`, `github`, `notion`, `elevenlabs`, `langfuse`, `voipms`, `miadi` |
| `<source>` | the provider's webhook surface where the URL is registered | lowercase kebab-case of the name the provider gives that surface in its settings or docs. Plural when the surface is a kind of thing the provider has many of | `claude-platform`, `repositories`, `organizations`, `integrations`, `web-callouts`, `sms` |
| `<scope>` | one tenant of the source, when each tenant has its own URL and secret | a dynamic segment, validated before the body is read | `organizations/[org]` |

- The path names the **sender**, never the consumer. `workflow`, `ceremony`, `factory`, `media-generation` and other Miadi domain names do not appear under `/api/webhooks`.
- The word `webhook` appears only as the root.
- A provider with one surface still has a `<source>` segment, so every door has the same depth and every ledger prefix has two parts.
- A door answers `POST`. It answers `GET` only where the provider delivers by `GET` (VoIP.ms URL callback) or sends a `GET` verification handshake, and its header comment says which.

## One door per source

A source reaches the factory at exactly one door. A second reaction to the same source is a subscription to the facts that door records (`SUBSCRIPTIONS` in `lib/factory-events.ts`), never a second registration at the provider and never a second route. Two delivery formats of one source (VoIP.ms by `POST` and by `GET`) are one door with two methods.

## What a door does

Every door keeps the beloved qualities of `02-intent.md`, in this order:

1. **Configured?** Without its secret, the door answers `503 { error: "not_configured" }` and reads nothing.
2. **Bounded?** It reads at most the size the provider's deliveries need, and answers `413` above it.
3. **Verified?** It verifies the raw body with the provider's own scheme, through the provider's SDK when it has one (`@anthropic-ai/sdk` `beta.webhooks.unwrap`), otherwise with the shared helper for that scheme. An unsigned, wrongly signed or stale delivery gets `401`.
4. **An event?** A verified body that is not an event of the source gets `400`.
5. **Recorded.** The event is appended to the factory event ledger (`MIADI_EVENTS_DIR`) as a `miadi.hooks.v1` envelope, before anything reacts. Its idempotency key comes from the provider's own event or delivery id, so a retry is recorded once.
6. **Handed on.** Each subscription naming the event's canonical name receives it in its inbox.
7. **Answered.** `200 { state: "accepted" | "duplicate", canonical_event, … }`. A failure to record or hand on is a `500`, so the provider retries and the retry finishes it.

The route's header comment lists the door's answers, with each status code.

## Ledger names

```
canonical_event = <provider>.<source>.<native event>
source          = { kind: "service", service: "<provider>.<source>" }
```

- `<native event>` is the provider's own event name, unchanged: Anthropic's `data.type` (`session.status_idled`), GitHub's `X-GitHub-Event` with its `action` (`pull_request.opened`), ElevenLabs' `type`.
- A tenant (`<scope>`) goes into the envelope's payload and trace, not into the canonical name, so one subscription line takes an event from every tenant.
- `trace_id` is `<provider>.<source>:<resource>:<id>` when the event names a resource, so every event about one resource reads as one trace.
- **Miadi's own services** name their facts in `@miadi/hooks-core` (`review.created`, `mail.received`). Their doors are under `/api/webhooks/miadi/<service>`, and their facts keep those names.

A subscription line reads:

```ts
{ name: "session-ends", events: ["anthropic.claude-platform.session.status_terminated"] }
```

## Secrets

- When the provider's SDK reads a secret from a named environment variable, the door uses that name (`ANTHROPIC_WEBHOOK_SIGNING_KEY`).
- Otherwise: `MIADI_WEBHOOK_<PROVIDER>_<SOURCE>_SECRET`, in upper case with `-` written `_`. A scoped door appends the scope: `MIADI_WEBHOOK_GITHUB_ORGANIZATIONS_SECRET_<ORG>`.
- A secret never travels in a URL that is logged. A provider that can only authenticate by a URL secret (VoIP.ms) keeps it in the query, and the door removes it before logging (`lib/sms-intake` `urlWithoutSecret`).

## The registry

`app/api/webhooks/README.md` has one row per door: provider, source, route file, where the URL is registered, secret variable, ledger prefix, package, issue. A door is added and its row written in the same commit.

## What is not a webhook

A call from Miadi's own agents or tools, authenticated by a Miadi token, is an API command. It lives in its domain as `/api/<domain>/<resource>` with a noun for the resource it creates (`/api/pde/decompositions`), and never under `/api/webhooks`. A Miadi service that signs its deliveries with its own secret, as the review service does, is a sender, and its door is under `/api/webhooks/miadi/<service>`.

## Moving a registered door

A door whose URL is already registered at a sender moves in three commits, in this order:

1. The new route holds the code. The old route becomes a one-line alias, `export { POST } from "@/app/api/webhooks/<provider>/<source>/route"` (and `GET` where it has one), so both paths answer the same way and record the same facts.
2. The URL is changed at the provider, by whoever holds its settings. The move waits until one delivery is recorded through the new path (the ledger line shows it).
3. The alias is removed.

A move that renames the ledger prefix (W6, `elevenlabs.*` to `elevenlabs.workspace.*`) changes the subscription lines in the same commit. Ledger lines already written keep their names, because the ledger is append-only, so a reader of the ledger accepts both names for that door.

## Creative advancement scenarios

**Creative Advancement Scenario**: An agent adds a provider

**User Intent**: The factory receives a new provider's events, so a later reaction can subscribe to them.
**Current Reality**: The provider's settings page offers a webhook URL and a signing secret.
**Natural Progression Steps**:
  1. The agent names the door from the provider's own words: `/api/webhooks/<provider>/<source>`.
  2. It writes the route in the shape of "What a door does", verifying through the provider's SDK when one exists.
  3. It adds the door's row to `app/api/webhooks/README.md` and opens nothing else.
**Achieved Outcome**: A test delivery from the provider is in the ledger as `<provider>.<source>.<type>`.
**Supporting Features**: `@miadi/hooks-gateway` (ledger, inboxes), `@miadi/hooks-core` (envelope), the registry.

**Creative Advancement Scenario**: A person wants the factory to react to a provider event

**User Intent**: Something happens when, for example, a Managed Agents session ends.
**Current Reality**: The door records `anthropic.claude-platform.session.status_terminated` and nobody takes it.
**Natural Progression Steps**:
  1. A line in `SUBSCRIPTIONS` names the event and the subscriber.
  2. The subscriber's inbox receives one file per such event from then on.
**Achieved Outcome**: The reaction runs and the door is unchanged.
**Supporting Features**: `inboxPublisher`, one door per source.

**Creative Advancement Scenario**: A registered door moves under the rule

**User Intent**: An old door (W2 to W12) follows the rule without losing a delivery.
**Current Reality**: Its URL is registered at the provider, and the provider retries a delivery at most a few times before dropping it.
**Natural Progression Steps**:
  1. The alias commit makes both paths answer and record the same way.
  2. The URL is changed at the provider, and one delivery arrives through the new path.
  3. The alias goes.
**Achieved Outcome**: The door's row in the registry names the new path, and no delivery was refused during the move.
**Supporting Features**: "Moving a registered door", the ledger line as proof.

## The doors under the rule

| # | Today | Under the rule | Ledger prefix | Note |
|---|---|---|---|---|
| W1 | `/api/webhooks/anthropic/claude-platform` | same | `anthropic.claude-platform` | follows the rule (jgwill/Miadi#1109) |
| W2 | `/api/workflow/webhook` | `/api/webhooks/github/repositories` | `github.repositories` | |
| W3 | `/api/workflow/webhook/org/[org]` | `/api/webhooks/github/organizations/[org]` | `github.organizations` | the org goes into the payload and trace (H5 for its secrets) |
| W4 | `/api/ceremony/webhook/github` | no door: a subscription to W2's facts | — | H3 |
| W5 | `/api/notion/webhook` | `/api/webhooks/notion/integrations` | `notion.integrations` | |
| W6 | `/api/media-generation/elevenlabs/webhook` | `/api/webhooks/elevenlabs/workspace` | `elevenlabs.workspace` | today `elevenlabs.*`. H2 for the source name |
| W7 | `/api/workflow/langfuse/webhook` | `/api/webhooks/langfuse/web-callouts` | `langfuse.web-callouts` | Langfuse's own term. Stays authenticated by the bearer the callout sends |
| W8, W9 | `/api/workflow/smswebhook`, `/api/workflow/smscallback` | `/api/webhooks/voipms/sms` (`POST` and `GET`) | `voipms.sms` | H2: confirm VoIP.ms sends both |
| W10 to W12 | `/api/factory/review-events`, `…/review-ready`, `…/review-workflow` (POST) | `/api/webhooks/miadi/review-service` | facts keep their `@miadi/hooks-core` names | H4. The catalog `GET /api/factory/review-workflow` stays where it is: it is an API the service reads |
| C1 | `/api/pde/webhook` | `/api/pde/decompositions` | — | not a webhook. Moves with its caller `mcp-miadi-code-pde` |
| C2, C3 | `/api/workflow/agent-notify`, `/api/workflow/notify` | unchanged | — | not webhooks. Their names are outside this spec |

## Held decisions

| # | Decision | Proposed | Alternatives | Keeper |
|---|---|---|---|---|
| H1 | The root and shape | `/api/webhooks/<provider>/<source>[/<scope>]` | `/api/inbound/<provider>/<source>` names the direction and covers callbacks that are not called webhooks. `/api/integrations/<provider>/webhooks/<source>` groups everything per provider (OAuth callbacks too), if providers will have more than webhooks here | Guillaume |
| H2 | Source names the code does not settle | `elevenlabs/workspace`, `voipms/sms` | the names ElevenLabs and VoIP.ms give the surfaces in their settings, read there | whoever holds those accounts |
| H3 | The GitHub ceremony door | it becomes a subscription to `github.repositories.*`, and its registration is removed | keep it as a second registration, outside the rule | Guillaume, with the ceremony's keepers (`@medicine-wheel/github-ceremony`) |
| H4 | The review service's door | one door `/api/webhooks/miadi/review-service`, the kind of each fact in its body | keep three doors under `/api/webhooks/miadi/review-service/<fact>` | Guillaume, through a v0 prompt (`packages/review-service/AGENTS.md`) |
| H5 | Renaming secrets on gaia | new names with each door's move | keep the current names, with each door's row naming its variable | Guillaume (gaia's service environment) |
