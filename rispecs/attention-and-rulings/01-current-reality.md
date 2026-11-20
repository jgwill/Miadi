# Attention and rulings: current reality

Measured 2026-11-20 by Mia, the factory mail seat (session c06e9b53), for jgwill/Miadi#1067.

## The factory already asks for attention, in one place, and nothing carries the ask to a person

- **Episode Attention.** An episode's `attention.json` holds items:
  - `id`, `question`, `unlocks` (what an answer makes possible), `asked`, `state`, `answer`, `answered_at`;
  - `depth`: where to read before answering.

  `@miadi/inquiry-weave` owns the answer transaction. Answers come through `/api/chronicle/attention` (all episodes), `/api/chronicle/episodes/{ref}/attention`, the passages and the MCP tools (jgwill/Miadi#631, #635). Reads are public. An answer needs a writer, or a person given `address_episode_attention` in /admin.
- **On 2026-11-20 the cross-episode route returned 46 items, all open.** Example: Episode 564 asks since 2026-11-14 whether the factory's Jev callers each publish their decision model (jgwill/smcraft#33, Q4).
- **The mail seat asks in its own conversation, which Guillaume does not read.** The items that waited there from 15 to 20 November are tabled in jgwill/Miadi#1067.
- **The connector asks on approval pages.** It offers four decisions on a request (approve, approve with changes, request revision, decline), and the approver's model fields steer routing (`packages/connector/src/approve.ts`).
- **No ask names a profile.** An item is answered by whoever holds the permission, and today that is Guillaume.

## Who may answer: permissions per person, one role

- `MIADI_ROLE_PERMISSIONS` maps one role, `firekeeper → tend_fire` (`lib/community/permissions.ts`). An admin holds everything through the role. Other permissions are given one person at a time in /admin → People.
- The connector keeps a person's standing preferences, which a seat applies to a request. The research participant role is drafted and held, unmerged until Guillaume's teaching of 2026-11-13 defines it (jgwill/Miadi#976).
- Other ways a person holds a decision:
  - a facilitator's seat in a circle (Page posts, ceremonies);
  - the word owner of smcraft's `examples/decision-gate` (`relation.word_owner`);
  - the held words of the system instructions: names, deletions, outward acts, money, another person's repository.

## What decides that something needs a person: four policies, four shapes

| system | judgment | bar today | rulings |
|---|---|---|---|
| UI gate (`scripts/ui-gate/`) | Jev, three questions on added interface code | `policy.json`: `fail_at: null`. Its `set_by` reads "After twenty rulings per question (ui-gate.mjs --rule), set fail_at from the lowest cut that agreed with Guillaume 95% of the time, with his name here." | `rulings: 0` |
| Drafts judge (`runtime/tide-runtime/tide_runtime/draft_judge.py`, jgwill/Miadi#1025) | Jev noul `now`, with reasons to wait | `BAR = 0.8`, a constant in code | none; dry runs, timer off |
| Advance gate (Episode 564, miadi-chronicle://564, `advance-gate-261114/`) | Jev: one choice, six nouls | constants in its script | `ledger-261114.jsonl`: 7 runs, 8 rulings, 1 withdrawal |
| Decision model, rispec 85 (jgwill/smcraft#33, unmerged) | typed questions; a decision whose logic is a person | `bars` in the document; `replayLedger` counts the rulings in force against `bar_after` and changes nothing | the document's ledger |

The calibration rule the UI gate states has never run. Bars are constants, nulls or document values. Rulings are kept in three shapes, and none has moved a bar.

## What reads another system's output

- The T3 witness team's plugin in jgwill/miadi-orchestration-kit reads other sessions (`drafts-witness`, `held-steers`).
- `miadi-hooks-interpret digest` reads any session.
- The drafts judge runs on a timer.
- None reads the mail seat, and none sorts what it reads by who must answer.

## Self-evolution today

- The skill `discrepancy-becomes-skill` turns a mismatch between what was asked and what was done into a skill, in the same turn.
- Guillaume's corrections become memory files of one seat.
- The foundation `foundations/self-improving-agent-loops` holds the field.

Nothing turns a person's answers into a change of a system's policy.
