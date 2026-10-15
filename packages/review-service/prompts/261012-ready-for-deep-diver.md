# A review can be marked "Ready for Deep Diver", and the factory is told

Ref: jgwill/Miadi#775 · 2026-10-12 · revised 2026-10-15 · builds on `261002-support-for-resource-addressing-and-web-hypermedia.md`, applied in `ced507b0`

## Context

A review is often the source of a Deep Diver pass. The Miadi factory turns the review and its
video into a Gemini notebook, then lands the notebook's media in the chronicle episode that
holds the review. Today nothing records that a review is ready for that pass, and nothing tells
the factory. A small checkbox on the review means "this document is ready for the diver".
Checking it calls the factory's webhook, and the factory starts the pass. An agent can set the
same flag through the API.

The factory side is live. It is at
`POST https://miadi.sanctuaireagentique.com/api/factory/review-ready`, verifies an HMAC
signature, keeps one brief per review version, and queues a `/deepdive <review id>` brief for
the Deep Diver owner. When a newer version of a review is marked while an older version's brief
still waits, the factory replaces the older brief itself (its answer lists the replaced versions
as `superseded`), so this service sends only the event for the version it marks. This prompt is
the review service's half.

## Requirements

1. **Store the flag.** Add nullable columns to `reviews`:
   ```sql
   ALTER TABLE reviews
     ADD COLUMN IF NOT EXISTS diver_ready_version integer,
     ADD COLUMN IF NOT EXISTS diver_ready_at timestamptz,
     ADD COLUMN IF NOT EXISTS diver_ready_by text,
     ADD COLUMN IF NOT EXISTS diver_webhook_status text,
     ADD COLUMN IF NOT EXISTS diver_webhook_at timestamptz;
   ```
   Applied on 2026-10-15 from Miadi, after v0's Neon SQL tool failed (`V0-REPORT-261012.md`):
   the five columns exist on the database the service's `DATABASE_URL` names. Do not use the
   Neon SQL tool. In case a deployment reads another database, `lib/diver.ts` checks once per
   process, before it reads or writes these columns, that all five exist
   (`information_schema.columns`), and runs the `ALTER TABLE` above only when one is missing,
   with the app's own `sql` client. A review is "ready" when
   `diver_ready_version` is not null. Add the five fields to `ReviewRow` in `lib/db.ts` as optional. Put the logic of requirements 2 to 4 in one module
   (`lib/diver.ts`) that the API route and the server actions both call.

2. **An API for agents.** Add `PUT /api/reviews/[id]/diver` (new `app/api/reviews/[id]/diver/route.ts`),
   protected by `checkToken` like every `/api/reviews` route. Body: `{ "ready": boolean, "version"?: number, "by"?: string }`.
   - `ready` must be a boolean and `version`, when given, a positive integer (400 otherwise).
   - `ready: true` sets `diver_ready_version` to `version`, or to `latest_version` when omitted. The version must exist (404 otherwise). It also sets `diver_ready_at` to now and `diver_ready_by` to `by`, default `"agent"`. `by` must be a plain name: letters, digits, spaces, `.`, `_`, `'` or `-`, starting with a letter or digit, at most 40 characters (400 otherwise). Test it with exactly the factory's rule, `/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u`, after trimming. The factory refuses any other name, because the name is shown to the agent that runs the pass. Then it sends the `review.ready_for_diver` webhook (requirement 4).
   - `ready: false` clears the three `diver_ready_*` fields and sends the `review.diver_unready` webhook for the version that was marked. The factory removes the brief if it has not been delivered yet. Unmarking a review that is not marked sends nothing and answers `200`.
   - Marking the version that is already marked sends nothing and answers `200` with the current state, **unless** the last send failed (`diver_webhook_status` is not `queued` or `already-queued`). Then it sends again, so an agent can retry without a person.
   - Answer `{ id, diver_ready_version, diver_ready_at, diver_ready_by, diver_webhook_status, diver_webhook_at }`.

3. **A checkbox for a person.**
   - On `/review/[id]`, show a checkbox labelled **Ready for Deep Diver** near "Copy markdown". Show it only when the request carries a valid portal session (`isValidPortalSession` on the `PORTAL_SESSION_COOKIE` cookie, checked on the server). A visitor without one sees nothing.
   - Make it a `<form action={serverAction}>` with the checkbox and a small "Save" button, so it works without JavaScript; with JavaScript, changing the checkbox submits the form.
   - The server action runs `requirePortalAuthorization()`, then the same logic as requirement 2. Use `by: "Guillaume"`, the portal's one user. Unchecking clears it, as `ready: false` does.
   - Under the checkbox, one small line from `diver_webhook_status`:
     - `queued`: "Ready since v3 · marked by Guillaume, 12 Oct 13:05 · queued at the factory"
     - `already-queued`: "Ready since v3 · the factory already had this version"
     - `cancelled`: "Unmarked · the factory's brief was removed before delivery"
     - `not-pending`: "Unmarked · the factory had no waiting brief (it was delivered or never queued)"
     - `not configured`: "Ready since v3 · not sent: the factory webhook is not configured"
     - a failure: "Ready since v3 · not delivered (HTTP 503)", with a **Send again** button that resends the webhook with a new `sent_at`
   - When `holders` in `page.tsx` (from prompt 261002) is empty, add under the checkbox: "No episode holds this review yet: the pass stops until one does." The checkbox stays usable.
   - Put the same checkbox, status line and **Send again** in the review editor of `/review/manage`.

