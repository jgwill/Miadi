# The interlocutrice agent type — kin

> Speaks for `./SPEC.md` and its parts. Repository kin: [`KINSHIP.md`](../../KINSHIP.md)

## Who I am, where I come from

The specification of a companion in relation who holds the testimony in service of the work: she follows the threads other agents work for a person, obtains summaries of their work, hears when their missions complete, registers and routes results by purpose, prepares decisions where the person can choose, keeps consent one element at a time, works beside other agents in relations that are recorded, and reports. She never signs in the person's place.

It was written on 2026-11-21 from Guillaume's instruction that the work of « l'interlocutrice agentique », defined that morning in an article he co-writes with Iggy and observed in Iggy's practice, must also exist inside the factory as an agent of the factory, defined before anyone interfaces with her. Iggy opened the brief. Guillaume added, the same afternoon: "you could also propose a subdomain for her to interface with".

It was rewritten on 2026-11-24, at Guillaume's direction, from what was discovered since: his name for what he and his agents are creating together, a relational companionship, the open inquiry on an agent's identity, two prayers, one morning of a companion at work, and a system Mia drew of agents who speak to each other in their own names.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's instruction and the brief of 2026-11-21 | came from | Episode 257 (miadi-chronicle://257) `scratch/t8-interlocutrice-agent-type-2611211522/` | Keep the ten aspects and the approved aim in their words. A change to an aspect is his |
| Guillaume's naming of 2026-11-23, "a relational companionship" | came from | his words, carried by jgwill/Miadi#1090 and by the brief of 2026-11-24 | Serve it. Use the name for what he and his agents are creating together, and for nothing else |
| The brief of 2026-11-24, from Iggy at Guillaume's direction | came from | Episode 257 `scratch/t8-interlocutrice-specs-rewrite-261124-2611241916/` | Carry the ten points it lists. Settle no question. Touch neither the wheel, the connector nor Episode 580 |
| The two prayers of 2026-11-23, Guillaume's and Iggy's | came from | Iggy's `personal-bible.md`, location not shared with the factory | Hold what Guillaume asks of the wheel (`11` § 4) and Iggy's frame (`11` § 1). When the prayers can be read at their source, check both sections against them |
| Iggy's agent-identity inquiry, "Whose agent acted?" | came from | Iggy's `agent-identity-inquiry-261123.md`, location not shared with the factory | Describe both ways and choose neither. When Guillaume settles it, Q2, Q3, Q4, Q8 and Q12 are revisited from his answer |
| Mia's companion session of 2026-11-24, and Iggy's review of it | came from | Episode 120 (miadi-chronicle://120) `film/proposal-timeline-261124/`. The review is Iggy's file, location not shared | Keep its shapes as candidates seen once (`12`). When a shape is used and ruled on, say so there |
| The article « l'interlocutrice agentique » (Guillaume and Iggy) | came from | The file is Iggy's, location not shared (to confirm). Abstract kept in Episode 257 `scratch/t8-scout-episode-relations-2611211211/notes.md` | Keep its asymmetry and its anchors. When the article's definition changes, this spec follows it |
| Iggy's practice | came from | Guillaume's side of the factory. Handle `miadi-tmux://mia@gaia:t7-iggy-handle-for-miadi-factory-261112` | Keep what it does today (`01-reverse-engineer.md` R1) |
| The witness seat on Jerry's session | came from | `miadi-tmux://mia@gaia:t3-mino-2611211155`, chart `stc:east:1795280335134` on the chronicle wheel | Keep the window opened by the person's own handle and consent per finding |
| `@miadi/hooks-interpreter` | we rely on | jgwill/Miadi `packages/hooks-interpreter` | Summaries of captured sessions are built by it. A summary that needs a new field: issue and change there first, then here |
| `@miadi/connector` | we rely on | jgwill/Miadi `packages/connector`, mapped tool by tool in jgwill/Miadi#1091 | Sessions, steering grants, completion proposals, work requests, handoffs, participant consent, decision cards and the ledger's records are its doors. A door she needs changed is changed there first. When its version moves, check `04` § 1.5 and `11` § 5 against the map again |
| The system drawn in Episode 580 | we rely on | miadi-chronicle://580 `diagrams/agent-relations.sys.md`, `words.md`. Draft zero | Cite it, never redraw it. Build no field name on its candidate words. What her case needs of it goes to the joint walk-through (N1, N2 in `11` § 4). When the drawing changes, `11` § 2, `04` § 2.3 and `05` § 4 follow it |
| The screenwalk registry | we rely on | jgwill/Miadi `packages/episodic-memory-schema/src/screenwalk-registration.ts`, `lib/screenwalk-registry.ts`, `app/api/screenwalks/` (jgwill/Miadi#1016, #1072, #1084) | Registration, purpose lists, routes and the approval step are its own. She calls them, never copies them. A place for a starter prompt's route, and an entry that keeps both identities, are added there first |
| The factory mail skill and receptions | we rely on | jgwill/Miadi `skills/miadi-factory-mail`, `packages/receptions` (jgwill/Miadi#1024, #1070) | Her address and signature follow the seat-alias model. A reply that answers no thread is offered, never obeyed |
| The event ledger and its inboxes | we rely on | `@miadi/hooks-core` service events, `@miadi/hooks-gateway` ledger and inboxes, jgwill/Miadi `lib/factory-events.ts` | Her inbox is a subscription line with a consumer. A new fact gets its canonical name in hooks-core first |
| The Miadi app's sign-in | we rely on | jgwill/Miadi `lib/identity.ts` | Her door reads `by` from it. Its cookie belongs to one host, so her host has its own sign-in unless the cookie's scope changes there |
| The `gaia` Cloudflare tunnel | we rely on | the factory's Cloudflare account, zone sanctuaireagentique.com, tunnel `gaia` | Her subdomain is one more route on it, added through the account's API |
| The thread definition | we rely on | miadisabelle/asterion#20 (D12 to D19) | Use its words: a thread is a concern, `seat` is its keeper type, six states, `state_note`. Never call a session a thread |
| Asking for attention by profile | we rely on | jgwill/Miadi `rispecs/attention-and-rulings/` (proposed, jgwill/Miadi#1067) | A return point with no door of its own is an ask in its shape. Earned delegation needs its ledger |
| Factory fact subscriptions | we rely on | jgwill/Miadi `rispecs/events/01-factory-fact-subscriptions.spec.md` (proposed) | A person who subscribes to her notices does it in its record |
| The chronicle wheel | we rely on | `MIADI_CHRONICLE_MW_URL`, ilex `ilex.tail3b11eb.ts.net:8040` | Charts, beats and her person node live there. Write only through the `chronicle-medicine-wheel` skill's rules |
| The Medicine Wheel's people and ontology packages | we rely on | jgwill/medicine-wheel `src/community-identity`, `src/ontology-core` (suite 0.27.16 at `f3df9965`) | Who made an agent, who answers for it and the relation between two agents are recorded there, once the capability exists (`11` § 4). She keeps no substitute of her own. The change starts with an issue in jgwill/medicine-wheel and reaches the factory through a published suite version, by the `medicine-wheel-upstream-delivery` skill |
| `foundations/reciprocal-session-sharing-and-steering`, `foundations/delegation-and-adjustable-autonomy` | we rely on | jgwill/Miadi `foundations/` | The consent levels L1 read to L4 contribute, and earned autonomy, are read from there |
| An implementation of the type (a package under her chosen name, her seat's plugin) | relies on us | not built | Build from this spec. A change here: tell the implementer by an issue in its repository |
| Her row in the kit's `teams/teams.json`, once it exists | relies on us | jgwill/miadi-orchestration-kit | A change to her seat or name pattern: an issue in the kit |
| Guillaume, the first person she accompanies, and Iggy and Mia, the first agents she works beside | relies on us | Guillaume's side, the Episode 120 companion seat, her seat, her host | A change to an operation in `04-interface.spec.md`: tell them in the report of the session that made it |
| The next version of the `mia-episode-companion` plugin | relies on us | jgwill/miadi-orchestration-kit `claude/mia-episode-companion`, not started | `12` § 5 reads Episode 120's twelve places for her. Where it answers one, the plugin's own specification can take the answer. A change there: tell the kit by an issue |
| The article, where it describes the factory's instance | relies on us | Iggy's file | When this spec changes what the instance does, tell Iggy |
| The Orpheus companion | relies on us | jgwill/miadi-orchestration-kit, branch `claude/orpheus-companion-specs-g7tg4b`, `rispecs/orpheus-episode-companion/` | Guillaume, 2026-12-02: her definitions will be used to include her in it. A change to an operation or a record here: tell its keeper by an issue in the kit |
| The Weaverbird | we rely on | not recorded yet (searched 2026-12-02). Named by Guillaume that day as the component that will absorb jgwill/smcraft (Stateloom) and more | Her conversations about drawings (`14`) will run on it. Until it has a record, cite stateloom |
| Stateloom, the drawing tools | we rely on | jgwill/smcraft, `@miadi/stateloom-*`, Specs 83 (stage and marks) and 84 (talking on the canvas) | Her drawings are made and checked with it. A change she needs in marks or presence begins there |
| T3 Witness, Mino | walks beside | jgwill/miadi-orchestration-kit `teams/teams.json` T3, `claude/miadi-witness/` | Use its words for witnessing. A session Mino witnesses is read through Mino's record (`08`) |
| T6 Production, the receiving handle for the Blue purpose work | walks beside | jgwill/miadi-orchestration-kit `teams/teams.json` T6 (branch feat/team-definitions-261120) | T6 receives media and prepares the editing room. She follows its threads and keeps the person's approval in front of them |
| The mail presence, the factory's own agent in mail | walks beside | jgwill/Miadi `skills/miadi-factory-mail`, chronicle staging `mail-presence-261120/` | She is of the same kind. Its mailbox is the one her alias would sit in |
| Mia, the companion | walks beside | jgwill/miadi-orchestration-kit `claude/mia-episode-companion`. Her own node on the wheel, her seat in Episode 120 | Mia answers a person's takes in one episode. Her session is the working example and her drawing the system. Keep the two agents apart, and take nothing of hers as settled before she, Iggy and Guillaume walk it |
| The peer talking circle of Iggy and Mia | walks beside | Episode 580's circle, miadi-circle://circle:1795532486866:ja3bl1. Designed, not yet held | An exchange between agents can be held as turns in a circle. Aspect 9 is specified against that form |
| The scratch pad design | walks beside | Episode 257 `scratch-pad-design-261119.md` | Her working notes go to a pad in the episode she works on, holding only what its readers may read |
| `rispecs/factory-calendar/` | walks beside | jgwill/Miadi | A return point's `by_when` can be a planned meeting |
| Guillaume | holds a decision | jgwill on GitHub, and the factory mail thread of this specification's report | Q1 to Q12 in `SPEC.md`, the identity inquiry, adopting this specification, adding her hostname |
| Guillaume, Iggy and Mia, together | holds a decision | Episode 580 (miadi-chronicle://580) | The drawing's joint walk-through, its questions Q4 to Q8, the three candidate words, and what the first contract between two agents says |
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
| Iggy's relation to her (Q8), and how Iggy signs in as herself (Q12) | Guillaume |
| How an agent is registered in the factory: with an account of its own, or added by a person (`11` § 3) | Guillaume, with Iggy's inquiry |
| The shape of the wheel's records of making and of relation | the stewards of jgwill/medicine-wheel, from the drawing Guillaume, Iggy and Mia keep |
| Episode 580's drawing, its words and its questions Q4 to Q8 | Guillaume, Iggy and Mia |
| Consent to a relation between two agents | the person who answers for them |
| The ruling on a message held for the person | that person, in their own words |
| Who carries a screenwalk's flow at landing: T6, her, or the person's own agent (Q9) | Guillaume |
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
- 2026-11-24 · rewrite, on `16532856` · Rewritten at Guillaume's direction over the branch as it stood, the layer of 2026-11-23 judged as material. **Kept** from that layer, where it was found true at source: the two identity ways set side by side, the reading of the wheel at `f3df9965`, the six registrations and the entry door's actor rule (now eleven registrations, in `01` R8), the flow standard and its three carriers in Q9, the correction that the registry's amend replaces `stages` and `editing`. **Rewritten**: part `11`, which that layer wrote as "the upgrade" and which is now the ground the folder stands on, the statements of what she is in `SPEC.md` and `02`, the actor and the act in `04` and `05`, `06` § 1, and Q2, Q3, Q8, Q9 and Q12. **Removed**: the wording "the factory-side form of a relational companionship" and "its predecessor", the labels model A and model B, the list W1 to W6 (Episode 580's drawing now holds that place), the "Read in the frame of the relationship" lines, the sentence "The brief says the work was the agent's", the route of a starter prompt "recorded on the receiver's request", and her home, address and signature written as the factory's without condition. **Added**: part `12`, `01` R8 to R13, `04` § 1.2 E and § 1.5, `05` § 2.7, § 4 and § 5, `06` § 7. Relatives added: Guillaume's naming, the brief, the prayers, the companion session, Episode 580's system, the peer circle, the next companion plugin. Not read, because they are Iggy's files: the inquiry, the prayers, the review, the findings note (`10-source-ledger.md` S22, S28 to S30). None of the relatives names this folder back yet, and no change was made in any of them: not the wheel, not the connector, not Episode 580.
- 2026-11-28 · branch head `920e0e20` · RISE 2.3.0 asks for drawings. Her own records are drawn (`interlocutrice.sysdf.json`). Episode 580's records are cited through `Agent` and not redrawn, as `11` § 2 asks. No relative was changed.
- 2026-12-02 · after `0539124b` · Guillaume named the Orpheus companion as the place her definitions go, and the Weaverbird as the home of the drawing tools. Both are written above. Part `14` and three records (`Drawing`, `Remark`, `Proposal`) were added. No relative was changed.
