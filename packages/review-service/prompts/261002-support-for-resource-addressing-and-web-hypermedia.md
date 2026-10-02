# Render Miadi references in review markdown with `@miadi/reference-ui`

Ref: jgwill/Miadi#713

## Context

The Miadi Review service (this Next.js app) shows each review at `/review/[id]`.
Review markdown already contains Miadi addresses such as `miadi-chronicle://550`.
Before this change they rendered as plain text. Miadi articles render the same
addresses as chips and cards that name the episode or foundation and link to it.

`@miadi/reference-ui` is the published package that does that rendering in any
host. It parses with `@miadi/inquiry-weave/references`, resolves through a Miadi
front's public `GET /api/chronicle/resolve?uri=…`, and renders React components on
`@miadi/reference-ui/react`. It holds no URL and no token. The host passes the
origin.

The first integration is live on `main` (`app/review/[id]/page.tsx`). Keep it
working, and follow the same pattern anywhere else this app renders review
markdown.

## What a reference looks like in markdown

| written in the review | renders as |
| --- | --- |
| `miadi-chronicle://550` or `miadi-chronicle:550` | chip: `⟐ ep 550 The Screenwalk as a Media Type`, linked to the episode page |
| `miadi-foundation:resource-addressing-and-terminal-hypermedia` | chip: `◇ foundation Resource Addressing & Terminal Hypermedia` |
| `[the walk](miadi-chronicle:550)` | chip whose label is "the walk" |
| `{{ miadi-chronicle:550 \| show=card }}` | card: badge, title, date and direction |
| `{{ miadi-foundation:<slug> \| show=card, label="Addressing" }}` | card with the given title and the packet's fields |
| `miadi-chronicle:550?mc.show=card&mc.highlight=true` | the same options as query parameters |
| an address that names nothing | dashed "(unresolved)" chip, never an error |

The grammar is in the Miadi repository at `rispecs/miadi-chronicle-dsl/SPEC.md`
(§1–3 chronicle references, §10 foundations).

## Requirements

1. Depend on `@miadi/reference-ui@^0.1.1` from npm. This app has its own
   `pnpm-lock.yaml`. Keep `'@miadi/*'` in `minimumReleaseAgeExclude` in
   `pnpm-workspace.yaml` so new Miadi releases install without the pnpm cooldown.
2. Resolve on the server only. The resolver endpoint sends no CORS header, so a
   browser fetch fails. Run `prepareReferenceViews` in a server component or a
   route handler, never in a `"use client"` file.
3. Read the origin from `process.env.MIADI_PUBLIC_URL`
   (`https://miadi.sanctuaireagentique.com`, set on Vercel for Production and
   Preview). If it is missing, use a resolver that returns `null` so every
   reference renders as an unresolved chip. `createRemoteResolver` throws on an
   undefined origin, so guard before calling it.
4. Render the prepared markdown, not the authored one. `prepareReferenceViews`
   rewrites `{{ … }}` directives and bare addresses into links. The "Copy
   markdown" button, `/review/[id]/raw` and `/review/[id]/json` keep the markdown
   as authored.
5. Pass `urlTransform={referenceUrlTransform(defaultUrlTransform)}` to
   `ReactMarkdown`. Without it react-markdown strips the `miadi-*:` hrefs before
   the link component sees them.
6. Override `a` with `lookupView` and `Reference`, and leave every other link as
   it was. Do not use `createReferenceLink(views)` as the `a` component. In 0.1.1
   its props type has an index signature that react-markdown 10's anchor props do
   not satisfy, so `tsc` fails (reported on jgwill/Miadi#713).
7. Import `@miadi/reference-ui/styles.css` once. Keep the class `mr-auto-dark` on
   `<html>` in `app/layout.tsx`. This app darkens with `prefers-color-scheme`,
   and the package follows the system theme only with that class.
8. A host link rule must not recolour references. Write ordinary-link rules as
   `a:not(.mr-ref)` (see `.miadi-doc a:not(.mr-ref)` in the reader CSS).
9. If you render several versions in one client component, resolve each version
   on the server and pass `{ markdown, views: Object.fromEntries(views) }` per
   version. Views are plain JSON. `lookupView` accepts the plain object and
   normalises the href react-markdown hands over. Never index `views[href]`
   directly.
10. Do not copy or fork the package's components or CSS into this app. If a
    reference needs to look or behave differently, ask for the change on
    jgwill/Miadi#713. The package is shared with Miadi and other hosts.

## Reference implementation (server component)

```tsx
import ReactMarkdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  createRemoteResolver,
  prepareReferenceViews,
  referenceUrlTransform,
  type ReferenceResolver,
} from "@miadi/reference-ui"
import { lookupView, Reference } from "@miadi/reference-ui/react"
import "@miadi/reference-ui/styles.css"

const MIADI_PUBLIC_URL = process.env.MIADI_PUBLIC_URL?.trim() || undefined

const referenceResolver: ReferenceResolver = MIADI_PUBLIC_URL
  ? createRemoteResolver({ origin: MIADI_PUBLIC_URL, init: { next: { revalidate: 300 } } })
  : async () => null

const urlTransform = referenceUrlTransform(defaultUrlTransform)

export async function ReviewMarkdown({ markdown }: { markdown: string }) {
  const { markdown: body, views } = await prepareReferenceViews(markdown, referenceResolver, {
    base: MIADI_PUBLIC_URL,
    linkBare: true,
  })
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      urlTransform={urlTransform}
      components={{
        a: ({ node: _node, ...props }) => {
          const view = lookupView(views, props.href)
          return view ? <Reference view={view}>{props.children}</Reference> : <a {...props} />
        },
      }}
    >
      {body}
    </ReactMarkdown>
  )
}
```

## Client component variant

```tsx
// server: page.tsx
const prepared = await Promise.all(
  versions.map(async (v) => {
    const { markdown, views } = await prepareReferenceViews(v.markdown, referenceResolver, {
      base: MIADI_PUBLIC_URL,
      linkBare: true,
    })
    return { ...v, body: markdown, views: Object.fromEntries(views) }
  }),
)

// client: "use client"
import { lookupView, Reference } from "@miadi/reference-ui/react"
a: ({ node: _node, ...props }) => {
  const view = lookupView(current.views, props.href)
  return view ? (
    <Reference view={view}>{props.children}</Reference>
  ) : (
    <a {...props} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2" />
  )
}
```

## Acceptance

- `/review/d64a2fdf-2dbe-48f9-8199-251e5d01a41f` shows `⟐ ep 550 The Screenwalk as a Media Type` as a chip linking to `https://miadi.sanctuaireagentique.com/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type`.
- `/review/1e1ba57a-9e30-41ea-8126-5735c3f344bd` shows chips for episodes 339, 344 and 345.
- A test review (local `next dev` with a fixture, never an edit to a published review) containing `{{ miadi-chronicle:550 | show=card }}` and `miadi-foundation:resource-addressing-and-terminal-hypermedia` shows one card and one foundation chip.
- With `MIADI_PUBLIC_URL` unset, the same page renders unresolved chips and returns 200.
- In light and dark system themes, chip and card text measure at least 4.5:1 against the reader background (`#fbfbf9` light, `#0f1115` dark), the card surface and the hover surface. Ordinary links keep their own colour.
- `/review/[id]/raw`, `/review/[id]/json` and "Copy markdown" return the authored markdown unchanged.
- `tsc --noEmit` passes. `next.config.mjs` sets `ignoreBuildErrors`, so the build does not check types for you.
