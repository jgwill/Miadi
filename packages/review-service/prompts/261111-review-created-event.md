# A created review is announced to the factory as a `review.created` event

Ref: jgwill/Miadi#995 · 2026-11-11 · replaces the earlier draft `261111-transcript-on-review-created.md`, which was never applied · uses the signed webhook of `261012-ready-for-deep-diver.md`. This is an implementation request for v0. Keep every existing behaviour of every route.

## Context

A review is made in several ways: the site's create form, `POST /api/reviews` (an agent, an iOS Shortcut), `POST /api/reviews/import`, and the Miadi connector. The factory needs to know that a review exists, whichever way it was made. Its first reaction is to make sure the review holds its video's transcript, which this service cannot fetch: it has no yt-dlp, and an empty `POST /api/reviews/{id}/transcript` asks Gemini, which is not wanted. Other reactions will subscribe to the same fact later.

So this service announces a fact, `review.created`. It does not ask for any particular work. The factory records the fact, then decides what to do with it.

The event's shape is defined once, in the npm package `@miadi/hooks-core` (0.6.0 or later), which both sides install: `buildReviewCreatedEvent` builds it here, and the factory reads it with the same package. The factory derives the event's identity itself, so a review announced twice is recognised and nothing runs twice.

## What to change

1. **Dependency.** `pnpm add @miadi/hooks-core@^0.6.0`. It is CommonJS with no dependencies of its own. Import it only from server code: routes, server actions and `lib/`.

2. **Two columns.** Add nullable columns to `reviews`:
   ```sql
   ALTER TABLE reviews
     ADD COLUMN IF NOT EXISTS created_event_status text,
     ADD COLUMN IF NOT EXISTS created_event_at timestamptz;
   ```
   Do not use the Neon SQL tool. As `lib/diver.ts` does, check once per process, before the columns are read or written, that both exist (`information_schema.columns`), and run the `ALTER TABLE` above only when one is missing, with the app's own `sql` client. Add both to `ReviewRow` in `lib/db.ts` as optional.

3. **One module, `lib/review-events.ts`.** `announceReviewCreated(review, { by, kind })` builds the event at the moment it sends it, sends it, stores the outcome, and never throws to its caller.
   ```ts
   import { buildReviewCreatedEvent } from "@miadi/hooks-core"

   const event = buildReviewCreatedEvent({
     review: { id: review.id, version: 1, video_id: review.video_id ?? undefined, video_url: review.video_url, title: review.title ?? undefined },
     created_by: { kind, name: by },
     created_at: new Date(review.created_at).toISOString(),
   })
   ```
   - `buildReviewCreatedEvent` throws when the review cannot make a valid event, for example a video that is not on YouTube or a name that is not plain. Catch it and store `not sent · <its message>` as the status.
   - URL: `new URL("/api/factory/review-events", process.env.MIADI_FACTORY_WEBHOOK_URL)`, built as `endpointFor` builds the workflow URL: the factory's origin only, never a URL taken from a request or from the database. With `MIADI_FACTORY_WEBHOOK_URL` unset, the status is `not configured` and nothing is sent.
   - Send with the existing helper: `sendFactoryWebhook(url, "review.created", JSON.stringify(event), new Set(["accepted", "duplicate"]))`. It signs the body as for Deep Diver. The factory answers `{ state: "accepted" | "duplicate", … }`.
   - Build a new event for every send. The factory accepts an event for 15 minutes after its `captured_at`, and a resend is the same fact with a new time.
   - Store the returned status in `created_event_status` and the time in `created_event_at`.

4. **Where it is called.** Only after the review exists and after the response to the caller is ready, so a slow or down factory never slows or fails a creation. Use `after()` from `next/server`. The responses of these routes do not change.
   - `POST /api/reviews` when it creates a review (`reused: false`, status 201). Use `by: "agent"`, `kind: "agent"`.
   - The site's `createReview` server action in `app/review/manage/actions.ts`, with `by: "Guillaume"`, `kind: "person"`.
   - `POST /api/reviews/import` when it creates a review for a video, with `by: "agent"`, `kind: "agent"`.
   - `POST /api/reviews/[id]/versions` when it stores the first version of a review that had none (a stub left by a generation that failed), with `by: "agent"`, `kind: "agent"`.
   - Not on `reused: true`: that review was announced when it was created.

5. **An API to send again.** Add `POST /api/reviews/[id]/events/created`, protected by `checkToken`. Body: `{ "by"?: string }`, a plain name as in `lib/diver.ts`, default `"agent"`. It runs requirement 3 for that review and answers `{ id, created_event_status, created_event_at }`. The factory answers `duplicate` for a review it already recorded, and nothing runs twice there. An agent announces the reviews made before this change by calling it for each review that `GET /api/reviews` lists.

6. **Reads.** Add `created_event_status` and `created_event_at` to `GET /api/reviews/[id]`.

7. **A line on the review page.** On `/review/[id]`, one small line from `created_event_status`, shown only with a valid portal session:
   - `accepted` or `duplicate`: "Announced to the factory · 11 Nov 02:40"
   - `not configured`: "Not announced: the factory webhook is not configured"
   - anything else: "Not announced (HTTP 503)" with the status as returned, and a **Send again** button: a `<form action={serverAction}>` that runs `requirePortalAuthorization()` and then requirement 5 with `by: "Guillaume"`.
   - This line is the one part that can be dropped.

## What stays

Nothing here calls the transcript route or Gemini. No version is created, and no title, transcript or review identity changes. Deep Diver and workflow routes, columns and events are unchanged. Creating a review never fails or waits because of this event.

## How to know it worked

- With the webhook configured, `POST /api/reviews` with a new video answers exactly as before. A few seconds later `GET /api/reviews/{id}` shows `created_event_status: "accepted"`.
- About a minute later the same review shows `has_transcript: true` and `transcript_provenance.method: "youtube_captions"`, when its video has YouTube captions. The factory did that, through the provenance already in place from `261111-transcript-provenance.md`.
- Creating a review from the site form does the same, and the review page shows "Announced to the factory".
- `POST /api/reviews/{id}/events/created` for that review answers with `created_event_status: "duplicate"`.
- With `MIADI_FACTORY_WEBHOOK_URL` unset, creation works and the status is `not configured`. With the factory down, creation still answers 201 and the status reads `unreachable` or `HTTP 5xx`.
