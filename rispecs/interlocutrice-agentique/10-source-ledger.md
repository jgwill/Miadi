# 10 — Source ledger

> Every source this specification drew on. Confidence: **high**, read at source in this session. **Medium**, read through another seat's record. **Relayed**, words carried by the brief or by Iggy, the source itself not read.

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
| S21 | The brief of 2026-11-23, from Iggy at Guillaume's direction, and jgwill/Miadi#1090 | pasted at session start, seat `t8-interlocutrice-specs-upgrade-2611231840`, and the issue | read whole | high (as the brief), relayed (as Guillaume's naming of the relational companionship) | 11, SPEC, 02, 08 |
| S22 | Iggy's agent-identity inquiry, `agent-identity-inquiry-261123.md` | Iggy's file | not read. Its substance as #1090 summarises it | relayed | 11 § 2 |
| S23 | The eighteen registrations of Episode 257, six of them of 2026-11-23 | `captures/screenwalk-*/registration.json` | parsed: `registered`, `rounds[].by`, `knowledge.prompts`, `names[].by`, `relations[].by` | high | 11 § 4, § 5, 07 |
| S24 | The registry's entry door and amend | jgwill/Miadi `a8f86ad4` (#1084): `app/api/screenwalks/registrations/route.ts`, `[id]/route.ts`, `lib/screenwalk-registry.ts` `actorOf`, `screenwalk-registration.ts` `AMEND_PARTS` | read in parts | high | 11 § 4, 05 § 3, 07 |
| S25 | The flow standard | screenwalk `2611231602`: its `factory-sessions` starter prompts and its round 1 description | read | high (as the walk's own words, questioned by Gemini Ask, not checked against a transcript) | 11 § 5, 04 § 2.7 |
| S26 | The Medicine Wheel's seats, roles, tokens and kinship edges | jgwill/medicine-wheel `origin/main` `f3df996` (suite 0.27.16): `src/community-identity/src/people.ts`, `roles.ts`, `credentials.ts`, `src/ontology-core/src/types.ts`, `kinship.ts` | read in parts | high | 11 § 3 |

## Academic anchors

Named by the article and carried by the brief. None was read at source in this session. The scout seat checked the factory's foundations for them on the same day (its finding A5):

| Anchor | In the factory's foundations |
|---|---|
| Horvitz (1999), mixed-initiative interfaces | in `foundations/source-ledger.yaml`, marked `verified: false` |
| Shneiderman (2022), human-centred AI | absent. Only Shneiderman 1996 is present |
| Heer (2019) | absent |
| Lewis (ed.) (2020), Indigenous Protocol and Artificial Intelligence | absent. The "Lewis" in the foundations is Lewis Cardinal, quoted by Wilson |
| Wilson (2008), *Research Is Ceremony*, relational accountability | present: `foundations/ritual-design-indigenous-research-paradigms`, the IAIP sources, Guillaume's photographed pages |

A foundation that checks each anchor at its source comes before the specification cites them as grounding.
