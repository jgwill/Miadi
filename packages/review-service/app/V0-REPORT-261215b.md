# V0 Report — 261215b Typed Door Parameter Types

## Changes

- `lib/typed-store.ts` — Added explicit `::text` casts to both `p.videoId` parameters in the untyped-review adoption guard: the `IS NOT NULL` check and the `IS DISTINCT FROM` comparison. Reviewed the rest of the write statement: `p.adopt` already has its `::uuid` cast; no other parameter casts were needed or changed.
- `lib/typed-store.test.ts` — Updated the SQL-text assertions to require `?::text IS NOT NULL` and `IS DISTINCT FROM ?::text` in the generated statement.

## Test run

`pnpm test` passed (exit code 0).

Last test summary lines:

```text
 Test Files  15 passed (15)
      Tests  99 passed (99)
   Start at  01:57:10
   Duration  4.02s (transform 455ms, setup 0ms, import 768ms, tests 876ms, environment 2ms)
```

Vite emitted its existing non-blocking warning about the `vitest.config.ts` module syntax with `configLoader: 'native'`.
