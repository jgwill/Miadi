# Work brief — stc:triage:jgwill-smcraft:stcissue:28

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** jgwill/smcraft (slug `jgwill-smcraft`)
- **Seat:** @stcissue
- **Subject:** 28
- **Verdict:** delegate  ·  **Confidence:** high — the scenario is real, the action steps are clear, the reference example exists
- **Working directory:** /a/src/Miadi-18

## What the seat saw

Enhancement: sequence diagram type is missing from smcraft. Current reality: trading platform designed as SMDF (behaviour) and ERDF (data), but the order of acts between people and services lives in hand-drawn SVG with no validation or reuse. Desired state: third document type for sequences, linked to SMDF/ERDF by name. Episode 140 is the grounded worked example (7 participants, 13 messages, optional/alternative paths, exists as SMDF and ERDF siblings in /b/trading/diagrams/). Scope is clear: format spec, encoding example, extend checkLinks, render through existing MCP/hub/designer. Needs design lane for format semantics and linking strategy.

## The next step it named — this is your task

Design lane to scope sequence format spec: participant/message/optional/alternative syntax, linking to SMDF machines and ERDF entities, message-to-event references. Validate against Episode 140 hand-drawn figure.

## Artifacts it pointed at

  - comment-on-smcraft-28
  - episode-140-proposal
  - elliott-wave-smdf-erdf-examples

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

    /a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:jgwill-smcraft:stcissue:28:done' \
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
