# Render Miadi references in review markdown with `@miadi/reference-ui`, and show the episodes that hold the review

Ref: jgwill/Miadi#713 · revised 2026-10-15 for `@miadi/reference-ui@^0.2.4` · apply before `261012-ready-for-deep-diver.md`

## Context

The review page `app/review/[id]/page.tsx` is a server component. It renders the
shown version with `<ReactMarkdown remarkPlugins={[remarkGfm]}>{current.markdown}</ReactMarkdown>`
inside `<article className="miadi-doc">`, styled by the inline `READER_CSS`, which is
built to stay readable on e-readers (plain hex colours, no required JavaScript).

Review markdown already contains Miadi addresses such as `miadi-chronicle://550` and
`miadi-review://b02ec47d-cd92-4829-84ed-238aafd1d9d6`. Today they show as plain text.
Miadi shows the same addresses as chips and cards that name the episode, packet or
review and link to it. `@miadi/reference-ui` (public on npm) does that rendering in any
host. It holds no URL and no token: this app passes the Miadi front's origin, and the
package asks that front's public `GET /api/chronicle/resolve?uri=…`.

Miadi episodes hold reviews: an episode's record names the review, what the episode
uses it for, and the version it used. The same resolve door answers, for
`miadi-review:<this review's id>`, the episodes that hold this review. The review page
shows them, so a reader of a review sees where the chronicle uses it.

## What a reference looks like in markdown

