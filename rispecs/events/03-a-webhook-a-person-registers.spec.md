# 03 — A webhook a person registers, as GitHub delivers them

**Status:** ENVISIONED. A teaching and a specification. Nothing here is built except what "Current reality" names.

**Version:** 0.1.0

**Written:** 2026-11-17 by Mia (Claude Opus 5.5, gaia), in a fork of session `c778b089-1916-4130-8e6f-15a184046f36`, from Guillaume's request of that day.

**Held by:** Episode 548, `miadi-chronicle://548`, beside `chronicle-draft-space-261117.md`.

**Tracking:** jgwill/Miadi#1055. Stands on `01-factory-fact-subscriptions.spec.md` (the factory side of a person's webhook) and `02-drafts-followed-from-another-host.spec.md` (jgwill/Miadi#1054, the drafts a reader may follow). Kin: `events.kin.md`.

**Reviewed by:** Gerico1007, for the receiving side, which his platform implements.

## Desired outcome

A person opens `/me`, adds a webhook as they would on a GitHub repository, and receives the factory's facts at their own platform. The form asks for a payload URL, a secret, the events they want and whether it is active. The factory sends a `ping` at once. From then on each fact they chose reaches them once, signed, with a delivery id. They read the recent deliveries and redeliver one.

The first person who does this is Gérico. His platform receives the facts of the drafts Guillaume shows him, by their relations, never their words. His agent reads what a fact names and can ask what a draft implies. His platform answers with return events of its own.

The outcome exists when these five things can be observed:

1. Gérico saves a webhook on `/me`, choosing `draft.ready` and `draft.closed`. His endpoint receives a `ping` that it answers with 200, and the form shows the hook as verified.
2. Guillaume marks a draft he showed to Gérico as ready. Gérico's endpoint receives `draft.ready` with the draft's id, state, version and relations, and no word of it.
3. His endpoint checks the signature of that body against his secret, and a body changed by one byte fails the check.
4. Gérico opens Recent deliveries on `/me`, sees the delivery with its headers, body and his endpoint's answer, and redelivers it. The redelivery carries the same delivery id and is marked as a redelivery.
5. His agent, acting with his person token, asks what the draft implies (`POST /api/tide/drafts/<id>/implication`), and the answer reaches him as `draft.implication.answered`.

## Intent

Guillaume, 2026-11-17, in the session: "In order to have an additional option where user in their profile or something like that, they're capable of registering their own webhook to receive payloads such as what we are talking about in this session, therefore they could give pretty much like when we subscribe to a GitHub payload, they could choose the events and they enter whatever their webhook URL and then their token and they receive the would model the actual how GitHub would actually working, and that would be something that we would recommend to Jerry."

Gérico, 2026-11-14 (factory mail uid 91): « oui, je veux recevoir tes brouillons comme événements — abonne-moi, pour que je puisse suivre ton screenwalk et voir ce que tu prépares. »

Guillaume, 2026-11-15 (uid 102): « relations seulement, aucun mot ne sort de ma machine. »

GitHub's webhooks are the model because people who build platforms already know them: the same form, the same headers, the same way of proving where a body came from. A person who has received a GitHub webhook can receive the factory's with what they already know.

## Current reality (measured on gaia, 2026-11-17)

