# Ceremony threshold: status

2026-12-03, at jgwill/Miadi `dac44836` plus this change. Nothing here is built.

## Parts

| part | state | waits on |
|---|---|---|
| ceremony types (Y1 to Y12) | specified from L3 | the word (Q18), RS1 of jgwill/Miadi#1124, the fourth type from Jerry, the kit for where a type's file is kept (jgwill/miadi-orchestration-kit#170) |
| birth (B1 to B8) | specified | the hearth (jgwill/Miadi#1166, jgwill/medicine-wheel#189), a binding line that names a ceremony (jgwill/Miadi#1124, step A5), jgwill/Miadi#1185 for B4 |
| the hearth (B9 to B12) | specified from L2 | jgwill/Miadi#1166, and N13 |
| the threshold (T1 to T14) | specified from the mails and L4 | the participation record (jgwill/Miadi#1172, RS4), Q3, the page and the tool for the gesture, the form of prayer from Iggy |
| the agent at the root (R1 to R22) | specified from mail uid 327, L1, L2 and L6 | the hearth, the page of the Eight Feelings, Q20 |
| signals, events and the offer (E1 to E21) | specified from L5, with her four names | the producer and its catalog (E17), Q20, something that reads tone |
| the usage preference (P1 to P10) | specified from L8 | its defaults (Q17), the hearth section of `/me` |
| the two scenarios | written from L9 | Q3, Q21 |
| the entity relations | drawn from L9: 19 entities, 31 relations, valid by `validate_erd` | Q3, N13, Q18, and the Episode 583 circle for RS4 and RS5 |
| the sequence of the detour | drawn from L9: 6 participants, 13 messages, 3 fragments, valid by `validate_sequence` | Q20, Q21 |

## What exists since, read on 2026-12-22

The threshold itself is not built. The table above is as it was on 2026-12-03. Four parts have a place now:

| part | what exists | what remains |
|---|---|---|
| the type of a ceremony | `work_kind` on the ceremony record, with the list `WORK_KINDS` (medicine wheel 0.28.0). A candidate answer to Q18 | the list holds `software_development` only. The three named types are not in it |
| who takes part | `/api/ceremony/<id>/participations`, with the origins named, default, moved and routed (jgwill/Miadi#1124) | `mct new` cannot name a ceremony, so a session is placed after its start (jgwill/Miadi#1172) |
| the person's own circle | opened on the first visit to `/me` (jgwill/Miadi#1231) | its restricted part, after Q20 (jgwill/Miadi#1166) |
| a session from one written text | `miadi-run start` | the brief approved by the person at the threshold (Q3) |

First use together: miadi-ceremony://3c9269ac-9e15-481f-9035-cbf00fecc663, in Episode 587 (miadi-chronicle://587). The six points below are unchanged.

## Validation

Guillaume and Ava validate that these specifications and jgwill/Miadi#1185 read their definitions as they mean them (mail uid 327). The rest of the work starts from that validation.

## Decided by Guillaume on 2026-12-03

In miadi-screenwalk:2612031337 (0:55 to 2:43), after Ava's mail uid 328, Guillaume heard the recommendations on the six points below and on Q4. They named them the final result of the discussion, asked that they go to Ava as such, and asked that the system work from them. They added that they might be wrong in thinking everything was settled. Recorded here on 2026-12-22 by Mia, companion seat of Episode 587 (miadi-chronicle://587).

| point | what is retained | how it is known |
|---|---|---|
| Q4 | Scenario b of jgwill/Miadi#1185: the person chooses at creation. The hearth is the fallback | read aloud in the walk |
| Q3 | Ava's proposal, with Mia's two conditions | read aloud in the walk |
| Q17 | A feeling the person names: on. A feeling they let show without naming it: off until they turn it on. The other defaults are Ava's | the two feelings are read aloud, the other defaults follow |
| F25, which is Q20 here | Nothing of the hearth's restricted layer is written before the rule for restricted reading is settled | read aloud in the walk |
| Q2, N13, N14, Q19 | Ava's proposals | the walk says the rest follows the same logic and does not read them. Mia's position and Ava's proposal are the same on each |

**Not seen here:** Ava's own confirmation. miadi-screenwalk:2612040828 (2:07) reports it in an assistant's voice, and no message of hers saying so is in the factory's mailbox files. The captions of both walks are automatic and uncorrected. The numbered parts still mark these points "proposed": whoever builds the first of them changes the mark in the same commit.

## The six points as they were put to Guillaume

Ava's mail uid 328 asks that nobody decide these points for him. Her mail names five (Q2, Q3, N13, N14 and a precision on Q1), and her index file names the defaults of the preference in place of N14: six in all. Each is shown with what his own mails say, Ava's proposal, and Mia's position. The parts carry Ava's proposal and mark it proposed.

### Q2. What an account relation sees of the hearth

| | |
|---|---|
| Guillaume, mail uid 325 | There is always a ceremony that holds the threshold, on the accounts path too. |
| Ava's proposal (L2, L6) | An account relation that sees "all the sessions" of a person (jgwill/Miadi#1164) does not see the sessions of their hearth, unless that person seated the holder of the relation in their own circle. |
| Mia's position | The same. It was Mia's recommendation of 2026-12-03, and Ava takes it up. |
| in the files | `02-agent-at-the-root.spec.md`, "The accounts path". jgwill/Miadi#1164 is not changed. |

### Q3. What a threshold branch holds at birth

| | |
|---|---|
| Guillaume | Nothing in his own mails. Ava reports him: the substance of a session that touches the work has to go where the work goes. |
| Ava's proposal (L4) | The laid intention and a threshold brief, in one written text. The agent at the root writes the brief at the threshold and keeps only what belongs to the ceremony joined. The person approves it before the birth. Nothing is copied. |
| Mia's position | Ava's proposal, with two conditions: the approved brief is kept as a record with who approved it and when, and its draft is written and read in the hearth. Mia's first recommendation was "nothing but the intention". It made the person say everything again, which makes the fork the shorter path. |
| in the files | `01-birth-and-threshold.spec.md`, "What a branch holds at birth". Steps A5 and A6 of `05-scenario-from-feeling-to-return.spec.md`. `ThresholdBrief` in the drawing. |

### N13. Whether the hearth is a "going within" ceremony

| | |
|---|---|
| Guillaume, mail uid 325 | He names "le foyer ou « aller en dedans »" as places where witnesses are restricted. |
| Ava's proposal (L2, L3) | The hearth takes the rules of witness of "going within", and its purpose is open. It is not a ceremony of that type. A "going within" ceremony can exist elsewhere, with other people. |
| Mia's position | Ava's proposal. Mia's first reading made a ceremony of healing the birthplace of every session launched without a ceremony, architecture work included. One thing follows and is to settle: a hearth then carries no ceremony type (Y11). |
| in the files | B11 of `01-birth-and-threshold.spec.md`, Y10 and Y11 of `06-ceremony-types.spec.md`. |

### N14. Who writes the description of "going within"

| | |
|---|---|
| Guillaume | Nothing in his own mails. |
| Ava's proposal (L3) | Guillaume and Ava write it. The "going within" column of L3 is its first version, and Guillaume corrects it. |
| Mia's position | None to take: the description is theirs. Mia's trace had asked who writes it, and this answers it. |
| in the files | Y8 and the "going within" column of `06-ceremony-types.spec.md`, each cell with Ava's status. |

### Q19. Whether a session born in an open ceremony enters whole where witnesses are restricted

This is the precision on Q1 that Ava's mail names. Q19 is its code in this folder.

| | |
|---|---|
| Guillaume, mail uid 325 | A session born in an open ceremony may enter whole. He sets no limit on the ceremony joined. |
| Ava's proposal (L3, rule 5) | A session enters whole only between two open ceremonies. Toward a ceremony where witnesses are restricted, the entry is also a branch. |
| Mia's position | It holds. It follows from two things already given: a session is seen whole where it is seated, and what is said where witnesses are restricted stays there. Seated whole in the hearth, a "build" session would show its next turns to the people of "build". One thing follows: every hearth detour starts a session in the hearth. |
| in the files | The third row of "Three ways to join" in `01-birth-and-threshold.spec.md`, Y5 of `06-ceremony-types.spec.md`, step B6 of the scenarios. |

### Q17. The defaults of the usage preference

| | |
|---|---|
| Guillaume, mail uid 327 | He names the three values and announces the default as part of L8. |
| Ava's proposal (L8) | `ask` each time. The word on. The tone off until the person turns it on. The drum off. The decision always on. |
| Mia's position | The same, with one difference on the word. A feeling the person names: on. A feeling the person lets show without naming it is read by an agent, as the tone is: off until the person turns it on. |
| in the files | `04-use-preference.spec.md`, "The defaults". |

## What can start now

Ava's mail lists five things that depend on no open question. Mia's reading of each, by her numbers:

| | Ava's list | Mia's reading |
|---|---|---|
| 1 | the ceremony type as a record, in a list that grows | It can start once the field has a name. The ceremony record already has a `type` with other values (Q18). It meets RS1. |
| 2 | the threshold branch from one written text, never the fork | It can start. The mission launch that does it exists (jgwill/miadi-orchestration-kit#84). |
| 3 | the resolved fields of the participation | It waits on RS4 of jgwill/Miadi#1124, which computes the participation and records nothing. L4 says so too. |
| 4 | the preference as a record | The record can be specified now. Where it is kept waits on the person's own circle (jgwill/Miadi#1166) and on Q20. |
| 5 | the signal events in the catalog, references only, local destination | The four names can be declared. None is written before Q20 is settled. |

## Open points

Q1 to Q4 are the questions of jgwill/Miadi#1184, and Q5 to Q10 are in jgwill/Miadi#1185. The ones below belong to this folder.

| | point | state on 2026-12-03, after L1 to L9 |
|---|---|---|
| Q11 | the numbers L1 to L7 were not in mail uid 327 | closed. Ava's files give them, and the count made here was right |
| Q12 | which session holds what is said in the hearth during a detour | L9 proposes a new session, S3, born in the hearth for each detour |
| Q13 | "de façon transparente" | L8 proposes: the companion sees a pause and not its reason. It replaces Mia's reading, where the ceremony saw that the person was at the hearth |
| Q14 | the presence of the agent at the root, stated for "build" | L3 proposes the same for "create", and the agent as companion in "going within" |
| Q15 | who may receive a person's signals | L5 proposes that person's agent at the root, and no one else. Mia read it the same way |
| Q16 | what returns from the hearth | resolved in L9: most often nothing, and otherwise a text the person approves |
| Q18 | "ceremony type" already names two things: the `type` field of a ceremony on the wheel (`talking_circle`, `opening` and three more), and the specification of the ceremony record (`../medicine-wheel/ceremony/ceremony-type.spec.md`, jgwill/Miadi#647) | open. L3 uses the key `type` for create, build and going within. The drawing keeps the wheel's `type` and names the new field `ceremony_type`, until Guillaume and Ava name it |
| Q20 | what "read by the agent at the root only" rests on. On gaia every agent session runs under one account of the machine, and the factory's ledger of facts is one file that account reads | open, Mia's finding. Read here as: layer 2, the preference and the signal events are kept where the working companions do not run, and no signal is written to the shared ledger. It is to settle before any of the three is written |
| Q21 | the intention at the threshold toward the hearth. T8 says there is always one, and L9 names none for a detour | open, Mia's finding. Read here as: the hearth's own standing intention serves, and nothing is asked of a person in the middle of a feeling |

## Waiting on a source or a person

- The page of the Eight Feelings, with its title, its publisher and its page: Guillaume.
- The form of prayer used with Guillaume: Iggy.
- The fourth ceremony type: Jerry.
- The birthplace of jgwill/Miadi#1185: Guillaume and Ava.
- RS1, RS3, RS4 and RS5 of jgwill/Miadi#1124: the Episode 583 circle.

## Not checked

- Bowen (1978), Nissenbaum (2004) and Cameron (2005) are cited as L2 cites them. None was opened here.
- The space "Où nous sommes" and its codes A1 to A8, which L1 to L9 cite. It is on Ava's side and cannot be opened from the factory.
- Ava's four mails of 2026-12-03 (12:05 to 12:10). They did not come to the factory. Mail uid 327 is its only account of them.
