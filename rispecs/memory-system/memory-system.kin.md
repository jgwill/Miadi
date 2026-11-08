# Memory system — kin

## Who I am, where I come from

This topic holds the requested follow-up to miadisabelle/home#47: learn from preserved Claude Code notes and specify continuing shared memory. Its first packet is [claude-code-reverse-engineering](./claude-code-reverse-engineering/README.md), tracked by jgwill/Miadi#844.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Baseline and its human request | came from | miadisabelle/home#47, `memory/README.md` | Preserve source history and private access. Name the baseline from both repositories. |
| Wheel memory | we rely on | jgwill/medicine-wheel, `src/memory/`, `src/honcho/` | Propose upstream contract changes there before changing consumers here. No forked provider contract. |
| Honcho | we rely on | miadisabelle/mia-honcho | Verify deployed capabilities and authorization before data movement. |
| Runtime/orchestration work | walks beside | jgwill/Miadi `runtime/`, jgwill/miadi-orchestration-kit | Put capture hooks in runtimes/adapters, not hidden inside product routes. |
| Narrative memory specs | walks beside | jgwill/Miadi `rispecs/memory-spiral/`, `rispecs/memories/`, `rispecs/cross-attention-narrative-memory/` | Keep their narrative-generation intent separate. Do not claim they implement cross-agent memory. |

## What others hold

| Held | By |
|---|---|
| First project, privacy boundaries, migration consent | Guillaume with the project's participants |
| Upstream memory contracts and service changes | Maintainers of the wheel, Honcho, and runtime repositories |

## Harmony

- 2026-10-21 · Miadi source `108409b3142c5015227121191f9942266a7acc2c` and home baseline `7efa556859b8953b3eaca07327d38dbc100f042a` checked. This is a proposal relationship, not a new runtime dependency. The home guide links back through jgwill/Miadi#844. Upstream implementation requests remain follow-up work, not changes made here.
