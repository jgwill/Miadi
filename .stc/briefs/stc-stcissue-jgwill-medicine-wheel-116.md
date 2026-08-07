# Work brief — stc:triage:jgwill-medicine-wheel:stcissue:116

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** jgwill/medicine/wheel (slug `jgwill-medicine-wheel`)
- **Seat:** @stcissue
- **Subject:** 116
- **Verdict:** enhancement  ·  **Confidence:** high
- **Working directory:** /a/src/Miadi-18

## What the seat saw

Self-authored (miadisabelle 23:50:37Z) and tested rather than restated. Buildable as specified; three current-reality claims are stale. Verified vs main@d7ce7fd: 25 packages at 0.5.4 (not 20 at 0.5.0, released today in 3021b27); the systemd|.service|linger|PartOf|tenant grep holds with zero hits in own source, but the same sentence includes port which does appear at src/data-store/src/connection.ts:16-17 as a Redis option; ConsentState doubling is confirmed and understated - both consent-lifecycle and ontology-core export a symbol named ConsentStateSchema, a real name collision; KINSHIP_EDGE_TYPES confirmed at src/ontology-core/src/kinship.ts:40; eury-model.ts exists nowhere under /opt/eury so its Context claim is unverifiable here and belongs to jgwill/eury#3. Unnamed constraint: root package.json workspaces is topological by explicit comment - infra must be listed after ontology-core or Action Step 1 fails TS2307 on a cold tree.

## The next step it named — this is your task

Comment on jgwill/medicine-wheel#116 with the three corrections and the topological-workspaces constraint, so the implementer builds against verified ground. Draft ready; a human sends it. Build itself delegated to a named lane.

## Artifacts it pointed at

  - chart_1785282789813 (master, linked jgwill/medicine-wheel#116, due 2026-08-05, 5 action steps)
  - /workspace/repos/jgwill/medicine-wheel/STCISSUE.md - dated triage appended

## How to work

Verify before you trust: the triage above was honest when written and may have
aged. Check the claims you are about to act on, and say so if one no longer
holds — a stale premise reported is worth more than work done on it.

Do not send anything to GitHub on a human's behalf. Drafts are welcome; sending
is theirs. If the work needs a consent you do not have, stop and name it.

When you are done, record what changed against the same namespace:

    /a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:jgwill-medicine-wheel:stcissue:116:done' \
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
