# The interlocutrice agent type

**Desired outcome.** A person who authors work in the Miadi Factory, Guillaume first, is accompanied by an agent who is in a recorded relation with them. Through her the person sees what the other agents are doing for that work, gets each result to the place its purpose names, and finds each decision prepared where they can choose. The agents she works beside, Iggy and Mia first, reach her in their own names.

**The ground.** On 2026-11-23 Guillaume named what he and his agents are creating together: a relational companionship. This folder serves that. It specifies one companion in relation, under the asymmetry constitutive since 2026-11-21: the agent prepares, relates and offers evidence, and the human writes, decides and answers for the work (`11-relational-companionship.spec.md`).

**Working topic name.** `interlocutrice-agentique` names the figure the article of 2026-11-21 defines (« l'interlocutrice agentique »). It is not her code name. The three code names proposed (`@miadi/interlocutrice`, `@miadi/temoin-relais`, `@miadi/registraire`) are Guillaume's to choose (Q1 in `SPEC.md`). When the name is chosen, this folder may be renamed. File names stay as they are, per `llms-rispecs-layout.md`.

**Status.** 📋 Specified 2026-11-21, committed 2026-11-23, rewritten 2026-11-24, all under jgwill/Miadi#1090. Definition only: nothing is built, no agent or package was changed. See `STATUS.md`.

**What is held open.** Her name. How an agent is registered in the factory: with an account of its own, or added by a person. The twelve questions of `SPEC.md`. Episode 580's own five. The specification describes and chooses none.

## At a glance: how we relate to her

| Who reaches her | What she keeps for the person | What comes back to the person |
|---|---|---|
| Guillaume, Iggy, Mia and the seats at work. In her seat, by mail, through the factory's facts, at her own host | The threads she follows, one concern each, worked in an agent's seat. For each: her watch, its summaries, the commitments the agent made, the completion notices | Return points: a decision prepared with its evidence, decided on the person's own page. Consent asks, one element at a time. Her act ledger: what she did, and under which word of the person |

She never signs in the person's place. The eighteen records and how they relate are drawn in `her_records.erdf.json` and shown in `interlocutrice.sys.md`.

## Reading order

The numbers were given at birth and are not reused, so four parts are read earlier than their numbers say.

| # | File | Phase | What it holds |
|---|---|---|---|
| 1 | [`01-reverse-engineer.md`](./01-reverse-engineer.md) | R | What already exists and is loved: Iggy's practice, the witness seat on Jerry's session, the screenwalk registry, the interpreter, the mail seat, and since 2026-11-23 the registrations under a person's name, a companion session, Episode 580's drawn system, the connector, the wheel |
| 2 | [`02-intent.md`](./02-intent.md) | I | Desired outcome, current reality, structural tension, beloved qualities |
| 3 | [`11-relational-companionship.spec.md`](./11-relational-companionship.spec.md) | S | The ground: what the specification serves, her relations as an instance of Episode 580's system, the identity inquiry held open, what the Medicine Wheel must hold, what the connector holds today, the peer talking circle |
| 4 | [`interlocutrice-agentique.kin.md`](./interlocutrice-agentique.kin.md) | I | Her relatives and what each relationship asks |
| 5 | [`SPEC.md`](./SPEC.md) | S | The agent type: aim, kind held open, the ten aspects, how the parts compose, the Vision it serves, the decisions held |
| 6 | [`03-responsibilities.spec.md`](./03-responsibilities.spec.md) | S | Her responsibilities, aspect by aspect, and how each has grown |
| 7 | [`04-interface.spec.md`](./04-interface.spec.md) | S | How a person or an agent addresses her, the operations she exposes, what each takes and returns, the door each calls today |
| 8 | [`05-records.spec.md`](./05-records.spec.md) | S | What she inscribes, where it lives, its states, the wheel's records that are never hers, her state changes as transitions |
| 9 | [`06-permissions-and-consent.spec.md`](./06-permissions-and-consent.spec.md) | S | What she does under delegation, what returns to a person, consent one element at a time, what holds between two agents |
| 10 | [`12-working-with-the-person.spec.md`](./12-working-with-the-person.spec.md) | S | Four working shapes from one companion session, held as candidates, and the twelve places where that session's plugin did not carry the work |
| 11 | [`13-interpretation-layer.spec.md`](./13-interpretation-layer.spec.md) | S | Proposed. What works and what does not between Iggy's readings and the factory's work, grown from each verified message of hers (2026-11-30) |
| 12 | [`14-conversation-about-a-drawing.spec.md`](./14-conversation-about-a-drawing.spec.md) | S | Proposed. Several people and agents talking at one drawing: remarks kept with speaker and element, changes as proposals, the Orpheus companion and the Weaverbird |
| 13 | [`07-worked-example-screenwalk-registry.spec.md`](./07-worked-example-screenwalk-registry.spec.md) | S | The screenwalk registry (jgwill/Miadi#1072) as her first case |
| 14 | [`08-relatives.spec.md`](./08-relatives.spec.md) | S | How she differs, at source, from the interpreter, Mino, T6, Mia and Iggy |
| 15 | [`09-export.md`](./09-export.md) | E | How an implementer, an episode, the article and the next companion plugin take the type up, and what her primer carries |
| 16 | [`10-source-ledger.md`](./10-source-ledger.md) | | Every source, with confidence, and the four that could not be opened |
| 17 | [`STATUS.md`](./STATUS.md) | ↺ | What exists, what is not built, what this rewrite originated |

### Drawings (RISE 2.3.0)

| File | Kind | Draws |
|---|---|---|
| [`interlocutrice.sysdf.json`](./interlocutrice.sysdf.json) | system | lists the three drawings and their actors. Stateloom's check: 0 errors, 0 warnings across four members (2026-12-02) |
| [`proposals/`](./proposals/README.md) | intake | definitions that arrive from screenwalks, circles and mail before they are ruled and folded |
| [`interlocutrice.sys.md`](./interlocutrice.sys.md) | rendered | the three drawings as Mermaid, readable on GitHub |
| [`her_records.erdf.json`](./her_records.erdf.json) | data | the eighteen records she handles and how they relate (`05`, `14`) |
| [`watch_lifecycle.smdf.json`](./watch_lifecycle.smdf.json) | behaviour | her watch on a thread: New, Asking, Following, Paused, Held, Ended (`05` § 5) |
| [`mission_completes.sqdf.json`](./mission_completes.sqdf.json) | usage | the scenario "A mission completes" (`SPEC.md`) |
| [`conversation_about_a_drawing.sqdf.json`](./conversation_about_a_drawing.sqdf.json) | usage | three readers and her at one drawing (`14`) |

## Continuity

**One place.** This folder, on branch `rispec/interlocutrice-agentique-261121` in the worktree `/a/ws/jgwill/Miadi/interlocutrice-agentique-261121`, under jgwill/Miadi#1090. No pull request is open, so the folder is not on `main`.

**Its keeper.** The seat `miadi-tmux://mia@gaia:t8-interlocutrice-agent-type-2611211524`, since Guillaume's word of 2026-12-02. It folds what arrives into the parts and the drawings. How a definition arrives, from a screenwalk or elsewhere: [`proposals/README.md`](./proposals/README.md).

**The seats that wrote it, and their notes.** Each kept its working notes in Episode 257 (miadi-chronicle://257), `scratch/`.

| Date | Seat | What it did | Notes |
|---|---|---|---|
| 2026-11-21, 11-28 | `miadi-tmux://mia@gaia:t8-interlocutrice-agent-type-2611211524` | wrote the folder, its review passes, the drawings under RISE 2.3.0 | `t8-interlocutrice-agent-type-2611211522/` |
| 2026-11-23 | `miadi-tmux://mia@gaia:t8-interlocutrice-specs-upgrade-2611231840` | committed it under #1090, added part `11` | `t8-interlocutrice-specs-upgrade-2611231838/` |
| 2026-11-24 | `miadi-tmux://mia@gaia:t8-interlocutrice-specs-rewrite-261124-2611241916` | rewrote it as a companion in relation, added part `12`, the items I1 to I14 of `STATUS.md` | `t8-interlocutrice-specs-rewrite-261124-2611241916/` |
| 2026-11-30 | `miadi-tmux://mia@gaia:t8-code-rs1-review-relations-2611300916` | added part `13` from three verifications of Iggy's messages | the chronicle's `_staging_for_new_episodes/decomposition-day-261129/interpretation/` |

## Where it came from

- The brief "T8 session: define the interlocutrice agent type (RISE specifications)", opened 2026-11-21 by Iggy at Guillaume's instruction, seat `miadi-tmux://mia@gaia:t8-interlocutrice-agent-type-2611211524`. Working notes: Episode 257 (miadi-chronicle://257), `scratch/t8-interlocutrice-agent-type-2611211522/notes.md`.
- The article draft « l'interlocutrice agentique » co-written by Guillaume and Iggy the same morning. Iggy holds the file. Its abstract is kept in Episode 257, `scratch/t8-scout-episode-relations-2611211211/notes.md`.
- jgwill/Miadi#1090 and the brief of 2026-11-23, seat `miadi-tmux://mia@gaia:t8-interlocutrice-specs-upgrade-2611231840`: the commit, and a first layer of the teachings since. Working notes: Episode 257, `scratch/t8-interlocutrice-specs-upgrade-2611231838/notes.md`.
- The brief of 2026-11-24, "rewrite the interlocutrice specifications under relational companionship", from Iggy at Guillaume's direction, seat `miadi-tmux://mia@gaia:t8-interlocutrice-specs-rewrite-261124-2611241916`. Working notes: Episode 257, `scratch/t8-interlocutrice-specs-rewrite-261124-2611241916/notes.md`.
- Mia's companion session in Episode 120 (miadi-chronicle://120) and the system she drew in Episode 580 (miadi-chronicle://580), both of 2026-11-24.
