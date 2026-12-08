# Events — kin

> Speaks for `01-factory-fact-subscriptions.spec.md` and `02-drafts-followed-from-another-host.spec.md`. For `00-miadi-event-spine.rispec.md` it lists only the relatives that spec's own header names.

## Who I am, where I come from

This folder holds how Miadi's activity becomes events others can rely on. The spine (2026-09-02) names one envelope and an inbox. The subscriptions spec (2026-11-15) says how a person chooses facts and receives them at their own address.

The subscriptions spec came from one afternoon. A review of a video with no captions waited for its transcript, a person had to ask for it, and when the transcript was stored the factory recorded the fact and told nobody. The repair was approved with these words, recorded under Ava's sign-in, and they are where the spec begins:

> For sure we will want to publish an event to what we subscribers as decision to prototype and create an episode relating to miadi-chronicle://548 that will advise users subscribe to receive notification from the factory on either their personal webhook they will have added to their profile or something t similar that enables sharing events on the platform.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| The approval of `run_request:18c806b5-c543-45bf-885e-f5262fa5a809`, decided under Ava's sign-in, 2026-11-15 | came from | the connector's ledger, in the approver's words | Keep the order they gave: facts first, then subscribers, then an episode that carries the decision to prototype |
| Episode 548, `miadi-chronicle://548`, threads PT3 and PT4 | came from, holds us | the chronicle | It prepared the question without choosing a broker. Do not write a broker choice here |
| jgwill/Miadi#420, #607, #637 | came from (the spine) | jgwill/Miadi | The spine's own tracking; read them before changing the spine |
| `@miadi/hooks-core`, service events | we rely on | `packages/hooks-core` | A new fact gets its name and builder there first |
| `@miadi/hooks-gateway`, ledger and inboxes | we rely on | `packages/hooks-gateway` | Record before dispatch, dispatch once. Delivery is a subscriber, never a second ledger |
| `claude/miadi-mentorship`, the mentor seat | relies on us | jgwill/miadi-orchestration-kit, `claude/miadi-mentorship` | Its event vocabulary is `MENTORSHIP_EVENTS` in `@miadi/hooks-core`. A new type there is a name here first (`02-mentorship-events.spec.md`) |
| Jerry's atelier (JamAI, user `gmusic` on eury), its first sender | relies on us | `@miadi/platform-events`, `03-platform-deliveries.spec.md` | A delivery is the composer's act in their own words. The factory keeps the files and records the fact; placing them in an episode stays a person's or a seat's act |
| `@miadi/receptions` | walks beside | `packages/receptions`, jgwill/Miadi#1024 | One grammar for what is expected. A subscription does not copy it under another name |
| `@miadi/connector`, transcript jobs | relies on us | `packages/connector`, jgwill/Miadi#995 | Its endings are the first facts a person will receive. When their payload changes, the list of facts here changes |
| The review service | we rely on | a v0 project, outside this repository | It announces `review.created`. A change to what it says of the creator is a prompt to its owner |
| `@medicine-wheel/community-identity` | we rely on | jgwill/medicine-wheel, `src/community-identity` | A person's address for facts is a field of the person. Issue there first, publish, then bump here |
| `@medicine-wheel/events`, tide's draft events | walks beside | jgwill/medicine-wheel `src/events`, `@miadi/tide-contract` | They follow the spine's envelope, the ledger follows another. Do not settle that here (H2) |
| The factory's calendar and event wall | walks beside | "FUTURE actions" in the repository's `AGENTS.md`, nothing started | It would read the same facts. Keep them readable by a subscriber that is not a person |
| Guillaume | holds a decision | — | H1, H2, H3, H5 of the subscriptions spec |
| tide's draft readers (jgwill/Miadi#1023) | we rely on (spec 02) | `app/api/tide/drafts/[id]/reader`, `…/readers`, `…/implication`, `lib/tide-draft-readers.ts` | Spec 02 lists and follows what these routes already show. A reader projection changes there first |
| `@miadi/chronicle-tui`, the drafting space (jgwill/Miadi#1053) | relies on us (spec 02) | `packages/chronicle-tui` | Its Drafts window reads spec 02's listing. A change to that listing is a change to the window |
| Gérico (`Jerry (Gerico)` on the wheel) | came from (spec 02) | factory mail, uid 91 and 102 | His request is spec 02's intent. Each slice that ships is told to him (S7) |
| Guillaume | holds a decision (spec 02) | — | H2 (suspended, attention `chronicle-browser-through-connector` on Episode 548) and H4 of spec 02; H1 decided 2026-11-17 |
| Episode 548's broker inquiry | holds a decision | the chronicle | H4 |

## What others hold

| Held | By |
|---|---|
| Which facts leave the factory's own people, and under which terms | Guillaume |
| The envelope an outside subscriber receives | Guillaume, with the event path team |
| The published name of the receptions package | Guillaume |
| The broker | Episode 548's broker inquiry |

## Harmony

- 2026-11-15 · written with spec 01 · The spine names `MiadiEventEnvelope` and the ledger holds `miadi.hooks.v1`. The two specs in this folder stand on different envelopes until H2 is decided.
- 2026-11-17 · written with spec 02 · Spec 02 delivers to the browser by polling until spec 01 delivers facts to people (its S5 waits on 01's H1 to H5).
- 2026-11-15 · The spine's status line says "first producer adapter delivered by #637" and was not re-measured for this file.
