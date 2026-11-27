# miadi-ui-critic, pass 2 (sonnet), narrow re-check of pass 1's codes

19 of 23 fixed. U2, U11, U13 and U19 not fixed, and U2 still rated `breaks`.

Fixed: U1, U3, U4, U5, U6, U7, U8, U9, U10, U12, U14, U15, U16, U17, U18, U20, U21, U22, U23.

## Gate looks

- `door.tsx` state_as_words 0.43: no, the lock glyph sits beside the state.
- `review-list.tsx` state_as_words 0.71: partly, the denied box and "no version yet" have no glyph (U27).
- `review-view.tsx` state_as_words 0.68: partly, the denied box and "This review holds no version yet" are words alone (U27).
- `pieces.tsx` state_as_words 0.70: yes, the outcome label is words alone (U27).
- `decision-row.tsx` state_as_words 0.76: yes for the result title (U27); the "Waiting on a person" line is covered by the row's dashed glyph.
- `review-list.tsx` act_without_plan 0.41: no, search, clear, filter and show only read.
- `review-view.tsx` action_without_icon 0.57: one, the "Your sign-in" link (U28).
- `pieces.tsx` action_without_icon 0.66: yes, several reference chips are words-only links (U28).

## Findings

- U2 · `breaks` · `review-asks.tsx`, `factory-review-asks.ts`: with "other words" typed, the plan still promises a new version and offers a live confirm, then records nothing, because "Why" is in none of the keys.
- U24 · `cheap` · `decision-row.tsx`: the declined row leads with a completed check; a failed outcome keeps the dashed "awaiting a decision" glyph.
- U13 · `cheap` · the page's own id came back as a labelled field, and "operation" repeats the row title.
- U11 · `cheap` · the decision row's facts and the result box can start a wrapped line with an orphan dot.
- U25 · `cheap` · the "Episodes and circles" header wraps into two ragged columns at 400 px.
- U27 · `cheap` · states in words alone: the outcome box, the denied boxes, "no version yet", "This review holds no version yet".
- U28 · `cheap` · words-only links: "Your sign-in", and the issue, DOI, episode and web chips (moved code).
- U19 · `polish` · the wait toggle and the select below it start at different edges; the first waiting row is looser.
- U26 · `polish` · long record titles run 9 to 11 lines on the phone.
