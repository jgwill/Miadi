# Events — kin

> Speaks for `01-factory-fact-subscriptions.spec.md`, `02-drafts-followed-from-another-host.spec.md` and `04-a-seat-hears-its-ceremony.spec.md`. For `00-miadi-event-spine.rispec.md` it lists only the relatives that spec's own header names.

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
| Guillaume | came from (spec 04) | what he asked on 2026-12-27, held by Episode 587, `miadi-chronicle://587` | Sessions on two computers share one ceremony, and a companion hears what happens there. The study before spec 04 is in Episode 548 |
| The site's GitHub door | we rely on (spec 04) | `app/api/workflow/webhook/route.ts`, `lib/github-facts.ts` | One door for every repository that calls it. A second source gets its own door and the same envelope |
| The naming proposal, jgwill/Miadi#1111 | we rely on (spec 04) | jgwill/Miadi | Spec 04 uses `<provider>.<source>.<native event>`. If the proposal changes, the names change before a second source is added |
| The companions' listener | relies on us (spec 04) | jgwill/miadi-orchestration-kit, `claude/mia-episode-companion/scripts/companion-events.mjs`, which Orpheus uses too | The shape of a seat's subscription is held in both repositories. A change to one is a change to the other |
| What a ceremony keeps of its own work | walks beside (spec 04) | `rispecs/ceremony-work/`, jgwill/Miadi#1464 and #1465 | An act asks, gives or answers. A fact says that something happened, and gives an act's address without its content. The names both hold are in S2 of spec 04 |
| Orpheus's exchange with the studio | walks beside (spec 04) | `rispecs/orpheus-exchange` | S9 of spec 04 reads a notice beside the files: `subject`, and in `data` `work`, `words`, `asks` and `files`. When a field changes there, `scripts/ops/miadi-shared-files.mjs` changes, or reads it through the shared package |
| The shared folder | we rely on (spec 04) | `scripts/ops/miadi-shared-sync.sh`, a user timer of the account that owns it | It gives a file its name when it is whole on this host, and lists what it found the same on both sides in `.looked/<folder>`, which S9 reads to know that the studio had finished. A change to what it leaves out is a change to S9 |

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
- 2026-12-27 · written with spec 04 · A seat is no person: spec 01 stays the way a person receives facts at their own address. Spec 04 hands public facts only, so 01's question of who may receive what is not answered by it. The number 03 is left to jgwill/Miadi#1047, which holds a file of that number.
- 2026-11-15 · The spine's status line says "first producer adapter delivered by #637" and was not re-measured for this file.
