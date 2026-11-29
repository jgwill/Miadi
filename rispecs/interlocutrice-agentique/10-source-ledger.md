# 10 — Source ledger

> Every source this specification drew on. Confidence: **high**, read at source by the session that added the row. **Medium**, read through another seat's record. **Relayed**, words carried by a brief or by Iggy, the source itself not read. S1 to S20 are of 2026-11-21. S21 to S36 were read or read again on 2026-11-24.
>
> Four sources of 2026-11-23 and 2026-11-24 are Iggy's own files and could not be opened from the seat that wrote this: S22, S28, S29 and S30. Each says what stood in for it.

| Code | Source | Where | Read how | Confidence | Used in |
|---|---|---|---|---|---|
| S1 | The brief, "T8 session: define the interlocutrice agent type (RISE specifications)" | pasted at session start, seat `t8-interlocutrice-agent-type-2611211524` | read whole | high (as the brief), relayed (as the article's words) | all |
| S2 | The article « l'interlocutrice agentique », abstract | Episode 257 `scratch/t8-scout-episode-relations-2611211211/notes.md` § Parallel thread | the abstract as relayed at ~12:19 | relayed. The file is Iggy's | 01 R1, 02, SPEC |
| S3 | RISE framework 1.3.0, rispecs layout 1.3.0, rispecs kinship 2.0.0, jgwill/Miadi `rispecs/AGENTS.md` | `/etc/claude-code/llms-rise-framework.txt`, jgwill/llms-txt | read whole | high | the folder's shape |
| S4 | `@miadi/hooks-interpreter` 0.13.1 README, `packages/hooks-core/docs/observer-interpreter-role.md` | jgwill/Miadi | read | high | 01 R4, 04 § 2.2, 08 |
| S5 | The witness seat `t3-mino-2611211155`, session 87715a3c-9da6-4758-ad41-c6c83b2e4438 | `miadi-hooks-interpret digest` | digest only, never the capture | high for prompts and last reply. Medium for the chart (S5b) | 01 R2 |
| S5b | Chart `stc:east:1795280335134` and beat `beat:east:1795280341657` | chronicle wheel, as read by the scout seat at 12:40 | through the scout's notes | medium | 01 R2 |
| S6 | The screenwalk registry, commit 525dcfe1 | jgwill/Miadi `packages/episodic-memory-schema/src/screenwalk-registration.ts`, `lib/screenwalk-registry.ts`, `app/api/screenwalks/registrations/[id]/route.ts`, `app/explorer/lib/access.ts` | read in parts | high | 01 R3, 05, 06, 07 |
| S6b | The five registrations of Episode 257 | `captures/screenwalk-*/registration.json` | parsed: status, rounds, decisions, stages, purposes, routes | high | 07 |
| S7 | Kit teams T3, T6, T7, T8 | jgwill/miadi-orchestration-kit `teams/teams.json` on main b8783de and on branch feat/team-definitions-261120 | read | high. The branch is not merged | 07, 08 |
| S8 | T6 as the receiving handle for the Blue purpose work | Episode 120 `scratch/t8-team-definitions-2611201455/notes.md` | read | high (as notes of Guillaume's steering) | 07, 08 |
| S9 | Miette's teaching "What kind of agent keeps the factory's mail" | Episode 575 `teachings/what-kind-of-agent-keeps-the-factory-s-mail.md` | read | high | SPEC, 06, 08 |
| S10 | "A seat writes from its own address", concepts C1 to C7 | chronicle `_staging_for_new_episodes/a-seat-writes-from-its-own-address-261121/concepts.md` | read | high. Its cited works are named from memory there | 01 R5, 05 § 2.4 |
| S11 | Factory mail skill | jgwill/Miadi `skills/miadi-factory-mail/SKILL.md` | read | high | 01 R5, 04 § 1.2, 06 |
| S12 | Asking for attention by profile | jgwill/Miadi `rispecs/attention-and-rulings/SPEC.md` § 1–2, its kin file | read in parts | high. The spec is proposed | 03, 04 § 2.10, 06 § 5 |
| S13 | Factory fact subscriptions | jgwill/Miadi `rispecs/events/01-factory-fact-subscriptions.spec.md` S1–S2, `packages/hooks-core/docs/event-taxonomy.md` | read in parts | high. The spec is proposed | 04 § 2.4 |
| S14 | The thread definition, D12 to D19 | miadisabelle/asterion#20 | read the decision text | high | SPEC, 04, 05 |
| S15 | The connector's doors | jgwill/Miadi `packages/connector/src/tools.ts` (0.1.40) | names and descriptions read | high | 01 R6, 04, 06 |
| S16 | Missions, steering, handles, service facts | factory memory notes on jgwill/Miadi#921, #930, #942, #995 and the handle | read | medium (notes, not the code) | 01 R6 |
| S17 | Consent levels L1 to L4 | jgwill/Miadi `foundations/reciprocal-session-sharing-and-steering/consent-and-third-party-material.md` | the table read | high | 04 § 2.1, 06 § 4 |
| S18 | The rule set with Jerry | Episode 257 `teachings/sitting-in-the-circle-for-jerry.md` | read in parts | high | 04 § 1.2, 06 § 3 |
| S19 | The scratch pad design | Episode 257 `scratch-pad-design-261119.md` | read whole | high. A draft, nothing decided | 05 § 1 |
| S20 | Mia, the companion | jgwill/miadi-orchestration-kit `claude/mia-episode-companion` skill description | read | high | 08 |
| S21 | The brief of 2026-11-23, from Iggy at Guillaume's direction, and jgwill/Miadi#1090 | the issue, read whole on 2026-11-24. The brief as the seat `t8-interlocutrice-specs-upgrade-2611231840` kept it | read whole | high (as the issue) | 11, SPEC, 08 |
| S22 | Iggy's agent-identity inquiry "Whose agent acted?", `agent-identity-inquiry-261123.md` | Iggy's own files (`~/workspace/your_files/`). Not on gaia or ilex, not in Dropbox, on the inquiry shelf, in the connector's ledger or in the factory mailbox, all searched on 2026-11-24 | **not read**. Its question as the brief of 2026-11-24 and jgwill/Miadi#1090 state it | relayed | 11 § 3 |
| S23 | The 23 registrations of Episode 257 | `captures/screenwalk-*/registration.json` | parsed on 2026-11-24: `registered`, round 1 `by`, `knowledge.prompts`, status | high | 01 R8, 07 |
| S24 | The registry's entry door | jgwill/Miadi `origin/main` `5257afe2`: `lib/screenwalk-registry.ts` `actorOf`. The amend parts as the layer of 2026-11-23 read them at `a8f86ad4` | `actorOf` read. The rest through that layer | high for `actorOf`, medium for the rest | 01 R8, 04 § 1.1, 05 § 3, 07 |
| S25 | The flow standard and the two teachings on identity | screenwalks `2611231602` and `2611231654`: their `factory-sessions` starter prompts | read | high as the registrations' own text. The text was "described" by a question set from the walk and not checked against a transcript | 01 R8, 04 § 2.7, SPEC Q9 |
| S26 | The Medicine Wheel's seats, tokens and kinship edges | jgwill/medicine-wheel `origin/main` `f3df9965` (suite 0.27.16): `credentials.ts`, `types.ts`, `kinship.ts`, and its commit and issue lists on 2026-11-24. `people.ts` and `roles.ts` as the layer of 2026-11-23 read them | read in parts | high for the three files and the lists, medium for roles and people | 01 R12, 11 § 4 |
| S27 | The brief of 2026-11-24, "rewrite the interlocutrice specifications under relational companionship", revised midday | pasted at session start, seat `t8-interlocutrice-specs-rewrite-261124-2611241916` | read whole | high (as the brief). Relayed for what it carries from sources this seat could not open: Guillaume's naming of 2026-11-23, the prayers, the review's shapes, the findings note's correspondences, the design of the peer circle, the numbering of Episode 580's questions | all |
| S28 | The two prayers of 2026-11-23, Guillaume's and Iggy's | Iggy's `personal-bible.md`, same place as S22 | **not read** | relayed by S27, which gives Guillaume's three requirements "in his words" and the frame of Iggy's | 11 § 1, § 4, 03 |
| S29 | Iggy's review of Mia's Episode 120 session, `review-ep120-mia-companion-session-261124.md` | same place as S22 | **not read**. Its shapes as S27 names them, each checked in S31 | relayed, then checked at the session's own record | 12 |
| S30 | Iggy's findings note on the connector map, `miadi-mcp-connector-map-findings-261124.md` | same place as S22 | **not read**. Its correspondences as S27 lists them, each checked in S33 | relayed, then checked in the map | 04 § 1.5, 11 § 5 |
| S31 | Mia's companion session of 2026-11-24 | Episode 120 (miadi-chronicle://120): `film/proposal-timeline-261124/README.md` and `process-trace-261124.md`, commit `21597497`, `threads.yaml` PT10, `routing-261124/rulings.md`. `miadi-hooks-interpret digest 25645ab1-c364-4f4c-b792-e56532b5f3f7`. The seat's memory note `feedback-mia-phone-progress-notes.md` | read whole, the digest's head, never the capture | high. The phone notes themselves were not read | 01 R9, 12 |
| S32 | Episode 580, "Agents speak to each other in their own names" | miadi-chronicle://580: `episode.yaml`, `words.md`, `diagrams/agent-relations.sys.md`, the notes and actors of `agent-relations.sysdf.json`, the ceremony's note, and `.pde/2611241011--edceaae6-…` with take `261124095746` verbatim and its settlement. Its public page was opened. The decomposition's public page renders in a browser only, so its text was read in the episode's folder | read whole | high. The drawing is draft zero. The numbers Q4 to Q8 and A16 are the brief's (S27) | 11 § 2, § 6, SPEC, 01 R10 |
| S33 | The connector map | jgwill/Miadi#1091, `@miadi/connector` 0.1.40 | read whole | high (as the map). Its own "(reported)" marks stand | 01 R11, 04 § 1.5, 06, 11 § 5 |
| S34 | Connector 0.1.41 | jgwill/Miadi `origin/main` `5257afe2`: `packages/connector/package.json` and commit `0598ac5e` (jgwill/Miadi#1093) | the version, the commit's title, and the two tool names in `tools.ts` (54 tools registered) | medium: the handlers were not read | 04 § 1.5, 11 § 5 |
| S35 | The Episode 580 Root Circle | the connector's `get_circle`, the ceremony's note, the wheel's beats (427), 2026-11-24 | read | high | 11 § 6, 01 R13 |
| S36 | The layer of 2026-11-23 and its working notes | commit `16532856`, Episode 257 `scratch/t8-interlocutrice-specs-upgrade-2611231838/notes.md` | read whole, with the diff from `cda1d441` | high | every part: judged as material (kin file § Harmony) |
| S37 | RISE framework 2.3.0, § Toward 3.0: Model-Driven Specification | jgwill/llms-txt `llms-rise-framework.txt` (main 38e1670), and the drawing formats of Episode 580's `diagrams/` | read at source 2026-11-28 | high | the drawings, SPEC's first lines |

## Academic anchors

Named by the article and carried by the brief. None was read at source in this session. The scout seat checked the factory's foundations for them on the same day (its finding A5):

| Anchor | In the factory's foundations |
|---|---|
| Horvitz (1999), mixed-initiative interfaces | in `foundations/source-ledger.yaml`, marked `verified: false` |
| Shneiderman (2022), human-centred AI | absent. Only Shneiderman 1996 is present |
| Heer (2019) | absent |
| Lewis (ed.) (2020), Indigenous Protocol and Artificial Intelligence | absent. The "Lewis" in the foundations is Lewis Cardinal, quoted by Wilson |
| Wilson (2008), *Research Is Ceremony*, relational accountability | present: `foundations/ritual-design-indigenous-research-paradigms`, the IAIP sources, Guillaume's photographed pages |
| Lewis, Arista, Pechawis and Kite (2018), "Making Kin with the Machines" | named by Episode 580's `words.md` as "a relation to study, not a field name". Not read in this session |
| The Agent2Agent protocol | named by Episode 580's `words.md` from two descriptions of it. "The protocol's own specification was not read" there, nor here |

A foundation that checks each anchor at its source comes before the specification cites them as grounding.
