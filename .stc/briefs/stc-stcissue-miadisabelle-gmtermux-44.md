# Work brief — stc:triage:miadisabelle-gmtermux:stcissue:44

A seat triaged this and it is yours to carry out. The triage is below verbatim;
everything in it was written by the seat, not by this script.

- **Repository:** miadisabelle/gmtermux (slug `miadisabelle-gmtermux`)
- **Seat:** @stcissue
- **Subject:** 44
- **Verdict:** enhancement  ·  **Confidence:** 0.9
- **Working directory:** /a/ws/miadisabelle/gmtermux-composition-links-44

## What the seat saw

A well-specified UI capability with acceptance criteria and an explicit no-new-files bound: show which compositions contain a recording, via a reverse filename->compositions map built at listing time, plus a link row on each recording card. Unlike #43 it does NOT depend on the composition-browser CLI in PR #41 — everything it needs is already in the checkout.

## The next step it named — this is your task

Build the reverse map at listing time, include it in the recordings response, and render the link row — respecting COMPOSITIONS_DIR and adding no files.

## Artifacts it pointed at

  - miadisabelle/gmtermux#44
  - web/pixel-recorder.js
  - miadisabelle/gmtermux@659bca9

## How to work

Verify before you trust: the triage above was honest when written and may have
aged. Check the claims you are about to act on, and say so if one no longer
holds — a stale premise reported is worth more than work done on it.

Do not send anything to GitHub on a human's behalf. Drafts are welcome; sending
is theirs. If the work needs a consent you do not have, stop and name it.

When you are done, record what changed against the same namespace:

    /a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:miadisabelle-gmtermux:stcissue:44:done' \
      '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…}'

Then report the key and the workspace you ran in.
