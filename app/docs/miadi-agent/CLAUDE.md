# Miadi-Agent Docs Hub

Living documentation pages for the Miadi-Agent runtime — Next.js 14 App Router pages, Mermaid architecture diagrams, and sub-section navigation under `/docs/miadi-agent/`.

## How to Work Here

Diagrams are authoritative architecture statements, not decorations. When runtime contracts shift, update the Mermaid diagram first, then prose. Dark terminal aesthetic (`bg-neutral-950`, `text-neutral-100`, amber `#d4a843` accents) is intentional product identity — do not lighten.

## Patterns

- Mermaid: always via `<MermaidRenderer>` — never raw `<pre>` blocks
- Diagrams: `flowchart TD` with `classDef` for node color-coding (surface vs. domain)
- Breadcrumb nav: `font-mono text-xs text-neutral-500` with `hover:text-neutral-300`
- Data extracted to `_data.ts`; sub-components to `_agents.tsx`, `_rise.tsx`, etc.
- `page.tsx` is the orchestrator only — no data inline, no logic in render
- Issue refs inside page content: always `jgwill/Miadi#number` — never bare `#number`

## Sub-sections

| Folder | Content |
|--------|---------|
| `tide/` | Fifteen-Window Cockpit operator docs |
| `storyweaver/` | Multi-section interactive RISE/agent ecosystem |
| `navigator/` | Hermes Navigator surface |
| `terminal-ios/` | Mobile terminal reference |

## Sibling Surface

`/docs/mighty-eagle` (`app/docs/mighty-eagle/`) narrates the MightyEagle phase —
the deployed herd runtime that populated `runtime/hermes-agent`. Miadi-Agent is
the runtime identity; MightyEagle is the phase that made it real. Both surfaces
share the dark identity and are reached through the same layout-mounted nav;
mighty-eagle accents emerald where this surface accents amber. Its working rules
live in `app/docs/mighty-eagle/CLAUDE.md`.

## Key Decisions

- Root `page.tsx` shows the System Landscape diagram — the primary architectural entry point
- `storyweaver/` is the most complex sub-section; its data/agents/rise split is the reference pattern for future sub-sections
- ISSUE_REFS arrays in pages are first-class content — they track which GitHub issues the page documents

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Bare `#number` refs | `jgwill/Miadi#number` |
| Inline data in `page.tsx` | Extract to `_data.ts` |
| Lighter color palette | Dark theme is intentional |
