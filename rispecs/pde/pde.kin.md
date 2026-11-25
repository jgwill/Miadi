# Kin of `rispecs/pde/`

Who and what the PDE specifications are in relationship with, where each relative lives, and what each relationship asks of us. Written 2026-11-22 for jgwill/Miadi#1081; the folder had no kin file before.

| relative | relation | where it lives | what it asks of us |
|---|---|---|---|
| miaco (`mia-co` on npm), the CLI that writes every `.pde/` folder | we rely on | jgwill/mia-code `miaco/`, specs in `rispecs/miaco/` | A change to what a PDE holds is made there first (issue in jgwill/mia-code, publish, then bump `mia-co` here). The settle pass is jgwill/mia-code#99 |
| The first decomposer, IAIP's prompt-decomposer | came from | `/opt/iaip/app/prompt-decomposer`, `/opt/iaip/lib/pde/types.ts` | Its reading shape (the compass, the four cards) is what `/pde/<uuid>` keeps. Its colours and emoji are not the wheel's and are not copied |
| `@medicine-wheel/prompt-decomposition`, the wheel's heuristic decomposer | walks beside | jgwill/medicine-wheel `src/prompt-decomposition/` | Phase 3 consolidates there. Any change in that repository follows `skills/medicine-wheel-upstream-delivery`: issue there first. The wheel never imports `@miadi/*` |
| `@medicine-wheel/ontology-core` direction vocabularies | we rely on | jgwill/medicine-wheel `src/ontology-core/src/direction-vocabularies.ts` | A consumer names the vocabulary it means instead of writing its own strings. The west/north disagreement is jgwill/medicine-wheel#113, a knowledge holder's decision |
| `@medicine-wheel/ui-components` tokens (`--mw-east` … `--mw-north`) | we rely on | jgwill/medicine-wheel `src/ui-components/tokens.css`, imported by `app/globals.css` | Direction colours come from these tokens, never from fixed values |
| `@miadi/pde-core`, `@miadi/pde-ui` | relies on us | `packages/pde-core`, `packages/pde-ui` | They implement `04-pde-reading-packages`. A change to the reading is specified here first |
| `/pde`, `/pde/<uuid>`, `/pde/workbench` | relies on us | `app/pde/`, `lib/pde/`, `components/pde/` | The detail page is drawn from `@miadi/pde-ui`. The workbench stays its own surface (jgwill/Miadi#286) |
| The milestone decomposition chain | relies on us | `.github-hooks/handlers/milestone_*`, `app/api/pde/milestone-chain`, jgwill/Miadi#770 | A prototype consumer of miaco. Phase 2 moves what it needs into `@miadi/pde-core` |
| `rispecs/pde-web-ui/`, `rispecs/pde-orchestration-ceremony/`, `rispecs/miadi-code/pde/` | walks beside | this repository | `STATUS.md` here says which owns what. New specs about the artifact and its reading land here |
| The foundations of Episode 44's teaching family | grounds us | `foundations/miaco-teaching-*` (miadi-foundation://miaco-teaching-pragmatics-and-implicature and four siblings), miadi-chronicle://44 | Each card's reading names the packet that grounds it, in the spec and the package README, not in product copy |
| The Sunwise Law | holds a decision | `/etc/claude-code/CLAUDE.md` (jgwill/etc-claude-code) | It reads WEST as acting and NORTH as returning, the reverse of the decomposition vocabulary. Which reading a decomposition uses is Guillaume's to decide (`04` §Directions, D1) |
| Talking circles and their ceremonies | walks beside | `app/api/circles/`, `app/api/ceremony/`, `@medicine-wheel/ontology-core` `CeremonyLog` (jgwill/medicine-wheel), jgwill/Miadi#647 | `07-pde-ceremony-in-circle` proposes that a decomposition is a ceremony of a circle. A turn is spoken in someone's own name, a circle exists before a decomposition is opened in it, and a new ceremony type is asked of jgwill/medicine-wheel first |
| T2 Event path, T3 Witness, T1 Session continuity | walks beside | jgwill/miadi-orchestration-kit `teams/teams.json` | `06-pde-observing-seat` proposes which seat observes the milestone |
| `skills/miadi-pde-lineage` | relies on us | `skills/miadi-pde-lineage/SKILL.md`, linked into `.claude/skills/` | Keeps the lineage and phases readable for the next instance. Revised when a phase lands |
