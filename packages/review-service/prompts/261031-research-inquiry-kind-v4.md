# A review can be of the kind research-inquiry: one more kind from the factory, with no change to how kinds save or start (v4)

Ref: jgwill/Miadi#889 (prepared, not published) · 2026-10-31 · builds on `261026-review-kind-and-workflow-v3.md` and `261027-review-kind-v3-corrections.md`

Apply this after the v3 prompt and its five corrections. v3 already reads the kind list from the factory, so most of the new kind arrives without code. Two things need your change: the fallback list, and the tests that prove the kind saves without starting anything.

## Context

The factory now lists five kinds. The fifth is new:

- `research-inquiry`, "Research inquiry screenwalk": "An academic inquiry walked on screen: its questions, methods, sources and relations, surveyed into a proposed second version. It asks for no interface change."

Its workflow surveys an academic inquiry. It does not write an interface change spec, and it does not start Deep Diver. It stops at a proposed second version that the owner approves before anything is imported.

The factory answers `GET /api/factory/review-workflow` with `"seat": "new-per-review"` for this kind, as for the other kinds without a standing seat.

## Requirements

### 1. The fallback list gains the kind

`fallbackKinds` in `app/lib/workflow.ts` lists the kinds for the case where the factory does not answer. Add `research-inquiry` at the end, with the same `label` and `description` as the factory's text above, byte for byte. The factory's text is the one that shows when the factory answers. Keep the four existing entries as they are.

Under the Kind select, the line "the factory did not answer; these are the kinds of 2026-10-26" stays as it is. Do not change its date.

### 2. Nothing else in the kind flow changes

- The Kind select lists whatever `getReviewKinds()` returns. No code names the new kind.
- `ReviewWorkflowControl` shows **Start workflow** for `research-inquiry` the way it does for the other kinds that are not `deep-diver`. It sends `review.workflow_requested` with the kind `research-inquiry`, the latest version, and the review's current kind, as in v3.
- Saving a kind, and storing a suggested kind, never starts a workflow. This holds for `research-inquiry` as it does for every kind (v3, requirement 5).
- Withdraw, the pending lock and the 409 stay as they are in v3.

### 3. The factory's standing seat is not a review seat

The factory may name a standing seat for this kind through its own environment. The review service never names a seat. It sends the kind and the review, and the factory decides where the brief goes. Do not show a seat name, and do not add a seat field to the review service.

### 4. Tests

Add to `lib/workflow.test.ts`:
- `fallbackKinds` lists five kinds, and the fifth is `research-inquiry` with the text above;
- when `getReviewKinds()` receives the factory's list with `research-inquiry`, it returns that list and the fallback flag is off;
- saving `research-inquiry` as a review's kind sends no request to the factory, and it stores the kind only;
- starting the workflow for a review of kind `research-inquiry` sends one `review.workflow_requested` event whose `kind` is `research-inquiry`.

`tsc --noEmit` and `vitest run` pass on the changed code. Report the number of tests before and after.

### 5. Report

Add one line to `V0-REPORT-261026.md`: "v4 (261031): research-inquiry added to the fallback list; tests added; no other change."

## Do not

- Do not change the four existing kinds, their labels or their descriptions.
- Do not add a review editor, a reference card or a second version import. Those are other prompts.
- Do not store a seat, a session name or a factory URL in the review.
- Do not publish this change, and do not deploy the review service from here. Guillaume gives this prompt to v0.

## Done when

- The Kind select, with the factory answering, offers five kinds, and the fifth is research-inquiry.
- With the factory down, the fallback list offers the same five.
- Saving research-inquiry starts nothing: the factory receives no request until **Start workflow** is pressed.
- The tests in requirement 4 pass.