| written in the review | renders as |
| --- | --- |
| `miadi-chronicle://550` or `miadi-chronicle:550` | chip `⟐ ep 550 The Screenwalk as a Media Type`, linked to the episode page |
| `miadi-foundation:resource-addressing-and-terminal-hypermedia` | chip `◇ foundation Resource Addressing & Terminal Hypermedia`, linked to the packet page |
| `miadi-review://80f50d5b-d5f3-4c82-a6b5-5302db559f5a` | chip `▥ review · ep 552 System-1 Decision Engineering with Jev and TypeSafe AI` (the newest episode holding it, then the review's title), linked to that review through the front's open door |
| `miadi-notebook:<uuid>`, `miadi-prototype:<slug>`, `miadi-pde:<uuid>`, `miadi-tracing:<domain>/<resource>/<id>`, `rise://<owner>/<repo>/<path>` | chips `▤ notebook`, `▣ prototype`, `⋔ PDE`, `⌁ trace`/`prompt`, `▧ spec`; each links to the Miadi front's open door, which redirects to what the reader may see |
| `miadi-ceremony:<id>`, `miadi-circle:<id>` | chips `◆`, `○`; their page asks the reader for a seat |
| `[the walk](miadi-chronicle:550)` | chip labelled "the walk" |
| `{{ miadi-chronicle:550 \| show=card }}` | card: badge, title, date, direction |
| `{{ foundation:<slug> \| show=card, label="Addressing" }}` | card with that title and the packet's fields |
| `miadi-chronicle:550?mc.show=card&mc.highlight=true` | the same options as query parameters |
| an address that names nothing, a short id such as `miadi-review:3cf740b9`, or a front that does not answer | dashed "(unresolved)" chip, or plain text for a short id; never an error |
| an address inside `code` or a fenced block | stays code |

## Requirements

1. Add `@miadi/reference-ui@^0.2.4` to `package.json`. In `pnpm-workspace.yaml`, add
   `'@miadi/*'` to `minimumReleaseAgeExclude` beside `'@next/*'` and `next`, so a new
   Miadi release installs without pnpm's one-day cooldown. Do not pin a version there.
2. Add the environment variable `MIADI_PUBLIC_URL=https://miadi.sanctuaireagentique.com`
   for Production and Preview. When it is missing, every reference renders as an
   unresolved chip, the "In the chronicle" list is not shown, and the page still answers 200.
3. Resolve on the server, in `page.tsx`, never in a `"use client"` file: the resolver
   endpoint sends no CORS header.
4. Ask the front with `timeoutMs: 3000`. A front that does not answer costs chips, not a
   slow page.
5. Render the prepared markdown, not the authored one. `prepareReferenceViews` folds
   `{{ … }}` directives and bare addresses into links. "Copy markdown",
   `/review/[id]/raw` and `/review/[id]/json` keep the markdown exactly as authored.
6. Pass `urlTransform={referenceUrlTransform(defaultUrlTransform)}` to `ReactMarkdown`.
   react-markdown otherwise strips `miadi-*:` and `rise:` hrefs before the link component sees them.
7. Use `createReferenceLink(views)` as `components.a`. A reference link renders as a
   chip or card; every other link renders as the plain `<a>` it was, so `.miadi-doc a`
   keeps styling it.
8. **In the chronicle.** Ask the same resolver for `miadi-review:<review id>` and read the
   answer with `referenceHolders(answer)`. When it returns at least one holder, show a
   short section between the versions nav and the article, headed "In the chronicle",
   with one list item per holder: the episode as a chip, its relation, and the version it
   used. When the shown version is newer than the one an episode used, say so on that
   line ("used v3 · this page shows v5"). Build the list as markdown from the holders and
   render it through the same `prepareReferenceViews` / `createReferenceLink` path, so the
   chips look like the ones in the article. Use only the fields `referenceHolders`
   returns: it has already checked them. When it returns nothing, show nothing.
9. Import `@miadi/reference-ui/styles.css` once (in `page.tsx` is enough).
10. In `READER_CSS`, write the ordinary link rules as `.miadi-doc a:not(.mr-ref)` (both
    the light rule and the one inside `@media (prefers-color-scheme: dark)`). Otherwise
    they recolour the chips.
11. Add the class `mr-auto-dark` to the `.miadi-reader` element. The reader darkens with
    `prefers-color-scheme`, and the package follows the system theme only inside an
    element carrying that class.
12. Keep the e-reader promise. The package's markup is a plain `<a>` holding two
    `<span>`s and reads as a normal link where its CSS (custom properties, flex) is not
    supported. Add nothing that requires JavaScript to read the page.
13. Do not copy or fork the package's components or CSS into this app. If a reference
    must look or behave differently, ask on jgwill/Miadi#713; the package is shared with
    Miadi and other hosts.

## Reference implementation (in `app/review/[id]/page.tsx`)

```tsx
import ReactMarkdown, { defaultUrlTransform } from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  createRemoteResolver,
  prepareReferenceViews,
  referenceHolders,
  referenceUrlTransform,
} from "@miadi/reference-ui"
import { createReferenceLink } from "@miadi/reference-ui/react"
import "@miadi/reference-ui/styles.css"

const MIADI_PUBLIC_URL = process.env.MIADI_PUBLIC_URL?.trim() || undefined
// An undefined origin gives a resolver that answers null: unresolved chips, no holders, no throw.
const referenceResolver = createRemoteResolver({
  origin: MIADI_PUBLIC_URL,
  timeoutMs: 3000,
  init: { next: { revalidate: 300 } },
})
const urlTransform = referenceUrlTransform(defaultUrlTransform)
const prepare = (markdown: string) =>
  prepareReferenceViews(markdown, referenceResolver, { base: MIADI_PUBLIC_URL, linkBare: true })

// inside the page, after `current` is chosen:
const [{ markdown: body, views }, self] = await Promise.all([
  prepare(current.markdown),
  referenceResolver(`miadi-review:${review.id}`),
])
const holders = referenceHolders(self)
const heldMarkdown = holders
  .map((h) => {
    const episode = `miadi-chronicle:${h.number ?? h.episode}`
    const used = h.version
      ? h.version < current.version
        ? ` · used v${h.version} · this page shows v${current.version}`
        : ` · used v${h.version}`
      : ""
    return `- ${episode}${h.relation ? ` · ${h.relation}` : ""}${used}`
  })
  .join("\n")
const held = heldMarkdown ? await prepare(heldMarkdown) : null

// in the JSX:
<div className="miadi-reader mr-auto-dark">
  …versions nav…
  {held ? (
    <section className="miadi-held" aria-label="In the chronicle">
      <p className="miadi-eyebrow">In the chronicle</p>
      <ReactMarkdown urlTransform={urlTransform} components={{ a: createReferenceLink(held.views) }}>
        {held.markdown}
      </ReactMarkdown>
    </section>
  ) : null}
  <article className="miadi-doc">
    <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={urlTransform} components={{ a: createReferenceLink(views) }}>
      {body}
    </ReactMarkdown>
  </article>
</div>
```

Style `.miadi-held` in `READER_CSS` like `.miadi-versions` (small, muted, plain hex
colours in both themes, list without bullets). If a client component ever renders review
markdown, prepare on the server and pass `{ markdown, views: Object.fromEntries(views) }`.
`createReferenceLink` and `lookupView` accept that plain object. Never look a view up as
`views[href]`.

## Acceptance

- `/review/d64a2fdf-2dbe-48f9-8199-251e5d01a41f` shows `⟐ ep 550 The Screenwalk as a Media Type`
  as a chip linking to
  `https://miadi.sanctuaireagentique.com/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type`.
- `/review/1e1ba57a-9e30-41ea-8126-5735c3f344bd` shows chips for episodes 339, 344 and 345,
  none unresolved.
- `/review/b02ec47d-cd92-4829-84ed-238aafd1d9d6` shows `miadi-review://80f50d5b-…` as a
  `▥ review` chip linking to that review, and `miadi-tide://miadi-jev` as plain text.
- `/review/4346d23a-5d83-408f-ab3f-1ac369cb1beb` shows "In the chronicle" with Episode 552
  (`discusses · used v3`) and Episode 555 (`surveys · used v3`), each as an episode chip.
- `/review/29ce027b-ee87-46ee-b91a-6879fffda8e7`, which no episode holds today, shows no
  "In the chronicle" section.
- A draft review containing `{{ miadi-chronicle:550 | show=card }}` and
  `miadi-foundation:resource-addressing-and-terminal-hypermedia` shows one card and one
  foundation chip (test with a draft review, not by editing a published one).
- Without `MIADI_PUBLIC_URL`, the same pages answer 200 with unresolved chips and no
  "In the chronicle" section.
- In light and dark system themes, chip and card text is at least 4.5:1 against the page
  (`#fbfbf9` light, `#0f1115` dark); ordinary links keep their own colours.
- `/raw`, `/json` and "Copy markdown" return the authored markdown unchanged.
- `tsc --noEmit` passes (`next.config.mjs` sets `ignoreBuildErrors`, so the build does not
  check types).

## Result, 2026-10-15

Applied by v0 and committed from its zip in `ced507b0` (page) and `99f60bc7` (`package.json`,
lockfile, `pnpm-workspace.yaml`). v0 wrote no report of its own. Checked against the live
service the same day:

| acceptance | result |
| --- | --- |
| `d64a2fdf` shows the ep 550 chip linking to its episode page | pass; "In the chronicle" also shows `used v5 · this page shows v7` |
| `1e1ba57a` shows chips for 339, 344, 345, none unresolved | pass, 5 chips, 0 unresolved |
| `b02ec47d` shows `miadi-review://80f50d5b-…` as a review chip, `miadi-tide://miadi-jev` as text | pass |
| `4346d23a` "In the chronicle": ep 552 and ep 555, `used v3` | pass |
| `29ce027b` shows no "In the chronicle" | pass |
| a card and a foundation chip in a draft review | not run on the service (no draft created); the same code renders both locally |
| without `MIADI_PUBLIC_URL`: 200, unresolved chips | not run on the service; covered by `@miadi/reference-ui` tests |
| chip and card text ≥ 4.5:1 on `#fbfbf9` and `#0f1115` | pass, worst 5.24 light and 6.99 dark (measured from the package CSS) |
| `/raw`, `/json`, "Copy markdown" keep the authored markdown | pass (`/raw` equals the `/json` markdown; the button receives `current.markdown`) |
| `tsc --noEmit` | pass; `vitest run` 8/8 |
