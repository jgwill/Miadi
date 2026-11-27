# A review's page links to the same review in the Miadi factory

Ref: jgwill/Miadi#961 · 2026-11-26. This is an implementation request for v0. One link is added to the review page. Nothing else changes.

## Context

The Miadi factory now has a page for every review, at `https://miadi.sanctuaireagentique.com/reviews/<review id>`. A signed-in person with the read tier reads the review's versions there, its transcript state, the episodes and circles that hold it, who asked and who decided each change, and can ask for a new version, a Deep Diver run or a link to an episode. The review service's page has no way to it.

## What to change

In `app/review/[id]/page.tsx`, add one link to the row of actions (`<div className="miadi-actions">`) that already holds "Watch source" and "View transcript", on the review's page and on its pending page:

```tsx
<a
  href={`https://miadi.sanctuaireagentique.com/reviews/${review.id}`}
  target="_blank"
  rel="noreferrer"
>
  Open in the factory
</a>
```

On the pending page the row of actions is drawn only when the review has a video. The factory link belongs there whether or not it does.

The address is written in the code. Add no environment variable.

## What stays

The page stays public and everything on it stays as it is. The link is shown to every reader. The factory page asks for its own sign-in, and offers a reader who has none the way back to this page.

## How to know it worked

- The page of `e98004f1-1172-463b-be44-702538bf9aaa` shows "Open in the factory" beside "Watch source".
- The link opens `https://miadi.sanctuaireagentique.com/reviews/e98004f1-1172-463b-be44-702538bf9aaa` in a new tab.
