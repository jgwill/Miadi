# Suspended prompt: review workflows and editors

Status: **Suspended — do not implement yet.** This file preserves the exact prompt received so work can resume after a revised prompt answers the points below.

## Questions for the next revision

1. If a workflow is pending and the review kind changes, should withdrawal use the originally requested kind or should kind changes be blocked until withdrawal?
2. How should a restricted editor reach `/review/[id]/editor` without gaining access to the owner-only `/review/manage` interface?
3. If withdrawal cannot reach the factory, should local workflow state remain pending so the exact version and kind can be retried?
4. Please provide the explicit ability required for every review mutation, especially transcript create/edit/overwrite operations.

## Exact prompt received

# A review has a kind, a list of editors, and a button that starts its kind's workflow in the factory

Ref: jgwill/Miadi#818 · 2026-10-19 · builds on `261012-ready-for-deep-diver.md` (applied in `01187221`)

## Context

Today a review reaches the factory one way: the **Ready for Deep Diver** checkbox, which signs
`review.ready_for_diver` and posts it to `MIADI_FACTORY_WEBHOOK_URL` (`lib/diver.ts`,
`sendWebhook`). Guillaume also knows, review by review, what kind of review it is and so which
work it should start. Review `a425d070` is a screenwalk of a Miadi interface in which he says
what should change: that kind goes to a seat that turns it into implemented changes. He also
wants control over who may edit a review: today the portal has one user (`PORTAL_USER`), and
everyone with the portal session may change every review.

The factory side is live with this prompt. `GET <factory>/api/factory/review-workflow` answers
the kinds it runs, and `POST` to the same path takes `review.workflow_requested` and
`review.workflow_withdrawn`, signed exactly as the diver event is, and queues one brief per
review, kind and version. The factory's base is the origin of `MIADI_FACTORY_WEBHOOK_URL`, so
this prompt needs no new variable: the workflow URL is
`new URL("/api/factory/review-workflow", process.env.MIADI_FACTORY_WEBHOOK_URL)`. This prompt is
the review service's half.

## Requirements

1. **Store the kind, the workflow state and the editors.** In a new module `lib/workflow.ts`,
   check once per process, as `ensureDiverSchema` does in `lib/diver.ts` (do not use the Neon SQL
   tool), and create what is missing with the app's own `sql` client:
   ```sql
   ALTER TABLE reviews
     ADD COLUMN IF NOT EXISTS kind text,
     ADD COLUMN IF NOT EXISTS workflow_version integer,
     ADD COLUMN IF NOT EXISTS workflow_requested_at timestamptz,
     ADD COLUMN IF NOT EXISTS workflow_requested_by text,
     ADD COLUMN IF NOT EXISTS workflow_status text,
     ADD COLUMN IF NOT EXISTS workflow_at timestamptz;
   CREATE TABLE IF NOT EXISTS review_editors (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     review_id uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
     name text NOT NULL,
     key_hash text NOT NULL UNIQUE,
     abilities text[] NOT NULL DEFAULT ARRAY['edit'],
     added_by text NOT NULL,
     added_at timestamptz NOT NULL DEFAULT now(),
     revoked_at timestamptz
   );
   ```
   Add the six fields to `ReviewRow` in `lib/db.ts` as optional.

2. **The kinds come from the factory.** `getReviewKinds()` in `lib/workflow.ts` fetches
   `GET <factory>/api/factory/review-workflow` with a 5-second timeout and keeps the answer for 5
   minutes in memory. The answer is `{ events, kinds: [{ kind, label, description, workflow, seat, team, team_note? }] }`.
   When the factory cannot be reached, use this fallback list and say under the select
   "the factory did not answer; these are the kinds it ran on 2026-10-19":
   - `ui-screenwalk`, "Interface screenwalk": "A person walks a Miadi interface on screen and says what should change in it."
   - `deep-diver`, "Deep Diver": "The review and its video become a notebook whose media land in the episode that holds the review."
   A review's kind is one of these `kind` values or null. Refuse any other value with 400.

3. **Who may change a review.** One function, `canChange(reviewId, ability)`, used by every server
   action and page control that changes a review: saving or importing a version
   (`saveReviewEdit`, `saveReviewEditInline` in `app/review/manage/actions.ts`), the kind, Ready
   for Deep Diver (`updateManagedDiver`, `updateDiverFromPortal`) and the workflow.
   - The portal session (`requirePortalAuthorization`) is the owner. The owner may do everything,
     including adding and revoking editors, and is named `PORTAL_USER` wherever a name is shown.
   - An editor is a row of `review_editors`, for one review, with a name and abilities. The owner
     adds one from the review's editor in `/review/manage`: a name (the factory's rule,
     `/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u` after trimming, 400 otherwise) and the abilities
     to give, each a checkbox with only `edit` checked by default. Under `workflow` and `diver`
     the form says "Starts work by an agent in the factory", because those two send the review
     to a seat that acts on it. The service makes a random key (32 bytes, base64url), stores only its SHA-256 as
     `key_hash`, and shows the key once with the sentence "Give this key to <name>. It is shown
     once." The owner can revoke an editor (`revoked_at`), and the list shows each editor's name,
     abilities, who added them and when.
   - An editor opens `/review/[id]/editor`, enters the key, and gets an HttpOnly, Secure,
     SameSite=Lax cookie `miadi_review_editor` holding the editor id, signed with HMAC like
     `createPortalSessionToken`, expiring in 30 days. A revoked editor's cookie stops working at
     once, because `canChange` reads the row each time.
   - Delete stays with the owner and the API token. The API (`checkToken`) keeps every right it has.
   - A visitor with neither sees no control at all on `/review/[id]`.