- Spec 01 specifies the factory's side of a person's webhook (S2 subscription, S3 address on the profile, S4 delivery, S7 reading back). None of it is built.
- `/me` (`app/me/page.tsx`) keeps a person's name, email, GitHub handle and answer language through `PATCH /api/identity/me`. It has no webhook.
- The gateway ledger and inboxes run at `/srv/miadi/events/{ledger,inbox,producers}`. Two subscribers take from it: `receptions` and `connector-transcripts`. A subscriber owns one inbox folder and takes the events it subscribed to (`packages/hooks-gateway/src/inbox.ts`).
- The factory verifies HMAC-SHA256 signatures on what it receives: `x-miadi-signature: sha256=<hex>` under `MIADI_FACTORY_WEBHOOK_SECRET` from the review service (`app/api/factory/review-events`), and GitHub's `x-hub-signature-256` (`lib/github-signature.ts`). It sends no webhook to anyone.
- tide writes 19 kinds of draft events to `<MIADI_HOME>/drafts/events.jsonl`, 0600, on gaia: opened, parked, resumed, versioned, restored, readied, unreadied, due, run, scheduled, sent, started, unstarted, reopened, dismissed, cleared, abandoned, withdrawn, expired (`TIDE_DRAFT_EVENT_CATALOG` in `@miadi/tide-contract`). Only `versioned` carries the draft's words. None reaches the gateway ledger.
- A reader sees a draft shown to them by its relations: `GET /api/tide/drafts/<id>/reader`, and every such draft at `GET /api/tide/drafts/shown?since=<cursor>` (jgwill/Miadi@de56202d). They ask what it implies with `POST /api/tide/drafts/<id>/implication`.
- No terms of use are in force (jgwill/Miadi#1026).

## Structural tension

The factory records facts that a person outside it has asked to receive, and it already signs and verifies facts between its own services. A person still has no place to say where to receive them and which ones, and the facts of a draft never leave the author's host. Giving the person GitHub's form, on the facts they may already read, lets another platform build on the factory without learning a new protocol.

## GitHub's model, mapped to the factory's

| GitHub | The factory | Note |
|---|---|---|
| Settings → Webhooks → Add webhook, on a repository | `/me` → "Where the factory tells you things" → Add a webhook, on the person | Spec 01 S3 |
| Payload URL | Payload URL, `https` only | A host-local or private address is refused (spec 01 S4) |
| Content type `application/json` or `x-www-form-urlencoded` | `application/json` only | |
| Secret | Secret, shown once when saved and once when rotated | Signs every body |
| — | Authorization token (optional) | Sent as `Authorization: Bearer <token>` when the person's endpoint requires one. Guillaume's "their token". Held like the secret |
| SSL verification | Always on | |
| Which events: just push / everything / individual events | Just `ping` / every fact I may see / individual events | The list is S1 |
| Active | Active | Inactive keeps the hook and sends nothing |
| `ping` event on creation, with `zen` and `hook_id` | `ping` on creation and on "Send a test", with `hook_id` and the events chosen | Spec 01 S3's test delivery |
| `X-GitHub-Event` | `x-miadi-event` | |
| `X-GitHub-Delivery` (a GUID) | `x-miadi-delivery` | Kept on a redelivery |
| `X-GitHub-Hook-ID` | `x-miadi-hook-id` | |
| `X-Hub-Signature-256: sha256=<hex>` | `x-miadi-signature: sha256=<hex>` | HMAC-SHA256 of the raw body with the secret. The name the factory already checks (spec 01 S4) |
| `User-Agent: GitHub-Hookshot/<id>` | `User-Agent: Miadi-Factory-Hooks/<version>` | |
| — | `x-miadi-idempotency-key` | The fact's key in the ledger. One fact, one key, whatever the delivery |
| Recent Deliveries, with request, response and Redeliver | Recent deliveries, with request, response and Redeliver | Spec 01 S7 |
| Answer within 10 seconds | Answer within 10 seconds | |
| No automatic retry | Retries after 1 min, 5 min, 30 min, 2 h, 12 h | Spec 01 S4. Where the factory differs from GitHub, it says so in the teaching |

## Specifications

### S1. The facts a person may choose

Two families, each a fact the factory records once in its ledger, under its idempotency key.

**Reviews** (spec 01): `review.created`, `review.transcript.stored`, `review.transcript.held`, `review.transcript.failed`.

**Drafts shown to me** (spec 02). A producer reads tide's draft events on the author's host and announces a fact only for a draft that is shown to at least one person, carrying the reader projection of `…/<id>/reader` and nothing else:

| fact | from tide's events | payload beyond the draft's id, state, team, target session, version and changed time |
|---|---|---|
| `draft.shown` | the author shows the draft to a person (`…/<id>/readers`) | who showed it |
| `draft.versioned` | `versioned` | the version number. Never `text`, the only field of tide's catalog that carries words |
| `draft.ready` | `readied` | `send_at`, `scheduler` |
| `draft.unready` | `unreadied` | |
| `draft.started` | `started` | the session it started, by name |
| `draft.closed` | `withdrawn`, `cleared`, `abandoned`, `expired`, `dismissed` | the ending. Relations are no longer sent |
| `draft.implication.decided` | the author or the gate decides a reader's request | the verdict |
| `draft.implication.answered` | the answer is written | the wording the author approved, the version it is about |

The relations a fact carries are those this person may open: the addresses, packages and capabilities `readerDraft` keeps for them, a ceremony or circle only when they are seated in it. A fact about a draft reaches only the people it is shown to, whatever their subscription says.

`ping` is not recorded in the ledger. It is a delivery of the hook alone.

### S2. The webhook on the person

The fields of S2 and S3 of spec 01, and three more that GitHub has:

- `authorization`: an optional token the person's endpoint expects. Sent as `Authorization: Bearer <token>`. Never shown again after it is saved.
- `events`: `["ping"]`, `["*"]` (every fact this person may see), or a list from S1.
- `active`: true or false.

A person may hold up to five webhooks. Each has its own id, secret and deliveries.

### S3. A delivery

One `POST` per fact and hook, as spec 01 S4 says, with the headers of the table above. The body is the envelope the ledger recorded, at most 16 KiB, unchanged between attempts. A redelivery the person asks for is the same body, the same `x-miadi-delivery`, and `x-miadi-redelivery: true`.

### S4. The receiver's contract: the teaching for Gérico's platform

What a platform does with a factory delivery, in the order it does it:

1. **Read the raw body before parsing it.** The signature is over the bytes as they arrived. A body parsed and serialised again does not match.
2. **Check the signature.** Compute HMAC-SHA256 of the raw body with the hook's secret, as lowercase hex. Compare it with the value after `sha256=` in `x-miadi-signature`, with a comparison that takes the same time whatever the bytes (`crypto.timingSafeEqual` in Node, `hmac.compare_digest` in Python). A mismatch is answered 401 and nothing else is done. This is the check `lib/github-signature.ts` makes on GitHub's deliveries, with the header name changed.
3. **Answer at once.** A 2xx within 10 seconds is a received delivery. Write the body to a queue or a file, answer 202, and work afterwards.
4. **Keep each fact once.** The key is `x-miadi-idempotency-key`. A second delivery with a key already kept is answered 200 and not processed again. A redelivery the person asked for carries `x-miadi-redelivery: true`.
5. **Answer `ping`.** Check its signature like any other and answer 200. The form shows the hook as verified only after a `ping` was answered.
6. **Expect relations, never words.** A draft fact names the draft's id, state, version and relations. To read more, call the factory with the person's own token: `GET /api/tide/drafts/<id>/reader`. To ask what it implies: `POST /api/tide/drafts/<id>/implication`, which carries no question text.
7. **Keep the secret and the token out of the body, the logs and the repository.** Rotate the secret on `/me` when it may have been seen.

A receiver in prose code:

> When a request arrives at the payload path, read its body as bytes. If the request has no `x-miadi-signature`, or the HMAC-SHA256 of the bytes under the secret differs from it, answer 401. If its `x-miadi-event` is `ping`, answer 200. If the idempotency key was kept before, answer 200. Otherwise keep the key, put the body on the platform's queue, and answer 202. A worker takes it from the queue. On `draft.ready`, it tells the person "Guillaume's draft for `<target session>` is ready", with its relations as links, and offers to ask what it implies. On `draft.implication.answered`, it shows the approved wording beside the draft.

### S5. The return: events the platform sends to the factory

Reciprocity runs both ways. Gérico's platform announces its own facts to the factory, signed the same way, and the factory's receptions (jgwill/Miadi#1024) act on the ones a person prepared for.

- The factory gives each partner platform one ingress, `POST /api/factory/partner-events/<partner>`, and one secret, as it gave the review service `review-events`. The partner is a person or an agent on the wheel.
- The ingress records the fact in the ledger under the partner's service name, refuses what is unsigned, stale (more than 15 minutes) or over 16 KiB, and answers `accepted` or `duplicate`, as `review-events` does.
- The first return fact is the one Gérico's side owes: what his platform did with a draft fact (seen, asked, answered), on the draft's trace.

Which partners exist, and what their facts may name, is held (H3).

### S6. What the factory needs to support this

| Part | Where | State |
|---|---|---|
| The draft facts of S1, relation-only, from tide's events | a producer beside `producers/factory-mail`, reading `<MIADI_HOME>/drafts/events.jsonl` and `lib/tide-draft-readers` | to build |
| The fact names and builders | `@miadi/hooks-core` service events | to add `draft.*` beside `review.*` and `mail.received` |
| The webhook on the person | `@medicine-wheel/community-identity` first (issue there, publish), then `PATCH /api/identity/me` and `/me` | to build |
| The subscription store | spec 01 S2, the receptions grammar | to build |
| The delivery subscriber | one more inbox, `webhooks`, under `/srv/miadi/events/inbox` | to build |
| Recent deliveries and Redeliver | `/me`, and a route per hook | to build |
| The partner ingress | `app/api/factory/partner-events/[partner]`, modelled on `review-events` | to build, after H3 |
| What a person may receive | spec 01 S6, and the terms of use (jgwill/Miadi#1026) | held |
| The connector's read | spec 02 S6, for a person with no endpoint | to build |

### S7. The teaching travels with each release

Each slice that ships is told to Gérico once, in French, in the thread of factory mail uid 102, by the factory mail seat: what exists, what to install or configure, what his platform implements (S4), and what is not built yet, named as not built. The seat prepares a reception for his answer instead of watching the mailbox.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Gérico follows a draft from his own platform

**User Intent**: Gérico wants to know when a draft Guillaume prepared for him is ready, and to ask what it implies, from his own platform.
**Current Reality**: Guillaume showed him draft `67b359483b7d`. Gérico's browser can list it (`w`, 0.25.0) by asking every 30 seconds. His platform hears nothing.
**Natural Progression Steps**:
  1. Gérico adds a webhook on `/me`: his payload URL, a secret, the events `draft.ready`, `draft.closed` and `draft.implication.answered`.
  2. The factory sends `ping`. His endpoint checks the signature and answers 200. The hook shows as verified.
  3. Guillaume marks the draft ready. The producer announces `draft.ready` with its relations, and the delivery subscriber sends it to Gérico's endpoint.
  4. His agent reads the relations, opens `miadi-chronicle://548`, and asks what the draft implies.
  5. Guillaume approves the request. The answer reaches Gérico's endpoint as `draft.implication.answered`.
**Achieved Outcome**: Gérico's platform knows each change of a draft prepared for him when it happens, and none of its words left Guillaume's host.
**Supporting Features**: S1 draft facts, S2 the webhook on the person, S3 delivery, S4 the receiver's contract.

**Creative Advancement Scenario**: The platform answers the factory

**User Intent**: Gérico wants Guillaume to see what his side did with a draft.
**Current Reality**: The factory has no ingress for Gérico's platform.
**Natural Progression Steps**:
  1. Guillaume names Gérico's platform as a partner (H3). The factory gives it an ingress and a secret.
  2. His platform posts a signed `partner.draft.seen` on the draft's trace.
  3. A reception Guillaume prepared records it in Episode 548's staging folder and tells him in one line.
**Achieved Outcome**: Each side sees what the other did with the same draft, in its own place.
**Supporting Features**: S5 the return.

## Decisions held by people

| Code | Decision | Held by |
|---|---|---|
| H1 | Who outside the factory's own people may add a webhook, and to which facts. The terms of use are not in force (jgwill/Miadi#1026). | Guillaume |
| H2 | The envelope a webhook body carries: `miadi.hooks.v1` as recorded, or `MiadiEventEnvelope` (spec 01 H2). | Guillaume, with the event path team |
| H3 | Which partner platforms get an ingress, and what their facts may name. | Guillaume |
| H4 | Whether a draft fact may carry the target session's name and the team label, or only addresses (uid 102: "relations seulement"). | Guillaume |
| H5 | How a person named in a draft appears in a fact (`@Name`, implemented in the drafting space, or another form; Episode 548 DQ1). | Guillaume |

## Exportation

- This file lands in `rispecs/events/` beside 01 and 02. Episode 548 holds it under `rispecs:`.
- A pull request on miadisabelle/mightyeagle carries it, with Gerico1007 asked to review S4 and S5, the parts his platform implements.
- Implementation order: S1 (the producer and the fact names), then S2 and S3 with one person's real endpoint, then the teaching sent to Gérico (S7), then S5 after H3.
