# Five corrections to the v3 review-kind implementation

Ref: jgwill/Miadi#818 · 2026-10-27 · corrects what v0 built from `261026-review-kind-and-workflow-v3.md`

The v3 implementation was checked against a local copy of the app, with the real database and the factory in dry-run. These all worked: the Kind select listing the factory's four kinds, Jev's suggestion and **Use suggestion**, Start and Withdraw, the pending lock, editor keys (wrong key, sign-in, the abilities shown, revoke, 403 after revoke, no access to another review or to `/review/manage`), the speakers and the transcript turns in `/review/[id]/json`, and a version saved by an editor and read back. Five things were wrong. They are fixed in jgwill/Miadi (`packages/review-service/app`), and this prompt carries the same changes so your next version keeps them.

## 1. A first import left the review at version 0

`importMarkdownVersion` in `lib/reviews-store.ts` creates the review and its first version in one SQL statement. The `UPDATE reviews SET latest_version = …` in that statement cannot see a row created by the same statement, so a new review kept `latest_version = 0`. **Start workflow** then failed with "Version must be a positive integer.", and the error page showed. One real review was affected (`1ec1971a-4914-4033-9608-4414cab955a2`). Its row has been repaired.

Fix: after the statement, run
```ts
await sql`UPDATE reviews SET latest_version = ${version.version}, updated_at = now()
  WHERE id = ${version.review_id} AND latest_version < ${version.version}`
```

## 2. The schema check never ran, and it did not create anything

`ensureWorkflowSchema` in `lib/workflow.ts` was never called, and it threw when columns were missing. Requirement 1 asks for a check once per process that creates what is missing with the app's own `sql` client.

Fix: when the twelve columns or `review_editors` are missing, run requirement 1's `ALTER TABLE … ADD COLUMN IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS review_editors`. Call `ensureWorkflowSchema()` at the entry points, not inside the library functions, so the unit tests keep their mocks:
- `workflowApi`;
- the speakers route;
- every action in `app/review/manage/workflow-actions.ts` and `app/review/[id]/editor/actions.ts`;
- the editor page, the edit-redirect page and `/review/manage`;
- `ReviewOwnerControls`.

## 3. The owner's name must be one the factory accepts

The Deep Diver actions and the workflow actions sent `process.env.PORTAL_USER` as the name. The factory refuses any name that is not a plain name. A `PORTAL_USER` such as an email would make every owner start, withdraw and Deep Diver mark answer 400.

Fix: add `ownerName()` in `lib/workflow.ts`. It returns `PORTAL_USER` when it passes `personNamePattern`, and otherwise "Guillaume", the portal's one user. Use it in `ownerActor()`, in both Deep Diver owner actions and in `app/review/manage/workflow-actions.ts`.

## 4. `null` clears a suggestion without a confidence

`PUT /api/reviews/[id]/kind-suggestion {"kind": null}` answered 400 "Confidence must be between 0 and 1." Requirement 5 says null clears it.

Fix: when `kind` is null, require neither `confidence` nor `by`, and store nulls in all four fields.

## 5. The state line repeated "not sent"

A status of `not sent · endpoint outside the factory` was shown as "v2 · not sent (not sent · endpoint outside the factory)".

Fix: when the status starts with "not sent", the line is `v<N> · <status>`.

## Tests

Add to `lib/workflow.test.ts`:
- `null` clears a suggestion, with no confidence and no name;
- a suggested kind without a confidence is still refused;
- `ownerName()` keeps "miadi" and turns "jgi@jgwill.com" into "Guillaume".

`tsc --noEmit` and `vitest run` (22 tests) pass on the corrected code.

## Do not

Change anything else. Add one line to `V0-REPORT-261026.md` for these corrections.
