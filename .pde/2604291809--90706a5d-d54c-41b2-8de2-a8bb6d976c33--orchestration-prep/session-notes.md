# Session Notes

## Mission
Launch an interactive Copilot session with `gpt-5.4` to perform a deep review of the Miadi application and return a structured list of improvement recommendations.

## Required posture

- Use the current PDE and the prior PDE as launch context.
- Use subordinate lanes or subagents for raw inspection where possible.
- Keep the main lane focused on synthesis, prioritization, and recommendation quality.
- Treat unresolved scope as an ambiguity to name, not something to silently decide.

## Suggested lane split

- Lane A: repo docs, issues, and PDE history
- Lane B: orchestration-kit and plugin surface review
- Lane C: improvement opportunities and contradictions
- Main lane: synthesis into final recommendations

## Recommended reading order

1. `CLAUDE.md`
2. `README.md`
3. `ROADMAP.md`
4. `.github/copilot-instructions.md`
5. `stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md`
6. Current PDE folder
7. Prior PDE folder
8. Orchestration-kit docs

## Expected result shape

- Executive summary
- Findings by area
- Priority ranking
- Risks or blockers
- Suggested next actions

## Starter prompt contract

Use `starter-prompt.txt` as the actual launch prompt. It explicitly names:

- the five subordinate lanes,
- the kit/skill surfaces to use,
- the expected synthesis shape,
- the requirement to run doublecheck on the final answer.
- the PDE UI/API validation lanes for `/app/pde` and `/app/api/pde`.
- the browser-testing assumption that `http://localhost:3335` is already up.

## Notes for the operator

If the launched session needs a seed prompt, reuse the objective in `launch-script.sh` and keep the response grounded in the files above rather than general guesses.
