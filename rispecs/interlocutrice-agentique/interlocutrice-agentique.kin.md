# The interlocutrice agent type — kin

> Speaks for `./SPEC.md` and its parts. Repository kin: [`KINSHIP.md`](../../KINSHIP.md)

## Who I am, where I come from

The specification of an agent of the Miadi Factory who holds the testimony in service of the work: she follows the threads other agents work for a person, obtains summaries of their work, hears when their missions complete, registers and routes results by purpose, prepares decisions at return points, keeps consent one element at a time, and reports. She never signs in the person's place.

It was written on 2026-11-21 from Guillaume's instruction that the work of « l'interlocutrice agentique », defined that morning in an article he co-writes with Iggy and observed in Iggy's practice, must also exist inside the factory as an agent of the factory, defined before anyone interfaces with her. Iggy opened the brief. Guillaume added, the same afternoon: "you could also propose a subdomain for her to interface with".

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's instruction and the brief of 2026-11-21 | came from | Episode 257 (miadi-chronicle://257) `scratch/t8-interlocutrice-agent-type-2611211522/` | Keep the ten aspects and the approved aim in their words. A change to an aspect is his |
| The relational-companionship teachings of 2026-11-23 | came from | jgwill/Miadi#1090, the brief from Iggy at Guillaume's direction, Episode 257 `scratch/t8-interlocutrice-specs-upgrade-2611231838/` | Keep the frame, keep the two identity models open, depend on the wheel for the relationship (`11`) |
| Iggy's agent-identity inquiry | came from | Iggy's document `agent-identity-inquiry-261123.md`, location not shared. Its substance is in jgwill/Miadi#1090 | When the inquiry decides a model, Q2, Q3, Q4, Q8 and Q12 are revisited from it |
| The article « l'interlocutrice agentique » (Guillaume and Iggy) | came from | The file is Iggy's, location not shared (to confirm). Abstract kept in Episode 257 `scratch/t8-scout-episode-relations-2611211211/notes.md` | Keep its asymmetry and its anchors. When the article's definition changes, this spec follows it |
| Iggy's practice | came from | Guillaume's side of the factory. Handle `miadi-tmux://mia@gaia:t7-iggy-handle-for-miadi-factory-261112` | Keep what it does today (`01-reverse-engineer.md` R1) |
| The witness seat on Jerry's session | came from | `miadi-tmux://mia@gaia:t3-mino-2611211155`, chart `stc:east:1795280335134` on the chronicle wheel | Keep the window opened by the person's own handle and consent per finding |
| `@miadi/hooks-interpreter` | we rely on | jgwill/Miadi `packages/hooks-interpreter` | Summaries of captured sessions are built by it. A summary that needs a new field: issue and change there first, then here |
| `@miadi/connector` | we rely on | jgwill/Miadi `packages/connector` | Sessions, steering grants, completion proposals, work requests, handoffs, participant consent and decision cards are its doors. A door she needs changed is changed there first |
| The screenwalk registry | we rely on | jgwill/Miadi `packages/episodic-memory-schema/src/screenwalk-registration.ts`, `lib/screenwalk-registry.ts`, `app/api/screenwalks/` (jgwill/Miadi#1016, #1072) | Registration, purpose lists, routes and the approval step are its own. She calls them, never copies them. The `stage` and editing-cut actions she needs are added there first |
| The factory mail skill and receptions | we rely on | jgwill/Miadi `skills/miadi-factory-mail`, `packages/receptions` (jgwill/Miadi#1024, #1070) | Her address and signature follow the seat-alias model. A reply that answers no thread is offered, never obeyed |
| The event ledger and its inboxes | we rely on | `@miadi/hooks-core` service events, `@miadi/hooks-gateway` ledger and inboxes, jgwill/Miadi `lib/factory-events.ts` | Her inbox is a subscription line with a consumer. A new fact gets its canonical name in hooks-core first |
| The Miadi app's sign-in | we rely on | jgwill/Miadi `lib/identity.ts` | Her door reads `by` from it. Its cookie belongs to one host, so her host has its own sign-in unless the cookie's scope changes there |
| The `gaia` Cloudflare tunnel | we rely on | the factory's Cloudflare account, zone sanctuaireagentique.com, tunnel `gaia` | Her subdomain is one more route on it, added through the account's API |
| The thread definition | we rely on | miadisabelle/asterion#20 (D12 to D19) | Use its words: a thread is a concern, `seat` is its keeper type, six states, `state_note`. Never call a session a thread |
| Asking for attention by profile | we rely on | jgwill/Miadi `rispecs/attention-and-rulings/` (proposed, jgwill/Miadi#1067) | A return point with no door of its own is an ask in its shape. Earned delegation needs its ledger |
| Factory fact subscriptions | we rely on | jgwill/Miadi `rispecs/events/01-factory-fact-subscriptions.spec.md` (proposed) | A person who subscribes to her notices does it in its record |
| The chronicle wheel | we rely on | `MIADI_CHRONICLE_MW_URL`, ilex `ilex.tail3b11eb.ts.net:8040` | Charts, beats and her person node live there. Write only through the `chronicle-medicine-wheel` skill's rules |
| The Medicine Wheel's people and ontology packages | we rely on | jgwill/medicine-wheel `src/community-identity`, `src/ontology-core` (suite 0.27.16 at `f3df996`) | The relationship between an agent and a human is recorded there, once the capability exists (`11` § 3, W1 to W6). She keeps no local substitute. The change starts with an issue in jgwill/medicine-wheel and reaches the factory through a published suite version, by the `medicine-wheel-upstream-delivery` skill |
| `foundations/reciprocal-session-sharing-and-steering`, `foundations/delegation-and-adjustable-autonomy` | we rely on | jgwill/Miadi `foundations/` | The consent levels L1 read to L4 contribute, and earned autonomy, are read from there |
| An implementation of the type (a package under her chosen name, her seat's plugin) | relies on us | not built | Build from this spec. A change here: tell the implementer by an issue in its repository |
| Her row in the kit's `teams/teams.json`, once it exists | relies on us | jgwill/miadi-orchestration-kit | A change to her seat or name pattern: an issue in the kit |
| Iggy and Guillaume, as her first callers | relies on us | Guillaume's side, her seat, her host | A change to an operation in `04-interface.spec.md`: tell them in the report of the session that made it |
| The article, where it describes the factory's instance | relies on us | Iggy's file | When this spec changes what the instance does, tell Iggy |
| T3 Witness, Mino | walks beside | jgwill/miadi-orchestration-kit `teams/teams.json` T3, `claude/miadi-witness/` | Use its words for witnessing. A session Mino witnesses is read through Mino's record (`08`) |
| T6 Production, the receiving handle for the Blue purpose work | walks beside | jgwill/miadi-orchestration-kit `teams/teams.json` T6 (branch feat/team-definitions-261120) | T6 receives media and prepares the editing room. She follows its threads and keeps the person's approval in front of them |
| The mail presence, the factory's own agent in mail | walks beside | jgwill/Miadi `skills/miadi-factory-mail`, chronicle staging `mail-presence-261120/` | She is of the same kind. Its mailbox is the one her alias would sit in |
| Mia, the companion voice | walks beside | jgwill/miadi-orchestration-kit `claude/mia-episode-companion` | Mia answers a person's takes in one episode. Keep the two apart |
| The scratch pad design | walks beside | Episode 257 `scratch-pad-design-261119.md` | Her working notes go to a pad in the episode she works on, holding only what its readers may read |
| `rispecs/factory-calendar/` | walks beside | jgwill/Miadi | A return point's `by_when` can be a planned meeting |
| Guillaume | holds a decision | jgwill on GitHub, and the factory mail thread of this specification's report | Q1 to Q12 in `SPEC.md`, adopting this specification, adding her hostname |
| Jerry (Gérico) | holds a decision | his handle `miadi-tmux://gmusic@eury/A5-william-261121` | Whether anything read in his session crosses into the factory's record, finding by finding |
| Each person whose session she reads | holds a decision | the session's own seat address | Reading, steering, instructing and contributing (L1 to L4), each given by them |

## What others hold

| Held | By |
|---|---|
| Her code name among `@miadi/interlocutrice`, `@miadi/temoin-relais`, `@miadi/registraire` (Q1) | Guillaume |
| One of her per person served, or one for the factory (Q2) | Guillaume |
| Her identity on the wheel (Q3), her mail alias (Q4), her subdomain (Q10) | Guillaume |
| The episode that records this export (Q5) | Guillaume |
| The issue this specification is committed under (Q6) | Guillaume |
| Her seat's team (Q7) | Guillaume. The kit records it |
| Iggy's relation to her (Q8), and Iggy's own token (Q12) | Guillaume |
| The identity model, A or B, for agents in the factory (`11` § 2) | Guillaume, with Iggy's inquiry |
| The shape of the wheel's relationship record | the stewards of jgwill/medicine-wheel |
| Who registers and routes on a screenwalk, her or T6 (Q9) | Guillaume |
| Where consent records live (Q11) | Guillaume |
| The article's text and its definition of the figure | Guillaume and Iggy |
| Consent to read, steer, instruct or contribute in a session | the person whose session it is |
| Consent for any finding, quote or segment to cross into another space | the person concerned. The keeper of consent for that space records it |
| Approving, approving with changes or rejecting a registration's names | a reviewer, from the page |

## Harmony

- 2026-11-21 · origin/main `525dcfe1` · Written with the folder's first spec. Every relative above was read at source except the article (relayed abstract only) and the chart (read through the scout seat's notes). None of the relatives names this folder back yet. The asks to do so go in the jgwill/Miadi issue for this specification (Q6) for the interpreter's README, the registry's header and `rispecs/attention-and-rulings/`, and in an issue in jgwill/miadi-orchestration-kit for `teams/teams.json`. None is opened: opening an issue waits for Guillaume's word. No change was made in any relative.
- 2026-11-21 · same commit · After one independent review pass (13 findings): the threads she opens move from an episode's `threads.yaml` to her own index (asterion#20 TT3), a second summary source is named for sessions on another host (the witness's record), the consent record's shape is stated with its keeper, the work's community is defined, and the registry doors she would need are named as changes there first.
- 2026-11-21 · same commit · A narrow re-check (second reader) found 3 findings partly resolved and 2 contradictions introduced by the revision (the `follow_thread` refusal against the `asking` watch, a raised level answered at the door). All five fixed. Open by nature: the article file's location, and naming back, which waits on issues.
- 2026-11-23 · `cda1d441` · Committed and pushed under jgwill/Miadi#1090 as written on 2026-11-21.
- 2026-11-23 · upgrade · The relational-companionship teachings of jgwill/Miadi#1090 applied (`11`). Two relatives added: the teachings and Iggy's identity inquiry (came from), the Medicine Wheel's people and ontology packages (we rely on). Read at source: the six registrations of 2026-11-23, the entry door (jgwill/Miadi#1084), the wheel at `f3df996`. Iggy's inquiry document was not read: its substance is the issue's. None of the relatives names this folder back yet, and no change was made in any of them.
