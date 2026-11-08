# Cluster Key Search

Redis key cluster search UI at `/c` — discovers related keys from a search term and displays them via `GlyphSearchPanel`.

## How to Work Here

Two routes: `/c` (search entry form) and `/c/[term]` (results). The entry page redirects to the dynamic results page on submit — keep this flow intact. `GlyphSearchPanel` does the heavy lifting for result rendering; `page.tsx` owns navigation and input state only.

## Patterns

- Client component (`"use client"`) — form interaction + `useRouter` for navigation
- Submit: `router.push(\`/c/\${encodeURIComponent(searchTerm.trim())}\`)` — always encode
- Admin sub-route under `admin/` — keep admin tooling there, not in root `/c`
- `GlyphSearchPanel` from `@/components/glyph-search-panel` — do not duplicate its logic here

## Key Decisions

- Separate entry / results pages (not a single page with conditional rendering) — allows direct linking to results
- `encodeURIComponent` on submit is load-bearing — keys can contain slashes and special chars

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Pushing raw search term without encode | `encodeURIComponent(term)` always |
| Moving admin tools to root page | Keep in `admin/` sub-route |
| Reading keys before checking who is signed in | `layout.tsx` and `[term]/page.tsx` both call `currentIdentity()` (`lib/session.ts`) first; `admin/layout.tsx` requires an admin. The public front must never list keys to an anonymous visitor |
