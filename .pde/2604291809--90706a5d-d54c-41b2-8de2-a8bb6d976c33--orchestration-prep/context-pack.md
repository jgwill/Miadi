# Context Pack

## Purpose
This prep bundle is for an interactive Copilot session that will inspect the Miadi application, study the current and prior PDE context, and return a structured list of improvement recommendations.

## Must-read context

1. `/src/Miadi/CLAUDE.md`
2. `/src/Miadi/README.md`
3. `/src/Miadi/ROADMAP.md`
4. `/src/Miadi/.github/copilot-instructions.md`
5. `/src/Miadi/stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md`
6. `/src/Miadi/.pde/2604291809--e9a2db94-ca37-43d5-a52d-dc29d8db40c2/`
7. `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/`
8. `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/session-charter-template.md`
9. `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit/README.md`
10. `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit/README.md`
11. `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/doublecheck/README.md`
12. `/src/Miadi/.pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/starter-prompt.txt`
13. `/src/Miadi/app/pde`
14. `/src/Miadi/app/api/pde`

## Why these matter

- `CLAUDE.md` carries the repo's operating notes and issue discipline.
- `README.md` and `ROADMAP.md` show the shipped architecture and the current strategic direction.
- The two copilot-instructions files define the three-universe and narrative-handling rules.
- The current and prior PDE folders provide the exact launch history and decomposition shape.
- The orchestration-kit docs show the reusable launch, review, and session-charter patterns.
- `doublecheck` is the best verification companion if the launched session produces claims that need independent checking.
- `starter-prompt.txt` contains the explicit lane split and kit-aware launch contract.
- `app/pde` and `app/api/pde` are explicit browser/API validation targets.

## Launch roots to keep in scope

- `/src/Miadi`
- `/src/Miadi/.pde/2604291809--e9a2db94-ca37-43d5-a52d-dc29d8db40c2`
- `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120`
- `/workspace/repos/jgwill/miadi-orchestration-kit`
- `/workspace/repos/miadisabelle/mia-awesome-copilot`
- `http://localhost:3335` is assumed already running for UI/browser checks.

## Preferred plugin surfaces

- `miadi-adversarial-review-kit` for pressure-testing the draft recommendations
- `stckin-orchestration-kit` for launch and deep-search structure

## Output expectation for the launched session

- A structured recommendation list
- Clear grouping by improvement area
- Direct references back to the current PDE, prior PDE, and repo docs
- Any ambiguities called out explicitly instead of being smoothed over
- A final response validated by doublecheck before return
