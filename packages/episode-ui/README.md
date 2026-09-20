# @miadi/episode-ui

The episode-vessel experience, as React.

Browse an episode's files, read one, edit one with a conflict that never loses
the draft, keep a ceremony's working notes, and name the artefacts a circle was
held about.

```bash
npm i @miadi/episode-ui
```

```jsx
import { EpisodeFileBrowser, EpisodeTextEditor } from "@miadi/episode-ui"
import "@miadi/episode-ui/styles.css"

<EpisodeFileBrowser
  files={files}                    // from @miadi/episode-vessel, however you fetched it
  capabilities={capabilities}      // from @miadi/episode-vessel/permissions
  selected={open?.relativePath}
  onSelect={(file) => open(file)}
/>
```

## The contract

**Data and callbacks in, intent out.** No component fetches, holds a URL or a
token, knows a chronicle root, or decides what a person is allowed to do. The
host resolves capabilities and remains the authority; a capability here decides
only what is *offered*. `test/contract.test.mjs` asserts it — the sources
contain no `fetch(`, no URL, no `node:fs`, no `process.env`.

This is the pattern `@miadi/attention-ui` and `@miadi/capture-ui` already use.

## Components

| component | what it is for |
|---|---|
| `EpisodeFileBrowser` | the vessel's files, filterable, with an optional attach control when a ceremony is in context |
| `EpisodeTextViewer` | read one artefact; pass `renderMarkdown` to render, omit it and the source is shown |
| `EpisodeTextEditor` | edit one; carries `expectedRevision` and handles the 409 |
| `CeremonyNoteEditor` | a ceremony's working notes |
| `CeremonyAttachments` | what a circle was held about |
| `EpisodeShelfFilter` | find an episode by number, title or slug |

## The conflict path is the point

When someone else writes between load and save, the vessel refuses and hands
back the revision on disk. `EpisodeTextEditor` then keeps the draft in the
textarea and says so, shows what is on disk now rather than a status code, and
offers reload as a choice the person makes. **A save is never retried
automatically** — overwriting someone's work silently is the failure the guard
exists to prevent, and a retry is exactly that.

## Markdown

The package ships no markdown engine. Miadi renders with `react-markdown`,
gmtermux with `marked` + `sanitize-html`, and a second engine here would be a
second sanitisation boundary to keep correct. Pass `renderMarkdown` or get the
source, which is always safe.

## Styling

One stylesheet of plain class names over CSS custom properties, set from a
`EpisodeUITheme` through `themeVars(theme)`. Override the properties, override
the classes, or write your own stylesheet against the same names. Touch targets
are 40px because the first surface this runs on is a phone.

Ref jgwill/Miadi#651.
