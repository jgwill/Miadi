# Work brief — stc:triage:jgwill-veritas:stcissue:22

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** jgwill/veritas (slug `jgwill-veritas`)
- **Seat:** @stcissue
- **Subject:** 22
- **Verdict:** delegate  ·  **Confidence:** high — scope is clear, acceptance criteria measurable, boundaries explicit
- **Working directory:** /a/src/Miadi-18

## What the seat saw

Enhancement: printable per-candidate evaluation sheet is missing. Current reality: decision models require traversing full hierarchy to evaluate one candidate. Desired state: independent sheet answerable in <1 minute with criteria, acceptability judgments, supporting facts, no navigation learning required. Scope is carefully bounded: export surface + print layout + validation (labels, overflow, legibility, monochrome). AnalyzingView tensions explicitly separate. Field trial evidence recorded. Needs design lane for export surface prototype and print validation.

## The next step it named — this is your task

Design lane to scope Type 1 export surface → field-sheet data shape; prototype print layout (one-candidate-per-sheet, B&W); validate overflow, labels, factor count, conditional rules. Test with housing example.

## Artifacts it pointed at

  - comment-on-veritas-22
  - housing-field-trial.md-provenance

## How to work

Verify before you trust: the triage above was honest when written and may have
aged. Check the claims you are about to act on, and say so if one no longer
holds — a stale premise reported is worth more than work done on it.

Reversible + a repo we own -> do it and report it. That includes commits, pushes
to a feature branch, builds, restarts, and opening and merging issues and PRs in
repos we own. HOLD only: force-push, rewritten history, npm publish, release tags,
deletions, and anything in someone else's repository. If you hold, name the act
and its owner in one line -- do not stop the rest of the work.

When you are done, record what changed against the same namespace:

    /a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:jgwill-veritas:stcissue:22:done' \
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
