/**
 * One abcjs version for every loading strategy.
 *
 * In the prototype three declarations disagreed:
 *   - `package.json:41`                       -> `"abcjs": "latest"`
 *   - `pnpm-lock.yaml:1388`                   -> that resolved to `6.6.0`
 *   - `components/abc-notation-renderer.tsx:75` -> a jsdelivr `<script>` pinned to `6.2.2`
 *
 * So a single page could run two different abcjs builds — 6.6.0 via
 * `import("abcjs")` in `music-notation.tsx`, 6.2.2 via `<Script>` in
 * `abc-notation-renderer.tsx`. Here the npm dependency and the default CDN URL
 * are derived from this one constant, so `strategy:'module'` and
 * `strategy:'cdn'` cannot drift apart again.
 */
export const abcjsPinnedVersion = '6.6.4'

/** Default script URL for `{ strategy: 'cdn' }` — the pinned version, never the prototype's stale 6.2.2. */
export const defaultAbcjsCdnUrl = `https://cdn.jsdelivr.net/npm/abcjs@${abcjsPinnedVersion}/dist/abcjs-basic-min.js`
