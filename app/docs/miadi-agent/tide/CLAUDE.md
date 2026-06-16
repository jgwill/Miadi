# Tide Cockpit Docs

Operator documentation page for the Tide runtime surface — "The Fifteen-Window Cockpit."

## How to Work Here

Single `page.tsx`. The ISSUE_REFS array at the top is the primary data structure — it maps human labels to tracked GitHub issues and is rendered as a reference table. Keep it current when Tide issues are created or closed.

## Patterns

- `ISSUE_REFS` array: `[label, "jgwill/Miadi#number"]` tuples — render as a reference table
- Same dark terminal style as parent (`bg-neutral-950`, amber headers)
- No client-side state needed here — this is a static reference page

## Key Decisions

- Tide Cockpit tracks issues: Epic jgwill/Miadi#377, Contract #378, Cockpit #381, Detect #382, Surface #384
- "Fifteen-Window" is the domain framing for Tide's operator surface — preserve this naming

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Adding interactivity | This page is static reference — no useState |
| Updating ISSUE_REFS with bare numbers | Always full `jgwill/Miadi#number` |
