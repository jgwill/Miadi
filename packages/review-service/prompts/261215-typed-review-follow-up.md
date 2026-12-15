# Follow-up: three adjustments to the typed review door

Ref: jgwill/Miadi#1182. This continues `prompts/261214-screenwalk-review-type.md`, which you implemented on 2026-12-14. That work is deployed and works: the factory published walk 2612101406 as review `a29e5bb9-eeb1-4a00-900d-254c4eefacd4` through `PUT /api/reviews/typed/screenwalk/2612101406` (201 `created`), and the page, the JSON and the hiding from lists and the feed behave as asked. Keep all of it. Change only the three things below.

## 1. Show the title once on a typed review's page

The factory's page begins with `# <title>`, so that the Markdown makes sense when copied on its own. The reader page already shows the title as its `<h1 class="miadi-title">`, so a typed review shows the title twice.

- In `app/review/[id]/page.tsx`, for a typed review only (`typedInfo(versions[0]?.data)` is not null): when the first non-blank line of the shown version's Markdown is an H1 whose text, trimmed, equals the shown title, render the body without that line.
- Leave the stored Markdown, the copy-Markdown button, `/review/<id>/json` and `/review/<id>/raw` unchanged. They keep the H1.
- Reviews that are not typed render exactly as they do now.

## 2. Say what the page is written from

The meta line now reads "Written by the Miadi Factory from its subject, revision 1 · Dec 15, 2026", and the date repeats the line above it. Write instead, with the values of the shown version:

> Written by the Miadi Factory from miadi-screenwalk:2612101406, revision 1.

That is `typed.subject` and `typed.subject_revision`, and no date.

## 3. Adopt only a review of the same video

In `lib/typed-store.ts`, `publishTyped` adopts the review named by `adopt` whenever it has no type. A wrong `adopt` would then turn the review of another video into this subject's review. Add one rule to the `decision` CTE, before `'adopted'`:

- When the target has no type, and the target's `video_id` is not null, and the request has a video id that differs from it, the outcome is `'taken'` (409, as now).

A target with no video, or with the same video id, is adopted as now. The lookup by video id is not affected, since it finds only reviews of the same video.

## Tests

Add these tests next to the existing ones (`vitest run` must stay green, 96 tests today):

- `page.tsx` logic: put the H1 rule in a small pure function in `lib/typed-review.ts` (for example `withoutLeadingTitle(markdown, title)`) and test it: an equal H1 is removed, a different H1 is kept, a body with no H1 is unchanged, and leading blank lines are skipped.
- `typed-store.test.ts`: check that the SQL text sent for the write contains the new video rule. The rule itself runs in Postgres and the mock cannot run it.

## Out of scope

- No new table, column, secret or route.
- No change to the request body, the answers (`created`, `adopted`, `updated`, `unchanged`, 409 `stale`/`taken`, 400) or the visibility rules.
- No change to external (Gemini or imported) reviews.

## Report

Write `V0-REPORT-261215.md` at the root of the app: what changed, file by file, and the test run's last lines.
