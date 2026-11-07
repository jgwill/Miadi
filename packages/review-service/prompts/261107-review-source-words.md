# A review is written with what the person wrote about the video, and takes its title from them

Ref: jgwill/Miadi#963 · 2026-11-07. This is an implementation request for v0. Keep every existing behaviour for a request that sends no `source`.

## Context

The Miadi connector now calls `POST /api/reviews` with `{ url, source: { title, description, boundaries } }`, all three optional. The service ignores `source`, so the model sees the video alone. Two reviews of 2026-11-07 show what that gives: the title is the model's, proposals read as finished work, and things are called automatic when nobody said so.

## What to change

1. **`POST /api/reviews` and `POST /api/reviews/[id]/versions`** read an optional `source` from the JSON body. Keep only `title`, `description` and `boundaries`, each a trimmed non-empty string, at most 200, 8000 and 3000 characters. Anything else is ignored. A malformed `source` is treated as absent and never fails the request.

2. **`generateAndStoreVersion(review, transcript, source)`** in `lib/reviews-store.ts` passes `source` on. When `source.title` is present, `reviews.title` is set to it instead of the oEmbed title, and the version's `title` is set to it.

3. **`generateReview`** in `lib/review.ts` takes `source?: ReviewSource`.

   ```ts
   export type ReviewSource = { title?: string; description?: string; boundaries?: string }

   function sourceEvidence(source?: ReviewSource): string | null {
     if (!source || !(source.title || source.description || source.boundaries)) return null
     return [
       "WHAT THE PERSON WHO RECORDED THIS WROTE ABOUT IT.",
       "This is evidence of their intent and of what they say happened. It is kept apart from what the video shows:",
       "- Follow the boundaries as instructions about what you may conclude.",
       "- Use the description to name people, sessions and work correctly.",
       "- Attribute a fact that only this text supports (\"the description says\"). Cite a timestamp only for what the video shows.",
       "- Do not state as done, as policy or as automatic what the video or this text only proposes, plans or leaves open. When the description says something has not happened, the review says so too.",
       "",
       ...(source.title ? [`TITLE: ${source.title}`] : []),
       ...(source.description ? ["DESCRIPTION:", source.description] : []),
       ...(source.boundaries ? ["BOUNDARIES:", source.boundaries] : []),
     ].join("\n")
   }
   ```

   Push `sourceEvidence(input.source)` as a text part right after `buildInstruction()`, before the video or transcript part. After the model answers, set `data.title` to `input.source.title` when present, so the Markdown's first heading and the response's `title` carry it. The `> Source:` line keeps the video's own title.

4. **The response** of `POST /api/reviews` returns that `title`. The connector compares it with what it sent to know the service used it.

## What stays

No new table or column. No change to `/api/reviews/import`, the transcript routes, or a request without `source`. The source's words are not published as their own section: they steer the writing.

## Check

- `POST /api/reviews` with `source.title` answers with that title, and the review page's heading shows it.
- The same call without `source` behaves as it does today.
- A `source` that is a string, or has a 10,000-character title, does not fail the request.
