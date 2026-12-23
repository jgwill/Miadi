# v0 prompt: a screenwalk review is on no public page

A screenwalk review (`data.type` is `screenwalk`) with `visibility: link` opens to whoever has its link. No public page, index or feed shows it (D11 of `rispecs/screenwalk-entry-door/09-screenwalk-review-type.spec.md`).

## Change

1. Every page that lists reviews with no sign-in, and the feed, shows only the reviews whose latest version carries no `data.type`. `listReviews(..., includeTyped = false)` is written to do it. Make sure each page uses it and that what it returns is what the page shows.
2. The count and the sort options work on the reviews that remain.
3. The manager, behind its sign-in, still lists every review.
4. A review with `visibility: link` still opens by its link with no sign-in.

## Check

- A test creates one review with no type, one of type `screenwalk` with `visibility: link` and one with `visibility: private`. Each public list and the feed show the first only.
- The manager shows the three.
