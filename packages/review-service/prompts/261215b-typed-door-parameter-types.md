# Fix: the typed review door answers 503 since the 261215 follow-up

Ref: jgwill/Miadi#1182. This corrects one line of `prompts/261215-typed-review-follow-up.md`, which you implemented and Guillaume published on 2026-12-15. The other two changes of that prompt work in production: a typed review's page shows its title once, and its source line reads "Written by the Miadi Factory from miadi-screenwalk:2612101406, revision 2." Keep them.

## What fails

Every `PUT /api/reviews/typed/<type>/<key>` now answers 503 `{"error":"Review storage unavailable"}`. On 2026-12-15 at 01:54 UTC the factory republished walk 2612101406 and got 503. The same request had answered 200 `updated` at 01:22 UTC, before the follow-up was deployed.

## Why

The line added to the `decision` CTE in `lib/typed-store.ts` is:

```sql
WHEN t.data->>'type' IS NULL AND t.video_id IS NOT NULL AND ${p.videoId} IS NOT NULL AND t.video_id IS DISTINCT FROM ${p.videoId} THEN 'taken'
```

`${p.videoId} IS NOT NULL` sends a parameter that nothing gives a type to. Postgres refuses the whole statement with "could not determine data type of parameter $n" (SQLSTATE 42P18). Postgres 17 gives the same answer:

```text
PREPARE p1 AS SELECT CASE WHEN v.video_id IS NOT NULL AND $1 IS NOT NULL AND v.video_id IS DISTINCT FROM $2 THEN 'taken' ELSE 'adopted' END FROM (VALUES ('abc'::text)) v(video_id);
ERROR:  could not determine data type of parameter $1
```

With `::text` on both parameters the statement prepares and decides as asked.

## The change

In `lib/typed-store.ts`, give both parameters of that line their type:

```sql
WHEN t.data->>'type' IS NULL AND t.video_id IS NOT NULL AND ${p.videoId}::text IS NOT NULL AND t.video_id IS DISTINCT FROM ${p.videoId}::text THEN 'taken'
```

Then read the rest of that statement once. Every parameter that is compared only with another parameter, or tested with `IS NULL` or `IS NOT NULL`, needs a cast too, as `${p.adopt ?? null}::uuid` already has. Change nothing else.

## Tests

The unit tests mock the database, so they passed while production failed. In `lib/typed-store.test.ts`, change the two assertions on the SQL text so that they require the casts:

- the statement contains `::text IS NOT NULL`;
- the statement contains `IS DISTINCT FROM` followed by a parameter cast to `::text`.

`vitest run` must stay green (99 tests today).

## Out of scope

No other change: not the request, the answers, the page, or the visibility rules.

## Report

Write `V0-REPORT-261215b.md` at the root of the app: the line changed, any other cast added, and the last lines of the test run.
