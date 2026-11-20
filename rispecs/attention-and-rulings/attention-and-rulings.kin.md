# Attention and rulings — kin

> Speaks for `./SPEC.md`.

## Who I am, where I come from

The specification of how the factory asks a person for attention, decides what needs one, and lets its decision models learn from the answers. It was written on 2026-11-20 from Guillaume's two passages of that day, recorded in jgwill/Miadi#1067. He was answering the page "Mail presence loop", which drew the mail seat's missing loop.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| jgwill/Miadi#1067 and Guillaume's words of 2026-11-20 | came from | jgwill/Miadi; the PDE folder `.pde/2611131449--95ec0a65-…/2611201253--5e57a104-…/` | Asks reach any participant who fits the profile; the factory decides what needs a person; many systems evolve their decision model |
| rispec 85, the decision model (`.dmdf.json`), jgwill/smcraft#33 | we rely on | jgwill/smcraft, branch `rispec/85-dmdf-decision-model` | Every system's model is drawn in its format; the person decision and `replayLedger` are its pieces. Changes to the format are made there first |
| Episode Attention (jgwill/Miadi#631, #635) | we extend | `@miadi/inquiry-weave`, `/api/chronicle/attention`, each episode's `attention.json` | The ask is its item with more fields; its answer transaction stays its own |
| The connector's approvals and approver fields (jgwill/Miadi#939, #1028, #1029) | walks beside | `packages/connector/src/approve.ts` | Its four decisions become rulings in one ledger shape |
| The UI gate's `policy.json` | first calibration rule | `scripts/ui-gate/` | Its stated rule (twenty rulings, 95%) is proposed as the factory's default |
| The drafts judge (jgwill/Miadi#1025) | first case | `runtime/tide-runtime/tide_runtime/draft_judge.py` | Its constant bar moves into a model |
| The advance gate, Episode 564 (miadi-chronicle://564) | first case | `advance-gate-261114/` | Its 8 rulings are the first ledger to count |
| The mail seat and its skill (jgwill/Miadi#1015, #1024) | first case | `skills/miadi-factory-mail/` | Its standing words become delegation entries; its output gets a ledger |
| `rispecs/factory-calendar/` | walks beside | jgwill/Miadi | An ask's `by_when` can be a planned meeting |
| `rispecs/events/` (Episode 548) | walks beside | jgwill/Miadi | An ask raised and a ruling recorded are facts a subscriber can follow |
| `foundations/self-improving-agent-loops`, `foundations/delegation-and-adjustable-autonomy` | we rely on | jgwill/Miadi `foundations/` | The fields behind double-loop learning and earned autonomy |
| The T3 witness team and its plugin | walks beside | jgwill/miadi-orchestration-kit `claude/miadi-witness/` | It already reads other sessions; the observer may be built from it |
| Guillaume | holds decisions | — | AD1 to AD5; approving the specification; the first profiles and who holds them |

## Harmony

A person's answer is never spent once. It settles its item, it counts toward the model that raised it, and it may change what that model asks next time. What a person alone may decide, a held word, stays theirs whatever the count.