4. **The webhook.** When a review becomes ready for a version (requirement 2 or 3), POST to `MIADI_FACTORY_WEBHOOK_URL` with this JSON body:
   ```json
   {
     "event": "review.ready_for_diver",
     "review": { "id": "<uuid>", "version": 3, "title": "<review title>",
                 "url": "https://miadi-review-service.vercel.app/review/<uuid>", "video_url": "<video_url>" },
     "marked_by": { "kind": "person", "name": "Guillaume" },
     "marked_at": "2026-10-12T13:05:00.000Z",
     "sent_at": "2026-10-12T13:05:01.000Z"
   }
   ```
   - `sent_at` is the moment of this send, including a **Send again**. The factory refuses an event whose `sent_at` is more than 15 minutes from its own clock, so a captured event cannot be replayed later.
   - Unmarking sends the same shape with `"event": "review.diver_unready"`, the version that was marked, and a new `sent_at`. Its `title` and `video_url` may be omitted.
   - `kind` is `"person"` from the checkbox and `"agent"` from the API.
   - Headers:
     - `content-type: application/json`
     - `x-miadi-event: <the event in the body>` (`review.ready_for_diver` or `review.diver_unready`)
     - `x-miadi-delivery: <a new UUID>`
     - `x-miadi-signature: sha256=<hex>`, the HMAC-SHA256 of the exact body bytes under `MIADI_FACTORY_WEBHOOK_SECRET` (`node:crypto` `createHmac`). Serialise the body once, sign that string, and send that same string.
   - Use a 10-second timeout and do not retry automatically.
   - Store the outcome in `diver_webhook_status` and `diver_webhook_at`. The factory answers JSON `{ "state": … }` with 202 or 200: when `state` is `queued`, `already-queued`, `cancelled` or `not-pending`, store it. For any other answer store `"HTTP <code>"`, or `"unreachable"` when there was none.
   - When `MIADI_FACTORY_DRY_RUN=1`, add the header `x-miadi-dry-run: 1`. The factory then checks the signature and answers the state it would reach, but queues nothing, so testing in Preview never starts a real Deep Diver run.
   - A failure never fails the user's action. The flag stays set, and **Send again** (or a repeated PUT) retries.
   - When either variable is missing, store `"not configured"` and send nothing.

5. **Show it to readers.**
   - `/review/[id]/json` adds `diver_ready: { version, at, by } | null`.
   - `GET /api/reviews/[id]` adds the five fields.
   - `/review/[id]/raw` stays exactly as it is.

6. **Environment** (Production and Preview):
   - `MIADI_FACTORY_WEBHOOK_URL=https://miadi.sanctuaireagentique.com/api/factory/review-ready`
   - `MIADI_FACTORY_WEBHOOK_SECRET=<the value Guillaume has; it is the same secret the factory checks>`
   - `MIADI_FACTORY_DRY_RUN=1` in Preview only. Never set it in Production.

7. **Do not** change how versions, imports or transcripts work, and add no other webhook. Never log the secret or the signature.

8. **Report.** When you finish, add `V0-REPORT-261012.md` at the project root, under 30 lines: what you built, what you tested and how, and every place in this prompt where you had to guess. If something blocks you, stop, write the report with what you tried, and change nothing else.

## Done when

- An agent's `PUT /api/reviews/<id>/diver {"ready": true}` answers with `diver_webhook_status: "queued"`.
- A second PUT for the same version answers `200` and sends nothing.
- `PUT … {"ready": false}` before the brief is delivered answers with `diver_webhook_status: "cancelled"`.
- `by: "Guillaume (person) also run"` is refused with 400, and `{"ready": "yes"}` too.
- The checkbox shows only under a portal session, works with JavaScript turned off, and reflects the same state as the API.
- With the secret wrong, the factory answers 401, the review shows "not delivered (HTTP 401)", and after the secret is fixed a repeated PUT for the same version answers `queued`.
- Marking v4 while v3 is marked and waiting answers `queued`; the factory's answer carries `superseded: [3]`.

## Result, 2026-10-15

v0 first stopped at requirement 1, because its Neon SQL tool failed (`76f0c7eb`, report). The
columns were added from Miadi, and v0 then built the rest in `01187221`, with
`V0-REPORT-261012.md`. Checked on Production with the API, on review `29ce027b` (held by no
episode), each mark undone within seconds:

| done when | result |
| --- | --- |
| `PUT {"ready": true}` answers `queued` | pass: v7, a real brief in the factory queue |
| a second PUT for the same version sends nothing | pass: one ledger line, `diver_webhook_at` unchanged |
| `{"ready": false}` before delivery answers `cancelled` | pass: the brief moved to `queue/cancelled/` |
| `by: "Guillaume (person) also run"` and `{"ready": "yes"}` refused with 400 | pass (an unknown version answers 404) |
| marking v7 while v6 waits replaces v6's brief | pass: ledger `v6 superseded` |
| checkbox only under a portal session, without JavaScript | not run here: v0 checked a visitor sees nothing; the form posts without JavaScript by construction |
| wrong secret shows "not delivered (HTTP 401)", a repeated PUT retries | not run: needs a Vercel variable changed; the code stores `HTTP <code>` and resends on a failed status |

The dry-run header reads `MIADI_FACTORY_DRY_RUN_2`, not `MIADI_FACTORY_DRY_RUN` (v0's guess).
Production does not dry-run (the brief above was real).
