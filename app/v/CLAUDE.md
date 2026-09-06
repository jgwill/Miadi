# File Viewer

Dynamic file viewer at `/v` — accepts a file path via query params (`?p=` or `?path=`) and renders content through `ViewFilePage`.

## How to Work Here

This is a server component with `force-dynamic` and `runtime: "nodejs"` — needed for filesystem access. Logic lives in `viewer.tsx` and utilities; `page.tsx` is just the Next.js route shell that extracts the path param and passes it down.

## Patterns

- Path param: `?p=<path>` or `?path=<path>` — both accepted via `firstParam()` helper
- `[...path]` sub-route: catch-all for deep path segments (maps to same viewer)
- `force-dynamic` + `runtime: "nodejs"` — required, do not remove
- `file-loader.ts` — reads the file, and owns containment (`isPathContained`, exported for the asset route)
- `rewrite-file-links.ts` — rewrites `file://` links in viewed content to stay in `/v` scope
- `asset/[...path]/route.ts` — serves any file a page loads (css, mjs, json, audio, video, captions, fonts) from inside the same roots, with Range support for media
- `asset-types.ts` — the extension→content-type allowlist the asset route serves, and `assetHref()`

## Key Decisions

- Dual query-param support (`p` / `path`) preserves legacy URL compatibility
- `firstParam()` normalizes both string and `string[]` values — always use it, not raw param access
- File-link rewriting keeps navigation inside the viewer rather than breaking out to raw paths
- HTML is framed with `src` pointing at `/v/asset/<path>`, never `srcDoc`. A `srcDoc` document has no URL, so every relative reference in it (`style.css`, `scene.mjs`, `audio/narration.mp3`) resolves against nothing and fails silently — the page renders as unstyled text with dead controls. `src` gives it its own directory as a base.
- A directory resolves to its `index.html`, in both the viewer and the asset route, so `/v/<dir>` and `/v/<dir>/index.html` are the same door
- Roots live in `config/view-roots.json`; the asset route widens each root from `.md`/`.html` to every type in `asset-types.ts`, bounded by realpath containment and a refusal of dot-prefixed path segments

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Removing `force-dynamic` | Breaks filesystem reads |
| Going back to `srcDoc` | Kills every relative asset the page loads |
| Adding an extension to `asset-types.ts` casually | It widens what is readable under **every** configured root |
| Reading params directly without `firstParam()` | Arrays from Next.js searchParams will break |
