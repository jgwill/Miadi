# What I expect the adversarial review of jgwill/Miadi#817 / #818 to find

Written before the review runs (Mia, Opus 5.5, 2026-10-19), so the delta is measurable.

1. **Enter gate gaps.** The steer route checks `tide_submit` only when `identityOf` finds a
   person. A request on the tailnet whose person is not admin may reach Enter through
   `isTrustedTailnetRequest` if `identityOf` does not map tailnet headers to a person.
   The annotate deliver route already had the same shape, so the review may call it
   consistent rather than a defect.
2. **`may("*")` on the client.** I fixed admin `*` late; the review may find another place
   (the reply annotator) that reads permissions without `*`.
3. **Thread placement.** `blockOfMark` uses the first block whose text holds the quote, so a
   quote that appears in two blocks lands on the first one, and a block mark whose stored
   quote is plannotator's stripped text may fall into "unplaced".
4. **Full screen inside the phone sheet.** `position: fixed` inside a transformed ancestor
   would be positioned against the sheet, not the viewport, during the sheet's open animation.
5. **The workflow route (lane W).** A `review-<yymmdd>-<id>` session lookup by name could
   route a brief to an unrelated live session that happens to carry that name; the brief
   text must stay free of event text.
6. **Team POST (lane T).** The ledger `by` may record "writer token" for a person who arrived
   with a cookie, and an unknown session must answer 400, not 502.
7. **Popover clipping.** Removing `overflow: hidden` from `.tide-inspector` may let long
   content (wide `<pre>` in screen view with wrap off) push the panel wider than its column.
