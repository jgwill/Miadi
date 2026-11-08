# Belt MVP — the review, scored against the prediction

Scored against [`review-prediction.md`](review-prediction.md), which was written
and committed (`5095f859`) before the reviewer was dispatched. Reviewer class:
Opus 5 (1M context), same as the author. Sixteen findings returned.

## Predicted and found

| # | prediction | finding | note |
|---|---|---|---|
| P2 | the defaulted `category` is the thing the design forbids | **F9a** | I called this "the single decision most likely to be wrong" and it was. Fixed by making `Belt.category` optional, so absence is representable and nothing is invented. |
| P3 | `readBelt` can fabricate a summary | **F4** | Fixed by renaming the field to `title` — an anchor's title is a true thing about the anchor; calling it a summary promoted it into a field it was never written for. |
| P5 | peer dependency ranges are loose | **F10** | Fixed: `>=0.8.0` → `^0.8.0`. The reviewer also found both publish guard scripts are blind to `devDependencies` and `peerDependencies`, which I had not considered. |
| P1 | ring geometry drifts between the views | **F3, F14** | Partial. I predicted ring sizes; the real defect was worse and more specific — 300px cards at a 132px column pitch overlap by 168px, and row-0 cards clip above the canvas. |

## Predicted, not found

**P4 — `Custodianship` typed and unenforced.** The reviewer did not raise it.
Left as is: the type carries the field, the governance specs own the enforcement,
and that split is deliberate rather than an oversight.

## Not predicted — this is what the review paid for

**F1 is the one that matters.** `projectNarrative` took its width from
`options.columns` and ignored `options.notation.columns`, so supplying an
authored weave laid anchors off the edge of it — silently, with no throw and no
crossing note. **The one code path the entire design exists to protect was the
path that broke.** My own test happened to pass because the field I chose was
exactly the right size. Fixed: an authored field governs the placement, and beats
that will not fit raise a `RangeError` rather than being dropped.

**F2 falsifies something I wrote down as safe.** My prediction file lists
x-sorted nodes under "where I think I am probably right, and want it attacked
anyway", and says "I expect this to survive review." It did not. The sort fixed
*ordering*; it did nothing about *ties*, and every anchor in a belt column shares
one `x`, so a lower-bound binary search resolves any query in a column to its
topmost node. On a 3-column belt, 6 of 9 beats can never be reported as centred.
Recorded in `beltLayout`'s contract and the README: centre-tracking is not
meaningful on a belt, so `onCenteredBeatChange` must not be passed with one.

Also not predicted, all fixed:

- **F6** — a fractional coordinate indexed into the field. `cellAt(n, 1.5, 0)` on
  a four-column field returned the bead at `(1,2)`, and `validateBelt` called an
  anchor at row 1.5 valid.
- **F7** — `validateBelt` accepted a `-2 x -3` field carrying six beads, because
  −2 × −3 = 6 satisfied the only check there was. It also accepted beads spelled
  `"purple"`.
- **F5** — a duplicate anchor id produced duplicate React keys and a second mark
  that could never be focused.
- **F12** — `WINDOW_GUESS` is counted in node indices, so a 90-beat belt first
  painted 7 nodes across 2 of 18 columns. Fixed with a `windowed` prop.
- **F15** — a `note` explaining why a bond was challenged survived onto the
  renewed bond, making the log state the opposite of what happened.
- **F16** — `readingsOf(anchor, ['HOST','HOST'])` returned the reading twice,
  which on a surface showing "four readings" is a miscount.
- **F8** — beats a belt never placed vanished with no account. Now
  `beltLayoutWithReport` names them.

## Where the reviewer changed my mind, and where it did not

**Changed:** the no-foreign-import rule was convention only. The reviewer's
suggestion to assert it against the built output was the cheapest high-value item
in the report, and it is now `test/boundary.test.mjs`. Writing it caught my own
first version being wrong — it searched for package names anywhere in the file
and failed on this package's own header comment. The rule is about import
specifiers, so the test now asserts every specifier in the built output is
relative, which catches foreign imports I would not have thought to list.

**Did not:** the reviewer judged the bridge "structurally forced but premature"
and suggested `"private": true` until something consumes it. It cannot be
private — the app consumes the *published* package here by standing instruction,
so the bridge has to ship. Its proposal to move `beltLayout` out, leaving the
bridge with no studio runtime import at all, is the strongest structural idea in
the report and is recorded for a later phase rather than taken now; it would put
F2, F3 and F14 on the side of the boundary where a renderer is allowed to know
about pixels.

**Left open deliberately:** the two publish guard scripts under `scripts/ops/`
do not inspect `devDependencies` or `peerDependencies`. That is a repo-wide gap,
not belt work, and patching it here would widen this change past what was asked.

## What the exercise cost and returned

One agent, 53 tool calls, ~179k tokens, ~9 minutes. It found a correctness bug on
the design's most important path, falsified one of my stated confidences, and
turned a documented rule into an enforced one. Every fix landed before anything
was published, which is the whole reason the review ran first.
