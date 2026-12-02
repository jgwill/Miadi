# STATUS

> The Return. What exists, what is not built. Written 2026-11-21 at origin/main `525dcfe1`, committed 2026-11-23 as `cda1d441` (jgwill/Miadi#1090), a first layer of the teachings added the same day as `16532856`. Rewritten 2026-11-24 and checked that day against jgwill/Miadi origin/main `5257afe2`, jgwill/medicine-wheel origin/main `f3df9965` and Episode 580 as drawn.

**State: 📋 Specified, rewritten 2026-11-24 on the ground of `11`. Nothing of her is built.** No agent, package, plugin, seat, alias, hostname or wheel node exists for her. No existing agent or package was changed by this specification. The wheel, the connector and Episode 580's drawing were read and not touched.

## What exists that she will call

| Piece | State | Where |
|---|---|---|
| Session summaries | built | `@miadi/hooks-interpreter` 0.13.1 (`digest`, `session`, `aspects`) |
| Steering a running agent within a grant | built | `@miadi/connector` `request_session_steer` (jgwill/Miadi#930, #942) |
| A completion proposed by an agent and decided by a person | built, as a request | `@miadi/connector` `propose_session_completion`, `mission_status` |
| Decision cards for requests that exist | built | `@miadi/connector` `show_decisions` |
| Ledger records in the caller's name, with a claim category, tied to an episode by its address | built | `@miadi/connector` `append_observation`, `open_inquiry`, `propose_narrative_beat`, `record_evaluation`, read by `get_evidence` (jgwill/Miadi#1091) |
| One address for one episode, and comments on an episode | built 2026-11-23, code not read here | `@miadi/connector` 0.1.41 (jgwill/Miadi#1093) |
| Screenwalk registration, purpose lists, routes, the approval step from the page | built, in production since 2026-11-21 | jgwill/Miadi#1072 |
| The registry's entry door: a whole registration as data, amended part by part, `stages` and `editing` among the parts | built 2026-11-22 | jgwill/Miadi#1084 |
| A seat held by software on the wheel: an `agent` node with a role and a token of its own | built | `@medicine-wheel/community-identity`, `ontology-core` 0.17.0 and later (jgwill/medicine-wheel#152) |
| A talking circle where an agent with a token of its own speaks its own turns | built | the chronicle wheel. Episode 580's Root Circle is open |
| A seat's own mail alias, a Message-ID naming the asking session | built. The first alias (`mino@`) did not yet send as itself on 2026-11-21 | `skills/miadi-factory-mail` (jgwill/Miadi#1070) |
| Receptions, `mail.received` facts | built | `packages/receptions` 0.1.0 (not on npm, checked 2026-11-21), the `miadi-mail-events` service |
| Threads with `seat` keepers and six states | decided (miadisabelle/asterion#20). A mapper for `seat` threads is not built | miadisabelle/asterion, miadisabelle/workspace `.mino/threads/` |
| Participant consent for a person in a video | built | `@miadi/connector` `request_participant_consent` |
| The system of agents' relations and messages | drawn, draft zero, ruled on by nobody | Episode 580 (miadi-chronicle://580) `diagrams/` |
| Asks to a profile | proposed | `rispecs/attention-and-rulings/` (jgwill/Miadi#1067) |
| Fact subscriptions for people | proposed | `rispecs/events/01-factory-fact-subscriptions.spec.md` |

## What is not built

1. Her records (`05-records.spec.md`) and her home.
2. Her thirteen operations (`04-interface.spec.md`), and their offer as connector tools.
3. Her seat, its plugin and its primer, and what brings her seat back after a restart (`12` § 5, X2).
4. Her identity: how she is registered, who made her, who answers for her (Q3), her address (Q4), her subdomain and its sign-in (Q10). A credential of Iggy's own (Q12). All wait on the identity inquiry (`11` § 3).
5. On the Medicine Wheel: the record of who made an agent and who answers for it, the relation between two agents with its contract and its states, and a message's passage (`11` § 4). No issue for it is open in jgwill/medicine-wheel on 2026-11-24. Upstream work, which Mia carries in her own session. Her identity is not built before it.
6. A door for agents that checks a relation and its contract before it delivers (Episode 580).
7. In the connector: a record that says an agent acted, and for whom. A `consent_boundary` that something enforces (jgwill/Miadi#1091 F4, F3).
8. In the screenwalk registry: a place for where a starter prompt was sent, and an entry that keeps both the signed-in identity and the agent's part (`07`).
9. A door that raises a decision with options when no door owns it. The connector's `show_decisions` shows existing requests only (`04` § 2.10).
10. A way for a choice made in an artefact to come back to the agent who placed the options (`12` § 5, X7).
11. A home and a shape for consent records outside the participant-consent door, and for a person's ruling on a held message (Q11).
12. The completion facts `mission.completion.proposed` and `mission.completion.decided` in `@miadi/hooks-core`.
13. A door check for a first mail to a person. Today it is a rule of the mail skill only (`06` § 6).
14. Whether a writer token can write a beat in another's name: to confirm (`06` § 6).
15. One act that lands several beats on a thread together (`12` § 5, X12).
16. A foundation checking the article's academic anchors at their source (`10-source-ledger.md`).

## What this rewrite originated, offered for ruling

The rewrite applies to itself the shape of `12` § 2. Each item below is the rewriting session's own design, not Guillaume's and not Iggy's. None has been ruled on. Codes start with I, for something this rewrite invented.

| Code | What | Where |
|---|---|---|
| I1 | File `11` keeps its name, given at birth, and is rewritten from "the upgrade" into the ground of the folder. A new part, `12`, holds the working shapes | `README.md` |
| I2 | Every answer carries `originated` and `not_done`. `list_watch` and `report` give the state in three lists with codes | `04` § 1.3, § 2.6, § 2.12 |
| I3 | `prepare_decision` takes where the options are placed, the keeping gesture, what stays untouched and how the choice is read | `04` § 2.10 |
| I4 | Segmentation held beside "return points, not a stream": a segment reports and blocks nothing, a decision keeps one return point | `12` § 4 |
| I5 | How a consent level (L1 to L4) and a message's kind relate | `11` § 2 |
| I6 | A fifth way in, from another agent, and `message_agent` taking the drawing's four kinds, with a relay carried by any of them | `04` § 1.2 E, § 2.3 |
| I7 | A person's standing words as a record in her home | `05` § 2.7 |
| I8 | A report can name the report it replaces | `04` § 2.12 |
| I9 | N1 and N2, two notes on Episode 580's drawing for its joint walk-through | `11` § 4 |
| I10 | The aspect the brief of 2026-11-24 calls the tenth is read as aspect 9, by what it says | `03` |
| I11 | A ninth beloved quality: each one speaks in their own name | `02` |
| I12 | What her primer carries, in thirteen lines | `09` |
| I13 | The wording of what bears on Q2 to Q12, and of where this specification bears on Episode 580's own questions | `SPEC.md` |
| I14 | Her state changes listed as transitions, and a twelfth act that returns to a person: consenting to a relation between agents | `05` § 5, `06` § 3 |

## Decisions held

- Q1 to Q12, in `SPEC.md` § Decisions this specification waits on. Q1, her name, comes first and is untouched. Q6 was met by Guillaume's direction on 2026-11-23 (jgwill/Miadi#1090). The other ten are sharpened and none is answered.
- How an agent is registered in the factory (`11` § 3).
- Episode 580's own questions Q4 to Q8, its three candidate words, and N1 and N2, with Guillaume, Iggy and Mia.

## Not read

Four inputs named by the brief of 2026-11-24 are Iggy's own files and could not be opened from gaia: her agent-identity inquiry, the personal Bible with the two prayers, her review of the Episode 120 session, and her findings note on the connector map. The specification carries them as the brief carries them and marks each as relayed (`10-source-ledger.md` S22, S28, S29, S30). When they are placed where the factory can read them, `11` § 1, § 3 and § 4 and `12` are the sections to check against them.

## Not yet named back

None of her relatives names this folder yet (kin file § Harmony).

## Drawn 2026-11-28

RISE 2.3.0 (jgwill/llms-txt, 2026-11-26) asks that a specification come with its drawings. This folder gained its system: `interlocutrice.sysdf.json` with `her_records.erdf.json`, `watch_lifecycle.smdf.json` and `mission_completes.sqdf.json`, rendered in `interlocutrice.sys.md`. Stateloom's `check_system`, run standalone because the stateloom plugin did not connect, reports 0 errors and 0 warnings. Not drawn yet: the other transitions of `05` § 5, which wait for Episode 580's walk-through, and a sequence for each of the other two scenarios of `SPEC.md`.

## Continuity, 2026-12-02

At Guillaume's word, the seat `t8-interlocutrice-agent-type-2611211524` keeps this folder. `proposals/` receives the definitions of the screenwalks recorded that day (workflow, entities, interaction) and any other source, under the four rules of `13` § 1. None has arrived yet. The README's Continuity section lists the four seats that wrote the folder and where each kept its notes.

## 2026-12-02, later

Part `14` (a conversation about a drawing, with several people and agents) is proposed. The ERD gains `Drawing`, `Remark` and `Proposal`, and `conversation_about_a_drawing.sqdf.json` joins the system: stateloom's check reports 0 errors and 0 warnings across four members. Not built: a record of remarks, multi-person presence beyond `smcx presence`, the Weaverbird itself.
