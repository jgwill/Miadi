# A stored transcript says where it came from, and the service states its digest

Ref: jgwill/Miadi#995 · 2026-11-11. This is an implementation request for v0. Keep every existing behaviour for a request that sends no `provenance`. A transcript already stored keeps working with every field below empty.

## Context

The Miadi connector (0.1.34) now acquires a review's transcript itself: the video's spoken-language YouTube captions, or a transcription made on its host, stored with `POST /api/reviews/{id}/transcript` and `overwrite: false`, then read back with `GET /api/reviews/{id}/transcript`. It holds where the words came from (method, language, caption track, coverage) and their sha256 in its own ledger, because the service keeps only the text, `transcript_source` (always `"provided"` for supplied text) and `transcript_updated_at`. Two limits follow. A reader of the review cannot tell captions from a transcription, or which language track, without the connector's ledger. And the connector can only check the stored words by downloading all of them and hashing them itself.

On 2026-11-10 the first caption reader took the first of nineteen auto-dubbed tracks of an English video (Bengali) and would have stored it as the review's public transcript. The connector now selects the spoken language, and the service can make a wrong track visible and refusable.

## What to change

1. **Schema.** Add two nullable columns to `reviews`:
   ```sql
   ALTER TABLE reviews ADD COLUMN IF NOT EXISTS transcript_sha256 text;
   ALTER TABLE reviews ADD COLUMN IF NOT EXISTS transcript_provenance jsonb;
   ```

2. **`POST /api/reviews/[id]/transcript`** reads an optional `provenance` object from the JSON body. Keep only these keys, each a trimmed non-empty string of at most 200 characters, and ignore any other: `method` (`"youtube_captions"`, `"local_transcription"` or `"supplied"`), `language`, `track`, `covers`, `fetched_at`, `by`, `sha256`. When `provenance.sha256` is present and is not the lowercase hex sha256 of the trimmed transcript the service stores, answer `422` with `{ "error": "provenance.sha256 does not match the transcript" }` and store nothing.

3. **`storeTranscript` and `attachTranscript`** in `lib/transcript.ts` compute `transcript_sha256` (hex sha256 of the stored, trimmed text) on every store and save it with `transcript_provenance` (null when none was sent). `transcript_source` stays `"provided"` for supplied text.

4. **Responses.** Add `transcript_sha256`, `transcript_chars` and `transcript_provenance` to:
   - the `POST /api/reviews/[id]/transcript` answer,
   - `GET /api/reviews/[id]/transcript`,
   - `GET /api/reviews/[id]` next to `has_transcript`, so a reader can check a digest without receiving the transcript.

   For a transcript stored before this change, `transcript_sha256` is computed on read and `transcript_provenance` is null.

5. **The review page** shows, under the transcript, one line when `transcript_provenance` is present: `Transcript: <method> · <language> · <track> · <covers>`. Nothing else on the page changes.

## What stays

An existing transcript is still kept unless `overwrite` is true. Versions, review identity and the review's visibility are not touched by any transcript call. The empty-body `POST`, which asks Gemini to transcribe, is unchanged. The unconditional `/import` endpoint and the sha256 compare-and-swap handshake (`/api/reviews/capabilities`) are a separate request and are not part of this one.

## How to know it worked

- `POST /api/reviews/{id}/transcript` with `{ "transcript": "...", "provenance": { "method": "youtube_captions", "language": "en", "sha256": "<right digest>" } }` answers 201 and returns `transcript_sha256` and the provenance. The same body with a wrong `sha256` answers 422 and the review still holds no transcript.
- `GET /api/reviews/{id}` for that review shows `has_transcript: true`, `transcript_sha256` and `transcript_provenance`, and no `transcript` text.
- A second `POST` without `overwrite` answers 409 as before.
- A review with a transcript stored last week answers all three reads with `transcript_provenance: null` and a computed `transcript_sha256`.
