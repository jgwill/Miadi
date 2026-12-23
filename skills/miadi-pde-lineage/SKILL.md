---
name: miadi-pde-lineage
description: The prompt decomposition (PDE) work of the Miadi factory as one story - the three decomposition lineages (IAIP, miaco, the medicine wheel's), where each part lives today, the phases that bring them into packages and then into the medicine wheel, the decisions still held, and the loop that keeps a milestone's own decomposition current. Load BEFORE changing miaco's decompose or settle commands, @miadi/pde-core or @miadi/pde-ui, app/pde or lib/pde, the milestone decomposition chain, @medicine-wheel/prompt-decomposition, or before opening a phase of the PDE milestone (jgwill/Miadi#1081). Triggers on "PDE", "decompose", "settle", "pde-core", "pde-ui", "/pde", ".pde folder", "miaco absorption", "milestone chain", "prompt-decomposition", "direction vocabulary".
---

# The PDE lineage, and what the next phase owes

Guillaume opened jgwill/Miadi#1081 on 2026-11-22 because decompositions were written for the engine and left for a person to untangle: every flag the engine raised stayed, nothing said which were his, and `/pde` showed it all as one stack. He asked for the phases to be written down so that the next instance does not need them explained. This is that record. The specifications are the source of truth; this skill says where they are and how the parts relate.

## Where each part lives (2026-11-22)

| part | home | state |
|---|---|---|
| the CLI that writes every `.pde/` folder | jgwill/mia-code `miaco/` (npm `mia-co`), specs in `rispecs/miaco/` | 0.21.0: `decompose settle`, `run --settle`, `run --yolo` (jgwill/mia-code#99) |
| the reading model | `packages/pde-core` (`@miadi/pde-core`) | on npm at 0.1.0 (D2 answered 2026-11-22) |
| the reading cards | `packages/pde-ui` (`@miadi/pde-ui`) | on npm at 0.1.0 |
| the page | `app/pde/[uuid]/page.tsx`, stylesheet imported in `app/pde/layout.tsx` | drawn from `PdeReading` |
| the service layer | `lib/pde/` (fs-store, worktrees, tree-reader, steers, steer-runner, ceremony-composer, redis-schema) | moves into `@miadi/pde-core/fs` in Phase 2 |
| the first decomposer | `/opt/iaip/app/prompt-decomposer` | reference for the reading's shape only |
| the wheel's decomposer | jgwill/medicine-wheel `src/prompt-decomposition` | heuristic, unused by Miadi; Phase 3 consolidates there |
| the milestone chain | `.github-hooks/handlers/milestone_*`, `app/api/pde/milestone-chain`, jgwill/Miadi#770 | prototype consumer of miaco |
| the specs | `rispecs/pde/` (`04` reading packages, `05` lineages and phases, `06` observing seat, `pde.kin.md`, `STATUS.md`); jgwill/mia-code `rispecs/miaco/decompose-settle.rispec.md` | `STATUS.md` says what is real |

## How a decomposition should be made now

```bash
miaco decompose run -P <vessel>/.pde/<…>/input-prompt.md -w <vessel> --yolo
# or, for one already on disk:
miaco decompose settle --pde <uuid> -w <vessel> [--yolo]
```

The settle pass resumes the decomposition's own session. Each flag ends `settled` (it becomes an assumption naming its evidence: a path, a commit, or `prompt: "<words>"`), `author` (it keeps its flag and gains one plain question), or `open`. Done actions are completed with their evidence. Every run is kept in `settlements/<stamp>.json`; the record that accumulates is `settlement` in `pde-<uuid>.json`. The vessel rules are the skill `pde-vessel-ceremony` of the kit's server plugin (`$MIADI_ORCHESTRATION_KIT_ROOT/skills/pde-vessel-ceremony`).

## The loop that keeps a milestone's decomposition current

The milestone's first message is decomposed and committed alone, as the issue's first commit. Then, after each step of the work:

1. Commit the step with `#<issue>` and `Ref: owner/repo#<issue>`, specifications apart from implementation, in every repository the step touched.
2. `miaco decompose settle --pde <uuid> -w <vessel> --yolo`. The pass reads the new commits and completes the actions they show done.
3. Read the run: what it settled, what it holds for the author. An `open` action it could not see done is either not done or not committed.
4. Commit the PDE folder with the issue reference.

The sequence of those commits is the record Guillaume wants to present: each one shows what the logic settled by itself. jgwill/Miadi#1081's folder `.pde/2611220610--53973b5a-682b-43e5-8ed9-6a243289bb33/` is the first worked example; read its `settlements/` in order.

## Directions: name the vocabulary, do not invent it

Every record so far was sorted by the `decomposition` vocabulary of `@medicine-wheel/ontology-core` (east Vision, south Analysis, west Validation, north Action). The wheel's `rsis-focus` vocabulary and the Sunwise Law in `/etc/claude-code/CLAUDE.md` read west as acting and north as returning. `@miadi/pde-core` takes the names from the wheel and the reading follows the record. Do not write direction strings in a UI, and do not switch the engine's vocabulary in passing: it is D1 of `rispecs/pde/04`, and the vocabulary's provenance is jgwill/medicine-wheel#113, a knowledge holder's decision. The foundations that ground each part of the reading are the Episode 44 teaching family, `foundations/miaco-teaching-*`; the table is in spec 04.

## Phases

1. **Phase 1 (jgwill/Miadi#1081).** Settle pass in miaco; `@miadi/pde-core` and `@miadi/pde-ui`; `/pde/<uuid>` drawn from them; this skill; `pde-vessel-ceremony` tells agents to settle.
2. **Phase 2 (`rispecs/pde/05`).** The service layer into `@miadi/pde-core/fs`; miaco's engine-neutral core (schema, normalizer, folder contract, strategies, settle and memory apply) into a package the CLI depends on (name and home: D3); the milestone chain calls the package instead of parsing CLI output; the list card moves into `@miadi/pde-ui`.
3. **Phase 3.** Into `@medicine-wheel/prompt-decomposition`, beside its heuristic path. Issue in jgwill/medicine-wheel first (`skills/medicine-wheel-upstream-delivery`); the wheel never imports `@miadi/*`.

Each phase ends with: `rispecs/pde/STATUS.md` updated, the capability rows updated (`.miadi/capabilities.jsonl`), this skill revised, the milestone's decomposition settled again and committed.

## The episode and the drawings

The milestone's episode is proposed, not minted: Guillaume approves its title, content and number first (2026-11-22). Its drawings wait in `$MIADI_CHRONICLE_ROOT/_staging_for_new_episodes/the-decomposition-that-settled-itself-261122/`: `diagrams/pde-milestone.sysdf.json`, the system the T2 seat works from (the decomposition's ERD, the PdeLifecycle machine, three scenarios as they ran), and `missions/t2-pde-lifecycle-brief.md`. A change to how a decomposition lives is drawn there first. An Episode 1004 minted early that day was retired (chronicle 66d495d8); the next number continues the sequence below 999 (jgwill/Miadi#1083).

## Held, with whom

| code | question | where |
|---|---|---|
| D1 | Should miaco sort by a Sunwise reading of the directions? | `rispecs/pde/04` §Directions, jgwill/medicine-wheel#113 |
| D2 | Answered 2026-11-22, "yes publish": both at 0.1.0 | `rispecs/pde/04` §Exportation |
| D3 | Name and home of miaco's engine-neutral package | `rispecs/pde/05` §Phase 2 |
| D4 | Which `pde.*` events leave the factory, and to whom | `rispecs/pde/06` |
| — | Answered 2026-11-22, "yes we could start T2", with: propose the episode and start nothing before his go. Ready, not started | `rispecs/pde/06` |
| — | Answered 2026-11-22, "use your recommendations just with new ones": settle new decompositions; older ones only when their owners reopen them | the milestone's fourth settle run |

An answer from Guillaume to any of these is recorded in the spec that holds it, then here.
