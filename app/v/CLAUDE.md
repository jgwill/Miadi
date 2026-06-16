# File Viewer

Dynamic file viewer at `/v` — accepts a file path via query params (`?p=` or `?path=`) and renders content through `ViewFilePage`.

## How to Work Here

This is a server component with `force-dynamic` and `runtime: "nodejs"` — needed for filesystem access. Logic lives in `viewer.tsx` and utilities; `page.tsx` is just the Next.js route shell that extracts the path param and passes it down.

## Patterns

- Path param: `?p=<path>` or `?path=<path>` — both accepted via `firstParam()` helper
- `[...path]` sub-route: catch-all for deep path segments (maps to same viewer)
- `force-dynamic` + `runtime: "nodejs"` — required, do not remove
- `file-loader.ts` — handles actual file reading
- `rewrite-file-links.ts` — rewrites relative links in viewed content to stay in `/v` scope

## Key Decisions

- Dual query-param support (`p` / `path`) preserves legacy URL compatibility
- `firstParam()` normalizes both string and `string[]` values — always use it, not raw param access
- File-link rewriting keeps navigation inside the viewer rather than breaking out to raw paths

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Removing `force-dynamic` | Breaks filesystem reads |
| Reading params directly without `firstParam()` | Arrays from Next.js searchParams will break |
