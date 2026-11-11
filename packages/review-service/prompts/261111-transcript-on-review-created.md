# A review made on the site or through the API asks the factory for its transcript

Ref: jgwill/Miadi#995 · 2026-11-11 · builds on `261111-transcript-provenance.md` and follows the pattern of `261012-ready-for-deep-diver.md` and `261019-review-kind-and-workflow.md`. This is an implementation request for v0. Keep every existing behaviour of every route.

## Context

A review is made in two ways. Through the Miadi connector, the connector stores the video's YouTube captions as the review's transcript. Through the site (the "create a review" form) or the API (`POST /api/reviews`, an agent, an iOS Shortcut), nothing stores one, so the review has none and everything that works from the transcript has nothing to read.

This service cannot fetch captions itself: it runs on Vercel with no yt-dlp, and an empty `POST /api/reviews/{id}/transcript` asks Gemini, which costs money and is not wanted. The factory host can fetch them. It already receives this service's signed webhooks for Deep Diver (`/api/factory/review-ready`) and for workflows (`/api/factory/review-workflow`). This prompt adds one more event of the same kind: a review that holds no transcript asks the factory for one. The factory's receiving route and the job that acquires and stores the transcript are built on the Miadi side and are not part of this request.

## What to change

1. **Two columns.** Add nullable columns to `reviews`:
   ```sql
   ALTER TABLE reviews
     ADD COLUMN IF NOT EXISTS transcript_webhook_status text,
     ADD COLUMN IF NOT EXISTS transcript_webhook_at timestamptz;
   ```
   Do not use the Neon SQL tool. As `lib/diver.ts` does, check once per process, before the columns are read or written, that both exist (`information_schema.columns`), and run the `ALTER TABLE` above only when one is missing, with the app's own `sql` client. Add both to `ReviewRow` in `lib/db.ts` as optional.

2. **One module, `lib/transcript-request.ts`.** `requestTranscript(review, { by, kind })` does nothing and returns when the review already holds a transcript. Otherwise it sends the event with `sendFactoryWebhook` and stores the outcome in `transcript_webhook_status` and `transcript_webhook_at`.
   - URL: `new URL("/api/factory/review-transcript", process.env.MIADI_FACTORY_WEBHOOK_URL)`, built as `endpointFor` builds the workflow URL: the factory's origin only, never a URL taken from a request or from the database. With `MIADI_FACTORY_WEBHOOK_URL` unset, the status is `not configured` and nothing is sent.
   - Event name `review.transcript_needed`. Body:
     ```json
     { "event": "review.transcript_needed",
       "review": { "id": "…", "video_id": "…", "video_url": "…", "latest_version": 1, "title": "…" },
       "reason": "created" | "resend" | "backfill",
       "requested_by": { "kind": "person" | "agent", "name": "…" },
       "sent_at": "…" }
     ```
   - Success states the factory answers with: `queued`, `already-queued`, `already-present`. Anything else is stored as it is returned (`HTTP 503`, `unreachable`).
   - The receiver is idempotent. It may be called twice for one review (the connector also stores a transcript after its own create), and it answers `already-present` when one exists. Send once per creation; do not retry in a loop.

3. **Where it is called.** After a review exists, and only after the response to the caller is ready, so a slow or down factory never slows or fails a creation. Use `after()` from `next/server`. A failed send is recorded in `transcript_webhook_status` and is never an error to the caller.
   - `POST /api/reviews` when it creates a review (`reused: false`, status 201), and also when it answers `reused: true` for a review that holds no transcript.
   - The site's `createReview` server action in `app/review/manage/actions.ts`, with `by: "Guillaume"`, `kind: "person"`.
   - `POST /api/reviews/import`, when it creates a review for a video.
   - Use `by: "agent"`, `kind: "agent"` for the routes. The responses of these routes do not change.

4. **An API to send again.** Add `POST /api/reviews/[id]/transcript-request`, protected by `checkToken`. Body: `{ "reason"?: "resend" | "backfill", "by"?: string }`, where `by` is a plain name as in `lib/diver.ts`. It answers `{ id, has_transcript, transcript_webhook_status, transcript_webhook_at }`. A review that holds a transcript answers `200` with `transcript_webhook_status` unchanged and sends nothing. A review that does not hold one sends the event and answers with the new status.

5. **Reads.** Add `transcript_webhook_status` and `transcript_webhook_at` to `GET /api/reviews/[id]`, next to `has_transcript`. Add `has_transcript` to each row of `GET /api/reviews`, and an optional `has_transcript=false` filter, so an agent can ask for the reviews that still need one and call requirement 4 for each. That is the backfill.

6. **A line on the review page.** On `/review/[id]`, under the transcript section (or where the transcript would be), one small line from `transcript_webhook_status`, shown only with a valid portal session:
   - `queued`: "Transcript requested from the factory · 11 Nov 02:40"
   - `already-queued`: "Transcript already requested · the factory is on it"
   - `already-present`: nothing
   - `not configured`: "Transcript not requested: the factory webhook is not configured"
   - a failure: "Transcript not requested (HTTP 503)", with a **Send again** button, a `<form action={serverAction}>` that runs `requirePortalAuthorization()` and then requirement 2 with `reason: "resend"`, `by: "Guillaume"`.
   - A review that holds a transcript shows nothing. This line is the one part that can be dropped.

## What stays

An empty `POST /api/reviews/{id}/transcript` still asks Gemini, and nothing in this request calls it. No version is created, no title or review identity changes, and no transcript is overwritten. Deep Diver and workflow routes, their columns and their events are unchanged. Creating a review never fails or waits because of this event.

## How to know it worked

- With the webhook configured, `POST /api/reviews` with a new video answers exactly as before, and a few seconds later `GET /api/reviews/{id}` shows `transcript_webhook_status: "queued"` and a `transcript_webhook_at`.
- Creating a review from the site form does the same, and the review page shows "Transcript requested from the factory".
- With `MIADI_FACTORY_WEBHOOK_URL` unset, creation works and the status is `not configured`.
- With the factory down, creation still answers 201 and the status reads `unreachable` or `HTTP 5xx`. **Send again** or `POST /api/reviews/{id}/transcript-request` sends it once more.
- A review that already holds a transcript sends no event.
- `GET /api/reviews?has_transcript=false` lists only reviews with no transcript.