4. **Choose the kind.** On `/review/[id]` next to the Ready for Deep Diver control, and in the
   review editor of `/review/manage`, a select labelled **Kind** lists the kinds by `label`, with
   each `description` under it, plus "none". It is a `<form action={serverAction}>` with a small
   "Save" button, working without JavaScript. It needs the ability `kind`.
   For agents: `PUT /api/reviews/[id]/kind` with `{ "kind": "<kind>" | null }`, behind `checkToken`.

5. **Start the workflow.**
   - When the review has a kind other than `deep-diver`, show a button **Start workflow** under the
     select, for the ability `workflow`. It sends `review.workflow_requested` for the latest
     version, records `workflow_version`, `workflow_requested_at` and `workflow_requested_by` (the
     owner's name or the editor's), and shows the state. When a version was already sent, the
     button reads **Withdraw**, which sends `review.workflow_withdrawn` for that version and clears
     the three fields. A newer version since the one sent shows "v<N> is newer: Start workflow
     again", which sends the event for the newer version (the factory replaces the waiting brief).
   - When the kind is `deep-diver`, there is no second button: the existing Ready for Deep Diver
     checkbox is that kind's workflow.
   - For agents: `POST /api/reviews/[id]/workflow` with `{ "start": boolean, "version"?: number, "by"?: string }`,
     behind `checkToken`, `by` checked with the factory's rule (default `"agent"`), the same logic.
   - The body, serialised once, signed once, sent as that same string:
     ```json
     {
       "event": "review.workflow_requested",
       "kind": "ui-screenwalk",
       "review": { "id": "<uuid>", "version": 2, "title": "<review title>", "video_url": "<video_url>" },
       "requested_by": { "kind": "person", "name": "Guillaume" },
       "requested_at": "2026-10-19T18:00:00.000Z",
       "sent_at": "2026-10-19T18:00:01.000Z"
     }
     ```
     `kind` in `requested_by` is `"person"` from the page and `"agent"` from the API. Withdrawing
     sends the same shape with `"event": "review.workflow_withdrawn"`; its title and video_url may
     be omitted. `sent_at` is the moment of this send.
   - Headers and sending exactly as `sendWebhook` in `lib/diver.ts` does today: `content-type`,
     `x-miadi-event`, `x-miadi-delivery` (a new UUID), `x-miadi-signature: sha256=<hex>` under
     `MIADI_FACTORY_WEBHOOK_SECRET`, the dry-run header under the same condition the diver uses, a
     10-second timeout, no automatic retry. Move the shared part of `sendWebhook` into a helper
     both modules call; do not change what the diver sends.
   - Store the outcome in `workflow_status` and `workflow_at`: the factory answers `{ state }`
     with 202 or 200, and `queued`, `updated`, `already-queued`, `cancelled` and `not-pending` are
     stored as they are. Any other answer is stored as `"HTTP <code>"`, no answer as
     `"unreachable"`, a missing variable as `"not configured"`. A failure never fails the action,
     and **Send again** resends with a new `sent_at`.
   - The state line, under the button:
     - `queued`: "v2 sent by Guillaume, 19 Oct 18:00 · queued at the factory"
     - `updated`: "v2 sent again · the factory updated its waiting brief"
     - `already-queued`: "v2 · the factory already had this version"
     - `cancelled`: "Withdrawn · the factory removed its brief before delivery"
     - `not-pending`: "Withdrawn · the factory had no waiting brief (it was delivered or never queued)"
     - a failure: "v2 · not delivered (HTTP 503)", with **Send again**

6. **Show it to readers.** `/review/[id]/json` adds `kind` and `workflow: { version, at, by, status } | null`.
   `GET /api/reviews/[id]` adds the six fields. `/review/[id]/raw` stays exactly as it is. The
   editor list and keys are never in any public answer.

7. **Do not** change how versions, imports, transcripts or the diver flag work, add no other
   webhook and no new environment variable. Never log the secret, a signature or an editor key.

8. **Report.** Add `V0-REPORT-261019.md` at the project root, under 30 lines: what you built, what
   you tested and how, and every place where you had to guess. If something blocks you, stop,
   write the report with what you tried, and change nothing else.

## Done when

- The Kind select on review `a425d070-fc40-43a1-8a26-024a290e8c95` lists "Interface screenwalk"
  and "Deep Diver" from the factory, and saving "Interface screenwalk" survives a reload.
- **Start workflow** on it, with the dry-run header set in Preview, answers `queued` and shows the state line.
- Without the dry-run header, a second Start for the same version answers `already-queued`, and
  **Withdraw** answers `cancelled`. Under the dry-run header the factory writes nothing, so a second
  Start answers `queued` again; test this pair against Production with Guillaume's word only,
  because a real Start queues a brief that a seat will work.
- An editor added with only `kind` can change the kind and cannot start the workflow, save a
  version or delete; after revoking, the same cookie changes nothing.
- A visitor sees no Kind select, no Start workflow and no editor list.
- `PUT /api/reviews/<id>/kind {"kind": "podcast"}` answers 400, and `POST /api/reviews/<id>/workflow
  {"start": true, "by": "Guillaume (person) also run"}` answers 400.
