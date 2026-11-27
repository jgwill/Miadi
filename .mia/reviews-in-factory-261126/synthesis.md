# Expected and found

jgwill/Miadi#961 · the UI critic on `/reviews`, four passes on sonnet: one full, three narrow.

| expected (EXPECTATION.md) | found | by |
|---|---|---|
| two controls open a list row | not raised | neither |
| the review page is long on a phone | U7: 14 controls before the text, no state in the head | both |
| "absent" and "unknown" glyphs read alike | not raised | author only |
| `Send` means Ask and an open record | U6: an open record's glyph said nothing | both, in part |
| `History` means versions and retry | U18 | both |
| native selects break the signature | U16 raised the native file button instead | critic |

What the author did not expect, and the critic found: all four `breaks`.

- U1: a count taken over search results beside the total of all reviews.
- U2: an ask the connector answers with the earlier request, said as recorded.
- U3: a decided row removed with its outcome.
- U29: a sent-back request counted as waiting, made by the fix for U2.

U2 and U29 sit between the page and the connector's rules (idempotency keys, request standing). Neither showed in a
shot: both were read from `packages/connector/src`. The tests then covered the keys, and the walk covers a repeated
ask and an ask after a send-back.

The named fake-boundary check (the real review service against the test's fake): the walk read the live service and
every field the pages use arrived. No speaker label exists on the proof review.

Left as it is: U19 (a list row whose two 34 px links wrap sits looser than its neighbours), U31's note (the plan
prints a typed trailing slash) and U32 (the kind word is cut on a decision row at 400 px so the asker's name is
whole).
