# What I expect the review of the desk MVP to find — written before it runs

2026-10-16, the seat `miadi-proto-2610150828-writers-authors-desk` (Claude Opus 5.5), before an
adversarial reviewer reads the change. Written first so the contrast cannot be claimed afterwards.

The change: `@miadi/authors-desk` 0.2.0 (the `./ncp` subpath, `cite`/`uncite`, `setStoryTitle`,
`removeFromDoorway`, the compaction artifact in `checkpointPointer`), the open door's rule for a path
inside an episode (`app/chronicle/lib/openRef.ts`, `app/api/chronicle/open/route.ts`), and the desk
on :3335 (`app/ncp/desk/**`, `app/api/ncp/desk/**`). Ref: jgwill/Miadi#780, #713.

## Where I expect findings

- E1. **The write rule in `caller.ts`.** The shared writer (header or studio cookie) writes any desk,
  a person's included. A reviewer may call that too wide. I hold that it is the writer token's
  existing trust, but the rule is new code and the place a mistake would cost most.
- E2. **Reading another author's desk.** Any reader of the studio reads every desk with `?author=`.
  A desk is private writing; I expect this named as a privacy finding.
- E3. **Crossing file trust.** `readCrossing` returns the file as JSON to the client. If someone
  wrote a hostile crossing.json, the page renders its strings. React escapes text, so I expect no
  XSS, but the reviewer may flag it.
- E4. **The door's new fallback.** `fileFor` routes any existing file inside a public episode to the
  room for a visitor, which may name files a visitor could not see before (the room's own reader
  still decides). I expect a reviewer to ask whether `desk/` files of a public episode become
  readable by visitors through the room.
- E5. **Client state after a refused save.** `commit` keeps the draft but some moves (cite, state)
  leave the page showing the old desk; I expect a UX finding there, not a data loss.
- E6. **Race in `saveDesk`.** Read, compare, write is not locked across processes. One server
  process makes it a narrow race; I expect it named and judged acceptable.

## Where I expect none

- No path traversal through the author key or the episode ref (both are pattern-checked and the
  episode resolves through `@miadi/episode-vessel`).
- No agent text reaching a revision: the only writers of `revisions` are `addCard` and `reviseCard`
  from the editor's own draft, and the server refuses an exact copy of a suggestion's text.
