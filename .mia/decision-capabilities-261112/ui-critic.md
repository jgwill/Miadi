# UI critic, pass 3 and last (miadi-ui-critic), jgwill/Miadi#993

Read against the shots in `shots/` (a fixture dev server on port 3399 and an isolated connector on port 3398, never :3335). Passes 1 and 2 are in `ui-critic-pass1.md` and in the findings the brief to this pass quotes. No finding breaks. Eight earlier findings: five resolved or reduced, and the connector's approval page, walked for the first time, adds five `should`. The reviewer read the shots and the three source files and ran no browser, so contrast is computed from the colours in the files.

## The eight

- **U1** resolved on /research. The filing sentence is its own block with a FilePlus2 glyph, 14 px #f9f9f9 against 13 px dim above it. The same sentence on the approval page was untouched and is carried as U19.
- **U15** resolved. The glyph sits in a titled span with `role="img"` and an aria-label (`page.tsx:106-108`). The touch case is U23.
- **U10** resolved. The six approval shots show no overflow, the arrow is gold, the unread reason is red, and `.caps .row` now wins over the page's global `.row` margin. What remains is U25.
- **U17** resolved at `app/research/page.tsx:353`. The aria-label carries the name, kind, facts, "no row yet", dependents and "open its page in a new tab".
- **U2, U8, U16, U18** are still open, reduced to `nit`, and blocked below. U18 is resolved on /research and open on the approval page.

## Findings

**U19** [should] 7-approve-completion-dark-1280, -dark-400 and -light-400, the second paragraph under "Not approved yet: decide here" (`approve.ts`, `consequenceOf` calling `completionEffect`). The most consequential fact gets a line of its own and is never buried. Filing 5 holdings in episode 568 (miadi-chronicle://568) sat mid-paragraph between "No pane is closed." and "Declining records your refusal", 8 lines at 1280 and 15 at 400, and the names broke at hyphens. The same capabilities appear as rows right below.

**U20** [should] 6-approve-mission-* and the 7-* shots, the four decision buttons. A button whose only content is words is a defect, and /research gives every choice a glyph. Four identical outline word buttons; on a mission `primary` is withheld, so none reads as the act. At 1280 "Decline" drops alone to a second row.

**U21** [should] 7-approve-completion-*, the "Approve and run" button. The confirm names the act that will happen, and /research's confirm on the same record says "Approve". On a session ending the button says "run", and nothing runs.

**U22** [should] 6-approve-mission-dark-1280 and 7-approve-completion-dark-1280, above the fold. The app's decision row leads with the title. A signed-in decider sees consequences, capabilities and provider, but not the mission's title or task, nor the session's result. Those sit in the closed "What exactly is asked", which opens onto a raw JSON dump. The person arrives from a named card, so this is `should` and not `breaks`.

**U23** [should] 5-capability-page-400, Missions row 1 (red TriangleAlert, "Session ending · changed it · 2026-11-12"). State readable at a glance: the tooltip and aria-label are in, but `title` shows on hover only, and 400 px is a phone. The one state a person must act on ("approved, its holdings were not all filed") is a red triangle with nothing visible saying why.

**U2** [nit] 4-session-ending-open-* and 7-approve-completion-*, row `@miadi/not-yet-in-the-registry` ("unchanged · not filed · no row yet"). "not filed" now reads first (bold #f9f9f9 on #202020, 15.5:1) but is still a word with no glyph. On the approval page the dot before it was also bold and full-foreground, because `strong::before` inherited colour and weight.

**U8** [nit] 5-capability-page-400, Missions rows 1, 2, 3, 4 and 6. "changed it" did not stop the wrap: five of six rows still push the date to a third line that opens with "·". The cause is `.miadi-facts > * + *::before` (`app/globals.css:216`), which also opens "· 12 Nov" in the header of every decision row at 400. Rows are even to within one line.

**U16** [nit] 4-session-ending-open-400 and 2-run-request-open-400, capability rows, and 7-approve-completion-dark-400. Facts no longer break inside a fact and the "it" orphan is gone. Wrapped lines still open with "·". /research rows alternate 54 and 71 px. Same root as U8.

**U18** [nit] the approval page's all-read summary (`capabilities-html.ts`). /research draws CircleCheck there and the approval page's all-read line had none. Source only: the fixture always has an unread commit.

**U24** [nit] 5-capability-page-1280 and -400, Missions rows 4 to 6 (Scale), against 1-decisions-list-* (dashed ring on the same three records). `SKILL.md` has no Scale and still says CircleDashed, so the next reader will flag it. The reason is sound and in a comment on the page.

**U25** [nit] 7-approve-completion-dark-1280 and -400, the commit block and capability rows. Commit lines are bare text where /research draws bordered rows; the partial-warning sentence is body-coloured with only the glyph red; `.how` facts are system-ui sans where the page's own facts are mono.

Measured and fine, on the approval page: #ffd700 on #141311 is 13.2:1, #7a4a00 on #fbfaf7 is 7.17:1, #b3ada4 on #141311 is 8.34:1 and #5b5650 on #fbfaf7 is 6.96:1; `--err` #ff7b72 on #141311 is 7.4:1 and #b00020 on #fbfaf7 is 7.0:1. In the light scheme a linked and an unlinked name differ only in hue, so the right-edge arrow is the only cue that a row opens.

COUNTS breaks=0 should=5 nit=6

## After this pass (the seat that wrote the change)

Fixed on the connector's approval page, in `.ts` files the UI gate does not read: U19 (the filing sentence on a line of its own with a FilePlus2 icon, above the decline sentence), the bold dot of U2, mono facts of U25, and the all-read glyph of U18. Walked again: 7-approve-completion-dark-400 shows the filing line on its own, no overflow in any of the six approval shots.

Left open: U20, U21, U22 (they concern the connector page's existing decision form, not what this change drew), U23, U8, U16, U24 and the rest of U25.
