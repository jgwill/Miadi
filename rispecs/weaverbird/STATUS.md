# Weaverbird: status

## Built (phase 1, 2026-12-06, branch `feat/weaverbird-access-261206`, jgwill/Miadi#1196)

| piece | where | evidence |
|---|---|---|
| repository drawing reader | `lib/weaverbird/repo-drawing.ts` | `tests/weaverbird-repo-drawing.test.mjs` (9), live read of the #1195 ERD at `dfd5b2ce` by branch, by `pull/1195` and unpinned |
| the gate | `lib/weaverbird/access.ts`, `weaverbird_read` in `lib/community/permissions.ts` | `tests/weaverbird-drawing-route.test.mjs` (7) |
| the agent's door | `app/api/weaverbird/drawing/route.ts` | same test, through the factory's real credential store |
| the canvas page | `app/weaverbird/page.tsx`, `app/weaverbird/WeaverbirdBoard.tsx` | walked at 1280 and 400 px, UI critic and gate |

## Not built

Phases 2 to 7 of [SPEC.md](./SPEC.md#phases). Nothing is exposed until this branch is merged and :3335 rebuilt (H1).
