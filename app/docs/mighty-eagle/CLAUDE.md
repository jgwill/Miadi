# MightyEagle Docs Surface

Living documentation for the MightyEagle phase — eight Next.js App Router
routes under `/docs/mighty-eagle/`, narrating the deployed herd runtime.

## How to Work Here

Every page on this surface is **transcribed**, not composed. The normative
truth lives in `rispecs/miadi-code/miadi-agent/herd-runtime/`; these pages
narrate it and make it interactive. When a spec changes, the matching page
changes with it — the `<SpecRef>` line under each block names the file to
check, which is the drift-detection affordance. Never invent a version, SHA,
port, or command flag: read it from the spec or the code.

Dark terminal aesthetic (`bg-neutral-950`, `text-neutral-100`) is shared
product identity with `/docs/miadi-agent` — do not lighten. This surface
accents **emerald** where miadi-agent accents amber; emerald is Yaupon's
palette (spec `07`), and it distinguishes the phase surface from the runtime
surface while staying inside the same identity.

## Patterns

- Mermaid: always via `<MermaidRenderer>` inside a `<DiagramCard>` — never raw `<pre>`
- `DiagramCard` is `bg-white` on purpose: `MermaidRenderer` defaults to the light `default` theme. Do not pass `theme="dark"`.
- Diagrams live in the route's `_diagrams.ts` as `DIAGRAM_*` template literals; data lives in `_data.ts`; `page.tsx` composes only
- Every `page.tsx` is a **server component** with `export const metadata` — all `useState`/`usePathname` lives in `_components/*` marked `"use client"`
- Shared primitives in `_components/ui.tsx` (no `"use client"`, importable from both sides); cross-route data in `_lib/phase-data.ts`
- Issue refs: always `jgwill/Miadi#number`, rendered through `<IssuePill>` — never a bare `#number`
- Every table wraps in `overflow-x-auto` — this surface is read on a phone
- No dynamic Tailwind class construction: accent and tone maps are literal-string records

## Routes

| Route | Spec | Issue |
|-------|------|-------|
| `page.tsx` (hub) | `07-herd-identity-visuals.md` | `jgwill/Miadi#493` |
| `topology/` | `01-deployment-topology.spec.md` | `jgwill/Miadi#496` |
| `ingress/` | `02-gateway-webhook-ingress.spec.md` | `jgwill/Miadi#456` |
| `tools/` | `03-plugin-tool-surface.spec.md` | `jgwill/Miadi#349` |
| `delegation/` | `04-receipted-delegation.spec.md` | `jgwill/Miadi#497` |
| `yaupon/` | `05-yaupon-device-runtime.spec.md` | `jgwill/Miadi#498` |
| `substrate/` | `06-package-substrate-map.spec.md` | `jgwill/Miadi#499` |
| `trail/` | phase trail across thirteen issues | `jgwill/Miadi#250` |

## Key Decisions

- Navigation is mounted once in `app/docs/layout.tsx` via `components/docs/docs-section-nav.tsx`, which returns `null` outside the two documented trees. `/docs/kids`, `/docs/apis`, and `/docs/usage` are visually untouched.
- `_lib/` and `_components/` use the underscore prefix — App Router treats them as private folders. Never place a `page.tsx`, `route.ts`, or `layout.tsx` inside them.
- All interactivity is ephemeral component state. No localStorage, no URL state, no API calls: a checkbox here is a reading aid, not a record.
- The hub keeps an **open gates** section. A docs surface that only shows what works is not a transcription of reality.

## Security in Content

- Render the HMAC secret's **path and recipe** only — never a value, never something shaped like one
- Do not publish the tailnet IP as a copyable default; `ILEX_HOST` is shown as a variable to override per tailnet
- The two-config-key semantics on `tools/` carry a visible warning treatment. A pin bump that changes those semantics silently widens what outsider-authored text can reach — the page says so

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Bare `#number` refs | `jgwill/Miadi#number` via `<IssuePill>` |
| `export const metadata` in a client component | Keep `page.tsx` a server component; move state into `_components/*` |
| Interpolated Tailwind class names | Declare a literal `Record` lookup |
| Inline data in `page.tsx` | Extract to `_data.ts` |
| A fact restated in both the rispec and a page | Push it down to the rispec; the page links |

## Verification

There is no test harness for docs routes, and none should be invented here.
Verification is `pnpm build` (type-check plus prerender of all eight routes),
a manual walk at 375 px and 1440 px, and confirming the untouched docs trees
still render identically.
