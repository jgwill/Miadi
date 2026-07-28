# Work brief — stc:triage:jgwill-Miadi:stcgoal:563

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** jgwill/Miadi (slug `jgwill-Miadi`)
- **Seat:** @stcgoal
- **Subject:** 563
- **Verdict:** chart_held  ·  **Confidence:** 0.9
- **Working directory:** /a/src/Miadi-18

## What the seat saw

#563 is an open PR (not an issue) with one commit 438531ba based on clean main; packages/webweave absent from main; npm test 8/8 green verified in detached worktree. Desired outcome: webweave on main as the single-verb session resolver every surface calls. Nothing blocks it but the merge decision.

## The next step it named — this is your task

Merge #563 to main on its own tension, then fast-forward the daily branch; gate the 0.1.0 publish separately like plan-insight #537.

## Artifacts it pointed at

  - /src/Miadi/STCGOAL.md#2026-07-27
  - jgwill/Miadi#563
  - 438531ba

## How to work

Verify before you trust: the triage above was honest when written and may have
aged. Check the claims you are about to act on, and say so if one no longer
holds — a stale premise reported is worth more than work done on it.

Do not send anything to GitHub on a human's behalf. Drafts are welcome; sending
is theirs. If the work needs a consent you do not have, stop and name it.

When you are done, record what changed against the same namespace:

    /a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:jgwill-Miadi:stcgoal:563:done' \
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
