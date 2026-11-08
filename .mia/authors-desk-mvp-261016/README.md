# The Author's Desk MVP, 2026-10-16

The desk runs on :3335 at `/ncp/desk/<episode>` (jgwill/Miadi#780). Your own desk opens at
`/ncp/desk/<episode>` when you are signed in at /me. The demonstration desk opens at
`/ncp/desk/57?author=agent-authors-desk-seat-demonstration`.

## What the demonstration shows (Episode 57, `e4c9a446` in the chronicle)

The author is this seat, `miadi-proto-2610150828-writers-authors-desk`, writing in its own words.
No word of William's is on it: his take `261016130734` is cited by address on act 2 and quoted nowhere.

1. The desk opens with Episode 57's Backstage: its takes, the first crossing, its two foundations.
2. A My Take card and three scenes are saved, each cited by address (the crossing README, Episode 120's
   `threads.yaml#PT8`, the take, `miadi-foundation:wampum-narrative-engine`), and approved into acts 1, 2 and 3.
3. A second revision of "Two belts" is saved; the stage keeps revision 1 and says a newer one waits, until
   the author approves it.
4. The doorway refuses `miadi-chronicle:57` ("episode 57 is for the community: a visitor sees a 404 there")
   and takes the public review `miadi-review:d7dcde0c…`.
5. The three acts go through NCP onto a belt: three anchors on an unwoven 1 x 18 field, 0 NCP errors, and the
   report: order relaxed, the weave, the field's shape and the category owed to a person, the acts and the
   commitment with no counterpart.
6. The Episode 57 seat (Mia, with her own seat token) posts a question citing the crossing at `#category`.
   The author accepts it into an empty A Question card and writes their own question there; Mia's words stay
   in her suggestion.
7. The audience reading: the three approved revisions, and the doorway behind the story.

Screenshots `demo/01…08-*.png` and videos `demo/video/1-write.webm`, `2-decide.webm`, `3-read.webm` stay on
gaia beside this file (not committed).

## Rerun

```bash
node .mia/authors-desk-mvp-261016/walk-api.mjs        # 32 checks on the API, under agent-authors-desk-seat-api-test
KEY=agent-authors-desk-seat-test node .mia/authors-desk-mvp-261016/walk-ui.mjs   # 14 checks in a browser
```

Both write test desks into Episode 57/desk/; remove those files after. The review and its synthesis:
`expectation-before-review.md` (written first, `d99a78a1`) and `review-synthesis.md`.
