# Render Miadi references in review markdown with `@miadi/reference-ui`

Ref: jgwill/Miadi#713 · revised 2026-10-03 for `@miadi/reference-ui@latest`

## Context

The review page `app/review/[id]/page.tsx` is a server component. It renders the
shown version with `<ReactMarkdown remarkPlugins={[remarkGfm]}>{current.markdown}</ReactMarkdown>`
inside `<article className="miadi-doc">`, styled by the inline `READER_CSS`, which is
built to stay readable on e-readers (plain hex colours, no required JavaScript).

Review markdown already contains Miadi addresses such as `miadi-chronicle://550`.
Today they show as plain text. Miadi articles show the same addresses as chips and
cards that name the episode or foundation packet and link to it. `@miadi/reference-ui`
(public on npm) does that rendering in any host. It holds no URL and no token: this
app passes the Miadi front's origin, and the package asks that front's public
`GET /api/chronicle/resolve?uri=…`.

## What a reference looks like in markdown

| written in the review | renders as |
| --- | --- |
| `miadi-chronicle://550` or `miadi-chronicle:550` | chip `⟐ ep 550 The Screenwalk as a Media Type`, linked to the episode page |
| `miadi-foundation:resource-addressing-and-terminal-hypermedia` | chip `◇ foundation Resource Addressing & Terminal Hypermedia`, linked to the packet page |
| `[the walk](miadi-chronicle:550)` | chip labelled "the walk" |
| `{{ miadi-chronicle:550 \| show=card }}` | card: badge, title, date, direction |
| `{{ foundation:<slug> \| show=card, label="Addressing" }}` | card with that title and the packet's fields |
| `miadi-chronicle:550?mc.show=card&mc.highlight=true` | the same options as query parameters |
| an address that names nothing, or a front that does not answer | dashed "(unresolved)" chip, never an error |

## Requirements

1. Add `@miadi/reference-ui@^0.1.2` to `package.json`. In `pnpm-workspace.yaml`, add
   `'@miadi/*'` to `minimumReleaseAgeExclude`, so a new Miadi release installs without
   pnpm's one-day cooldown.
2. Add the environment variable `MIADI_PUBLIC_URL=https://miadi.sanctuaireagentique.com`
   for Production and Preview. When it is missing, every reference renders as an
   unresolved chip and the page still answers 200.
3. Resolve on the server, in `page.tsx`, never in a `"use client"` file: the resolver
   endpoint sends no CORS header.
4. Render the prepared markdown, not the authored one. `prepareReferenceViews` folds
   `{{ … }}` directives and bare addresses into links. "Copy markdown",
   `/review/[id]/raw` and `/review/[id]/json` keep the markdown exactly as authored.
5. Pass `urlTransform={referenceUrlTransform(defaultUrlTransform)}` to `ReactMarkdown`.
   react-markdown otherwise strips `miadi-*:` hrefs before the link component sees them.
6. Use `createReferenceLink(views)` as `components.a`. A reference link renders as a
   chip or card; every other link renders as the plain `<a>` it was, so `.miadi-doc a`
   keeps styling it.
7. Import `@miadi/reference-ui/styles.css` once (in `page.tsx` is enough).
8. In `READER_CSS`, write the ordinary link rules as `.miadi-doc a:not(.mr-ref)` (both
   the light rule and the one inside `@media (prefers-color-scheme: dark)`). Otherwise
   they recolour the chips.
9. Add the class `mr-auto-dark` to the `.miadi-reader` element. The reader darkens with
   `prefers-color-scheme`, and the package follows the system theme only inside an
   element carrying that class.
10. Keep the e-reader promise. The package's markup is a plain `<a>` holding two
    `<span>`s and reads as a normal link where its CSS (custom properties, flex) is not
    supported. Add nothing that requires JavaScript to read the page.
11. Do not copy or fork the package's components or CSS into this app. If a reference
    must look or behave differently, ask on jgwill/Miadi#713; the package is shared with
    Miadi and other hosts.

## Reference implementation (in `app/review/[id]/page.tsx`)

```tsx
import ReactMarkdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import { createRemoteResolver, prepareReferenceViews, referenceUrlTransform } from "@miadi/reference-ui"
import { createReferenceLink } from "@miadi/reference-ui/react"
import "@miadi/reference-ui/styles.css"

const MIADI_PUBLIC_URL = process.env.MIADI_PUBLIC_URL?.trim() || undefined
// An undefined origin gives a resolver that answers null: unresolved chips, no throw.
const referenceResolver = createRemoteResolver({ origin: MIADI_PUBLIC_URL, init: { next: { revalidate: 300 } } })
const urlTransform = referenceUrlTransform(defaultUrlTransform)

// inside the page, after `current` is chosen:
const { markdown: body, views } = await prepareReferenceViews(current.markdown, referenceResolver, {
  base: MIADI_PUBLIC_URL,
  linkBare: true,
})

// in the JSX:
<div className="miadi-reader mr-auto-dark">
  …
  <article className="miadi-doc">
    <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={urlTransform} components={{ a: createReferenceLink(views) }}>
      {body}
    </ReactMarkdown>
  </article>
</div>
```

If a client component ever renders review markdown, prepare on the server and pass
`{ markdown, views: Object.fromEntries(views) }`. `createReferenceLink` and `lookupView`
accept that plain object. Never look a view up as `views[href]`.

## Acceptance

- `/review/d64a2fdf-2dbe-48f9-8199-251e5d01a41f` shows `⟐ ep 550 The Screenwalk as a Media Type`
  as a chip linking to
  `https://miadi.sanctuaireagentique.com/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type`.
- `/review/1e1ba57a-9e30-41ea-8126-5735c3f344bd` shows chips for episodes 339, 344 and 345,
  none unresolved.
- A review containing `{{ miadi-chronicle:550 | show=card }}` and
  `miadi-foundation:resource-addressing-and-terminal-hypermedia` shows one card and one
  foundation chip (test with a draft review, not by editing a published one).
- Without `MIADI_PUBLIC_URL`, the same page answers 200 with unresolved chips.
- In light and dark system themes, chip and card text is at least 4.5:1 against the page
  (`#fbfbf9` light, `#0f1115` dark); ordinary links keep their own colours.
- `/raw`, `/json` and "Copy markdown" return the authored markdown unchanged.
- `tsc --noEmit` passes (`next.config.mjs` sets `ignoreBuildErrors`, so the build does not
  check types).
