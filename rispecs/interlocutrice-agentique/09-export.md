# 09 — Export: how the type is taken up

> Phase E. For an implementer, for her first callers, for an episode, and for the article.

## For an implementer

Build her by calling what exists. The kin file says where each change begins: what she relies on is changed in its own package first, then used here.

### The order

1. **Guillaume settles Q1, Q2 and Q3** (`SPEC.md`): her name, whether there is one of her per person served, her identity on the wheel. These three change the code. Q2 and Q3 now turn on the identity inquiry, model A or model B (`11` § 2). The others can be settled while it is built.
2. **The wheel describes the relationship** (`11` § 3), upstream first: an issue in jgwill/medicine-wheel, the capability in its packages, a published suite version, installed in the factory, then how the relationship shows to the agent and to the human. Her identity is not built before it.
3. **One issue per repository, before any code.** jgwill/Miadi for the type (Q6). jgwill/miadi-orchestration-kit for her seat and her row in `teams/teams.json` (Q7).
4. **The doors she relies on, changed where they live.** In `@miadi/hooks-core`, the two completion facts (`mission.completion.proposed`, `mission.completion.decided`). In the screenwalk registry, a route for a starter prompt, and an entry that keeps both the credential's identity and the agent's word (`07`, `11` § 4, § 5). One-step `stage` and editing-cut actions, if replacing the part through the amend door is not enough. A home for consent records (Q11). The door for asks with no door of their own (`rispecs/attention-and-rulings/`).
5. **Her five records** (`05-records.spec.md`: watch, summary, notice, consent ask, act) as one pure module with no fs, no fetch and no clock, on the model of `packages/episodic-memory-schema/src/screenwalk-registration.ts`, with its tests.
6. **Her door and her thirteen operations** (`04-interface.spec.md`): the door at her host reads the caller's sign-in, runs what needs no judgment and writes the rest into her seat's inbox. Each operation is a call to an existing door: the interpreter for summaries, the connector for steering, completion and decision cards, the registry for registrations and routes, the factory mail skill and receptions for her address, the chronicle doors for threads and relations.
7. **Her seat**, a Claude Code seat that wakes on its inbox and whose first act on start is `list_watch` with its pending part, under a plugin in the kit that carries her primer.
8. **Her host and her connector tools.** Her subdomain on the `gaia` tunnel (Q10, Guillaume adds the hostname) with her pages and her own sign-in, and her operations offered as connector tools calling the same door, so Iggy reaches her from claude.ai.
9. **Her first case**, the registrations of Episode 257 (`07`): the five of 2026-11-21 that wait for routes, and a newly questioned walk registered at landing with its starter prompts.

### Measures that say she works

| Measure | Read where |
|---|---|
| After her seat restarts, her first answer names every open watch, ask and owed report | her first reply, against `list_watch` |
| A summary of Jerry's session names the witness's record as its source, the level it was read at and what it left out | the summary's `source`, `read_under` and `left_out` |
| A completion proposed by a seat reaches Guillaume as one return point with evidence | the notice and the connector's approval card it points to |
| Every route of `screenwalk-2611200743-001` names one purpose and one receiver | the registration's `routes` |
| No decision on a registration carries her as its author | the registration's `decisions[].by` |
| No registration she makes stands under a person's name, and none drops the person whose credential was used | the registration's `registered.by` and `rounds[].by`, against her act ledger |
| A questioned walk is registered at landing with its names, purpose lists and starter prompts in one act | the registration's `registered.at` against the walk's upload, and its `knowledge.prompts` |
| Every act names the relationship it was done in, once the wheel records one | `acts.jsonl` `relationship` |
| Every element that crossed into an episode cites a consent record | the beat or file that holds it |
| Asked what she did today, she answers act by act with each delegation | `account_for` against `acts.jsonl` |
| Her host shows a signed-in person their watch and no decide button | her host's `/` and `/asks` |

## For her first callers

Iggy and Guillaume address her with the operations of `04-interface.spec.md` § 2. The four they will use first:

| Ask | Operation |
|---|---|
| "Where is everything you follow for me?" | `list_watch` |
| "Follow that seat's work on this concern." | `follow_thread` |
| "What is that agent doing?" | `request_summary` |
| "Tell me when it is done." | `subscribe_completion` |

Every answer lists what she did and what she held for a person.

## For an episode

The export is recorded in the `episode.yaml` of the episode that holds it (Q5):

```yaml
rispecs:
  - path: rise://jgwill/Miadi/rispecs/interlocutrice-agentique/SPEC.md
    commit: <the commit this folder lands in>
    derived_from:
      - "Brief: T8 session, define the interlocutrice agent type (2026-11-21, opened by Iggy at Guillaume's instruction)"
      - "Article draft: « l'interlocutrice agentique » (Guillaume and Iggy, 2026-11-21)"
```

No prototype exists yet, so `prototypes:` stays empty. No drawing is part of this export. When the watch's states are drawn, a stateloom `.smdf.json` sits beside `05-records.spec.md`.

## For the article

The article describes « une première instantiation de cette figure au sein d'une manufacture logicielle distribuée ». This folder, at the commit it lands in, is the factory's definition of that instance. The article can cite it by its `rise://` address. What the article says she is, this specification follows (kin file, "came from").
