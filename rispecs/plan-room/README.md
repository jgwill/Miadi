# plan-room

> A person reads what an agent proposes beside Miette's reading of it, decides each change she asks for, talks with her, and answers the agent, on a page. The parts of that page are packages, so any app of the factory can show them.

**Issue**: jgwill/Miadi#1512 (the packages and the page), jgwill/miadi-orchestration-kit#417 (the plugin that opens Miette's seat).
**Status**: specified on 2026-12-31. A first form is being written inside the app ([`STATUS.md`](./STATUS.md)).

| read | file | holds |
|---|---|---|
| 1 | [`SPEC.md`](./SPEC.md) | the outcome, the rules every part keeps, which part lives in which package, held decisions |
| 2 | [`03-packages.spec.md`](./03-packages.spec.md) | `@miadi/plan-insight`'s three new entries and `@miadi/plan-ui`: exports, components, what the host supplies |
| 3 | [`04-records-and-plugin.spec.md`](./04-records-and-plugin.spec.md) | the files the plugin and the page share, the line an answer leaves, what wakes Miette |
| 4 | [`05-export.md`](./05-export.md) | the order of the work, where each existing file goes, how each step is proved |

How it was reached: [`01-reverse-engineer.md`](./01-reverse-engineer.md), [`02-intent.md`](./02-intent.md). Relatives: [`plan-room.kin.md`](./plan-room.kin.md).

Drawings, bound by [`plan-room.sysdf.json`](./plan-room.sysdf.json): data [`plan-room.erdf.json`](./plan-room.erdf.json), machine [`plan-version-lifecycle.smdf.json`](./plan-version-lifecycle.smdf.json), scenario [`a-person-answers-a-plan.sqdf.json`](./a-person-answers-a-plan.sqdf.json).
