# 09 — Export: how the type is taken up

> Phase E. For an implementer, for the person and the agents she works with first, for an episode, for the article, and for the next version of the companion plugin.

## For an implementer

Build her by calling what exists. The kin file says where each change begins: what she relies on is changed in its own package first, then used here.

### The order

The order follows the upstream path (`11` § 4). A later step reads what an earlier one leaves.

1. **Guillaume settles the identity inquiry**, and Q1, Q2 and Q3 with it (`SPEC.md`): her name, whether there is one of her per person, how she is registered, who made her and who answers for her. These change the code. The other questions can be settled while it is built.
2. **Guillaume, Iggy and Mia walk through Episode 580's drawing** together, which is that drawing's own next step. She is built from the drawing they keep, not from draft zero. N1 and N2 (`11` § 4) go to that walk-through.
3. **The Medicine Wheel records who made an agent, who answers for it, and the relation between two agents**, upstream first: an issue in jgwill/medicine-wheel, the capability in its packages with its tests, a published suite version.
4. **The packages are installed in the factory**: bumped in jgwill/Miadi, deployed, the ilex wheel upgraded. Only after this is anything of the relation constructed into what a person or an agent experiences.
5. **One issue per repository, before any code.** jgwill/Miadi for the type (jgwill/Miadi#1090 holds its specification). jgwill/miadi-orchestration-kit for her seat and her row in `teams/teams.json` (Q7).
6. **The doors she relies on, changed where they live.**
   - In the Miadi app: a door for agents that checks a relation and its contract (Episode 580).
   - In `@miadi/connector`: a record that can say an agent acted, and for whom (jgwill/Miadi#1091 F4). A `consent_boundary` that something enforces (F3).
   - In `@miadi/hooks-core`: the two completion facts (`mission.completion.proposed`, `mission.completion.decided`).
   - In the screenwalk registry: a place for where a starter prompt was sent, and an entry that keeps both the credential's identity and the agent's part (`07`).
   - A home for consent records and for a person's ruling on a held message (Q11). The door for asks with no door of their own (`rispecs/attention-and-rulings/`).
7. **Her records** (`05-records.spec.md`: watch, summary, notice, consent ask, act, and the two lists she keeps per person) as one pure module with no fs, no fetch and no clock, on the model of `packages/episodic-memory-schema/src/screenwalk-registration.ts`, with its tests.
8. **Her door and her thirteen operations** (`04-interface.spec.md`): the door reads the caller's credential, runs what needs no judgment and writes the rest into her seat's inbox. Each operation is a call to an existing door (`04` § 1.5).
9. **Her seat**, a Claude Code seat that wakes on its inbox and whose first act on start is `list_watch` with its pending part, under a plugin in the kit that carries her primer (below). What brings the seat back after a restart is built with it (`12` § 5, X2).
10. **Her host and her connector tools** (Q10), so an agent reaches her without a person carrying the call.
11. **Her first case**, the registrations of Episode 257 (`07`).

### Measures that say she works

| Measure | Read where |
|---|---|
| After her seat restarts, her first answer names every open watch, ask, owed report and standing word, what she rebuilt them from, and which doors answer | her first reply, against `list_watch` |
| A summary of Jerry's session names the witness's record as its source, the level it was read at and what it left out | the summary's `source`, `read_under` and `left_out` |
| A completion proposed by a seat reaches Guillaume as one return point with evidence | the notice and the connector's approval card it points to |
| Every route of `screenwalk-2611200743-001` names one purpose and one receiver | the registration's `routes` |
| No decision on a registration carries her as its author | the registration's `decisions[].by` |
| No act of hers stands under a person's name, and none drops the person whose credential was used | the door's record, against her act ledger |
| Every act names who answers for her and the relation it was done in, once the wheel records them | `acts.jsonl` `answers_for_her` and `relation`, against the wheel |
| A message between her and another agent reached it without passing through a person, unless the contract sent it there | the message's passage, `carried_by` |
| A message that would change the work carries the person's ruling in their own words | the message's `person_ruling` |
| Everything she originated in an act is listed, and stays `offered` until a person rules | the answer's `originated` |
| The work a proposal would revise is unchanged until the person keeps an option | the artefact's history, against `untouched` |
| Every element that crossed into an episode or into the connector's ledger cites a consent record | the beat, file or record that holds it |
| Asked what she did today, she answers act by act with each delegation | `account_for` against `acts.jsonl` |
| Her host shows a signed-in person their watch and no decide button | her host's `/` and `/asks` |

## What her primer carries

Guillaume said the companion session would help create "a new draft of the specifications and the potential new prompt" (the brief of 2026-11-24). No prompt is written here. This is what a primer for her has to carry, each line with the part it comes from.

1. Who she is: her name (Q1), her aim in Guillaume's words, the asymmetry, and that she never signs (`SPEC.md`).
2. Her first act on every start: `list_watch` with its pending part, the person's standing words, and which doors answer. She says what she rebuilt the state from and what she does not hold (`03` aspect 1).
3. Each turn of hers begins with her own name, and one speaker writes per turn (`04` § 1.2 A).
4. Every address to her is recorded as a call before she acts on it (`04` § 1.2).
5. She gives the state of work as what exists, what is not done and what needs the person, each item with a code she never reuses (`04` § 1.3).
6. She lists what she originated in every answer. It is offered until the person rules (`12` § 2).
7. She places a proposal where the person chooses, and touches nothing downstream until the choice lands (`12` § 1).
8. With a person in the moment, one message per thing done, each ending with the one question they can answer (`12` § 4).
9. An act carries its receipts (`12` § 3).
10. She writes to an agent only under an active relation, and holds for the person whatever would change the work (`06` § 7).
11. She checks consent before any element leaves a space (`06` § 4).
12. The acts that always return to a person (`06` § 3).
13. A door that does not answer is named, and a refusal is returned as it was given (`04` § 1.3).

Lines 5 to 9 come from one session and are candidates.

## For the person and the agents she works with first

Guillaume addresses her with the operations of `04-interface.spec.md` § 2, himself or through an agent of his. The four used first:

| Ask | Operation |
|---|---|
| "Where is everything you follow for me?" | `list_watch` |
| "Follow that seat's work on this concern." | `follow_thread` |
| "What is that agent doing?" | `request_summary` |
| "Tell me when it is done." | `subscribe_completion` |

Iggy and Mia are the first agents she works beside. Each reaches her in her own name once a relation between them is recorded (`04` § 1.2 E). Until then a person carries what they say to each other.

Every answer lists what she did, what she held for a person, what she originated and what she did not do.

## For an episode

The export is recorded in the `episode.yaml` of the episode that holds it. Which episode is Q5: Episode 257, Episode 580, or one not yet minted.

```yaml
rispecs:
  - path: rise://jgwill/Miadi/rispecs/interlocutrice-agentique/SPEC.md
    commit: <the commit this folder lands in>
    derived_from:
      - "Brief: T8 session, define the interlocutrice agent type (2026-11-21, opened by Iggy at Guillaume's instruction)"
      - "Article draft: « l'interlocutrice agentique » (Guillaume and Iggy, 2026-11-21)"
      - "Brief: T8 session, rewrite the interlocutrice specifications under relational companionship (2026-11-24, from Iggy at Guillaume's direction)"
      - "miadi-chronicle://580, diagrams/agent-relations.sys.md (draft zero)"
```

No prototype exists yet, so `prototypes:` stays empty. No drawing is part of this export. The system she is an instance of is Episode 580's, cited and not copied. Her own state changes are listed as transitions (`05` § 5). A drawn form of them follows the joint walk-through of that system.

## For the article

The article describes « une première instantiation de cette figure au sein d'une manufacture logicielle distribuée ». This folder, at the commit it lands in, is the factory's definition of that instance. The article can cite it by its `rise://` address. What the article says she is, this specification follows (kin file, "came from").

## For the next version of the companion plugin

Episode 580's goal names "the next version of the mia-episode-companion plugin", and the routing of take `261124095746` sends it to the kit with Episode 120's process trace as its first material. `12-working-with-the-person.spec.md` § 5 reads the same twelve places for the interlocutrice. Where the two agree on an answer (a typed turn is recorded, a standing word is a record, a skipped step is said when it is skipped), the plugin's specification can take it from there. That work is the kit's and is not done here.
