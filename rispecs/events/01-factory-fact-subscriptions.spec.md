# 01 — Factory fact subscriptions

**Status:** ENVISIONED. Nothing here is built except what "Current reality" names.

**Version:** 0.1.0

**Written:** 2026-11-15 by Mia (Claude Fable 5.2, gaia, session `db165755-77f1-456c-9b36-f7a5f6a3a21e`), at the end of `run_request:18c806b5-c543-45bf-885e-f5262fa5a809`, for the mission that follows it.

**Held by:** Episode 548, `miadi-chronicle://548`, threads PT3 and PT4 of its `threads.yaml`.

**Tracking:** jgwill/Miadi#995 (the review and transcript facts), jgwill/Miadi#1024 (receptions).

**Stands on:** `00-miadi-event-spine.rispec.md` in this folder. Kin: `events.kin.md`.

## Desired outcome

A person who works with the Miadi Factory chooses the facts they want to hear about and names where to receive them. From then on each of those facts reaches them once, in the envelope the factory recorded, at the address they keep on their profile. They read what was sent to them and what their address answered, and they stop it whenever they want.

The first facts are the ones the factory already records: a review was created, and its transcript was stored, held or failed.

The outcome exists when these four things can be observed:

1. A person adds a review of a video. Their address receives `review.created`, then `review.transcript.stored`, both on the trace `miadi-review:<id>`, with no one asking the factory anything.
2. The same fact arrives once. A second delivery of it is refused by its key or marked as a replay the person asked for.
3. The person opens one page and reads each delivery: the fact, the time, the answer of their address.
4. A person with no address of their own still learns of the fact where they already read the factory.

## Current reality (measured on gaia, 2026-11-15)

### What is recorded

| Fact | Announced by | In the ledger on 2026-11-15 | Read by |
|---|---|---|---|
| `review.created` | the review service, signed, through Miadi's review-events ingress | 17 | the connector's transcript intake |
| `review.transcript.stored` | the connector, when a transcript job ends | 14 | nobody |
| `review.transcript.failed` | the connector | 2 | nobody |
| `review.transcript.held` | the connector | 0 | nobody |
| `mail.received` | the factory mail watcher | 3 | the receptions service |

- Every fact uses the envelope `miadi.hooks.v1` of `@miadi/hooks-core` (0.6.1), with `source.kind: "service"`, a `trace_id` and an `idempotency_key` derived from the fact itself. `@miadi/hooks-gateway` (0.2.1) records a fact once before anything reacts and hands it to one folder per subscriber under `/srv/miadi/events/inbox/`.
- A fact carries identifiers, counts and digests. It never carries a transcript's words or a mail's body.
- The two envelope questions the approval of this mission raised are answered by what exists: the fact for "a review got created" and the fact for "its transcript is ready" are both defined in `@miadi/hooks-core` and both recorded today. No new event type is needed to start.

### Who subscribes

- Subscriptions are written in code and in a unit file: one constant names `connector-transcripts` for `review.created`, and one environment variable names `receptions` for `mail.received`.
- A reception (`@miadi/receptions`, unpublished) is a record a person prepares for one expected event. It writes the arrival into a file on the host or offers a prepared session, and tells one configured address in one line.
- No person holds a subscription. A person's record carries a name, an email, a GitHub handle and an output language, and no address for facts.
- Nothing delivers a fact to an address outside the host. The gateway's `httpSink` sends envelopes into a gateway, not out to a subscriber.
- `review.created` names its creator as a kind and a name the review service chose (`agent agent` on 2026-11-15), not a Miadi person. A subscription to "my reviews" cannot be computed from the fact as it is.

### Two envelope shapes

`miadi.hooks.v1` is what the ledger holds. `MiadiEventEnvelope` 0.1.0 is what `00-miadi-event-spine.rispec.md` defines, and what `@medicine-wheel/events` and tide's draft events follow. They differ.

### The case that prompted this

On 2026-11-15, review `4c59843a-6d11-4f79-9d84-e31aacac4fc8` was created at 17:31:14Z for a video with no captions. `review.created` was recorded at 17:32:30Z and the transcript job began. The job waited, because the host did not transcribe audio, and a waiting job announces nothing. A person noticed the missing transcript and asked through a chat client at 17:47Z. The transcript was stored from the video's audio at 18:08:11Z, and `review.transcript.stored` was recorded one second later, with no reader.

Since connector 0.1.38 (jgwill/Miadi `c34b5e23`), a review of a video with no captions is transcribed from its audio at its creation, and three transcriptions that produce nothing end the job as failed. So every created review is now followed by an announced ending. What does not exist is anyone hearing it.

## Structural tension

- **Current reality:** the factory records its facts once and durably, two host services read them, and the people the facts concern learn of them by opening a page or by asking an agent.
- **Desired outcome:** each person receives the facts they chose, once, at their own address, and reads the record of it.
- **Natural progression:** the facts exist, so the first step is a record of who asked for which fact. An address on the profile gives that record somewhere to deliver. Delivery with its own record makes each fact answerable. A list on the person's page serves those with no address. Wider audiences and brokers come after people decide what may leave the factory.

## What the system does

### S1. A fact

Producers do not change. A service announces a fact in the recorded envelope, the ledger keeps it once under its idempotency key, and each subscriber takes it from its own inbox. Delivery to people is one more subscriber of the ledger. It is never a call a producer makes.

A job that waits is not an ending and announces nothing. A fact for a person is an ending or a creation.

### S2. A subscription

A subscription is a record that says who hears what, where.

| Field | Meaning |
|---|---|
| `id` | the subscription's own id |
| `person` | the Miadi person who receives, by id |
| `made_by` | who made it and for whom, when an agent or an admin made it for the person |
| `events` | the canonical names asked for, 1 to 20 |
| `where` | conditions on the payload that must all hold, in the grammar a reception already uses: `equals`, `in`, `includes_any`, `any` |
| `delivery` | `webhook`, `mail` or `list` (S5), and for a webhook the address kept on the profile |
| `state` | `active`, `paused` (with the reason) or `withdrawn` |
| `since` | from when facts count. Facts recorded before it are not sent unless the person asks for a replay |

A reception and a subscription share the `expects` grammar and differ in what happens on arrival: a reception records or offers on the host, and a subscription delivers to a person. A person reads both in one list.

### S3. The address on the profile

On the person's own page, under a heading that says where the factory tells them things:

- one webhook address, `https` only, with its state: unverified, verified, paused;
- a signing secret shown once when the address is saved and once when it is rotated;
- a button that sends one test delivery, marked as a test in its payload and kept only in the delivery record;
- the list of their subscriptions with pause and withdraw.

The address is part of the person's record, where the GitHub handle already lives. The signing secret is held by the delivery service alone and is never returned after it is shown.

### S4. Delivery

For each fact taken from its inbox, the delivery service finds the active subscriptions whose event name matches, whose conditions hold, and whose person may see the fact's subject (S6). For each one it sends one `POST`:

- the body is the envelope as recorded, unchanged, at most 16 KiB;
- headers carry the event's name, the delivery's id, the envelope's idempotency key, and `x-miadi-signature: sha256=<hex>`, the HMAC-SHA256 of the body with the subscription's secret. This is the scheme the factory already checks on the facts the review service sends it;
- an answer in the 200 range within 10 seconds is a received delivery. Redirects are not followed;
- any other answer is retried after 1 minute, 5 minutes, 30 minutes, 2 hours and 12 hours. After the last, the delivery is failed;
- three failed deliveries in a row pause the subscription, and the person is told once, where S5 reaches them;
- the pair of subscription and idempotency key is delivered once. A replay the person asks for by key is sent again and marked as a replay.

An address that resolves to the host itself or to a private network is refused, unless an admin marked the subscription as internal.

Each attempt is recorded: delivery id, subscription, fact key, attempt number, time, status or error, duration.

### S5. A person with no address

- `mail`: one line from the factory's mailbox for each fact, or one message a day that lists them, as the person chooses.
- `list`: the facts appear on the person's own page with their time and their trace, newest first.
- An agent that works for the person reads the same list through the connector: the facts the person may see, since a cursor.

### S6. What a person may subscribe to

A person may subscribe to a fact when they may already open what the fact is about: a review, an episode that holds it, a circle they sit in. The first prototype serves people who hold Miadi's write tier, by event name and by conditions on a review, a video or an episode. Anyone beyond them waits on a person's decision (H1).

### S7. Reading back

The person's page lists their deliveries: fact, time, attempts, the answer of their address, replay. The factory's operators read the same record for every subscription, with the count of facts recorded, delivered, failed and waiting.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A person hears that their review holds its transcript

**User Intent**: A person adds a review of a screenwalk and knows when its transcript is there, without opening a page or asking an agent.
**Current Reality**: On 2026-11-15 the factory stored a transcript 37 minutes after the review was created, recorded the fact one second later, and told nobody.
**Natural Progression Steps**:
  1. Their subscription names `review.created` and the three `review.transcript.*` facts, delivered to the address on their profile.
  2. The review service announces the review. The ledger records it, and the delivery service posts it to their address, signed.
  3. The connector's job stores the transcript and announces the ending. The delivery service posts it with the same trace.
  4. Their own system joins the two by its trace and shows the review with its word count and digest.
**Achieved Outcome**: They receive two signed facts for one review and read both deliveries on their page.
**Supporting Features**: S1, S2, S4, S7.

**Creative Advancement Scenario**: A person adds their address and checks it

**User Intent**: A person wants facts to arrive in a system they run, and wants to see one arrive before relying on it.
**Current Reality**: Their record has no address for facts, and nothing leaves the host.
**Natural Progression Steps**:
  1. They save an `https` address on their own page and copy the secret shown once.
  2. They send a test delivery. Their system checks the signature and answers 200.
  3. The address shows as verified, and they choose their facts.
**Achieved Outcome**: A verified address and an active subscription, both visible on their page.
**Supporting Features**: S3, S4.

**Creative Advancement Scenario**: A failed transcript reaches the person who can repair it

**User Intent**: The host's operator learns of a transcript that failed, with its cause and its remedy, when it fails.
**Current Reality**: `review.transcript.failed` carries the failure's code, owner, message and remedy, and is recorded twice in the ledger with no reader.
**Natural Progression Steps**:
  1. The operator's subscription names `review.transcript.failed` where `failure.owner` equals `operator`.
  2. A job fails after three transcriptions that produced nothing. The fact is recorded and delivered.
  3. The operator reads the remedy in the fact, repairs the host and runs the job again.
  4. `review.transcript.stored` follows on the same trace.
**Achieved Outcome**: The failure and its repair are two delivered facts on one trace.
**Supporting Features**: S2, S4, S7.

**Creative Advancement Scenario**: A delivery that fails keeps its fact

**User Intent**: A person whose system was down for an afternoon receives what they missed.
**Current Reality**: No delivery exists, so nothing can be missed or replayed.
**Natural Progression Steps**:
  1. Their address answers nothing. The delivery service retries on its schedule and records each attempt.
  2. After three failed deliveries the subscription pauses, and they are told once by mail.
  3. They resume it and ask for the facts since the pause. Each is sent, marked as a replay.
**Achieved Outcome**: Every fact of the afternoon is delivered, and its record shows the failed attempts before it.
**Supporting Features**: S4, S5, S7.

## Phases

| Phase | What exists at its end |
|---|---|
| P1 | The envelope is the one already recorded. The facts a person can ask for are listed with their payload fields, from `@miadi/hooks-core`. |
| P2 | The subscription record (S2) with its store and its list, sharing the grammar of a reception. |
| P3 | The address on the profile (S3) and delivery with its record (S4), proven with one person's own webhook on a real review. |
| P4 | A Chronicle episode related to Episode 548 that carries the decision to prototype, with the first delivered facts as its evidence. |
| P5 | A person with no address is served: mail, the list on their page, and the connector's read (S5). |
| P6 | Audiences beyond the factory's own people, and a broker for them, after H1 and H4 are decided. |

P1 to P3 are one prototype. P4 can open before P3 ends.

## Decisions held by people

| Code | Decision | Held by |
|---|---|---|
| H1 | Which facts a person outside the factory's own people may subscribe to, and under which terms. No terms of use are in force (jgwill/Miadi#1026). | Guillaume |
| H2 | Which envelope a subscriber outside the factory receives: `miadi.hooks.v1` as recorded, or the spine's `MiadiEventEnvelope`. | Guillaume, with the event path team |
| H3 | The name the receptions package is published under, and whether subscriptions live in it. | Guillaume |
| H4 | The broker for outside audiences. Episode 548 holds four reviews of candidates and has chosen none. | The episode's broker inquiry |
| H5 | Whether the review service names a Miadi person as a review's creator, so that "my reviews" can be a condition. The review service is a v0 project, so this is a prompt to its owner. | Guillaume |

## Evidence

- jgwill/Miadi `b2f27e33`, `c34b5e23`: `@miadi/connector` 0.1.38.
- `transcript_job:9a0a7595-2da2-44ae-b0ce-461cfc7742fd`, and the fact `18a821f1-b58d-49b0-8cc4-ad31f6a6b22c` (`review.transcript.stored`) in the gateway ledger.
- Episode 548: `service-facts-before-the-broker-261111.md`, `events-a-subscriber-would-see-261114.md`, `events-guillaume-s-work-produces-261114.md`.
