# package `@miadi/factory-gate`

## Relations — issues, repos, episodes

- jgwill/Miadi#1289: why it exists. A person's factory token writes in a studio outside the factory.
- jgwill/eury#26, step O8: the first consumer. The eury studio (`apps/studio/lib/gate.ts`, and the copy in `apps/episodes`) swaps its writer-token-only gate to this package. Its header names this as "E12 (the carriers in a package) replaces both copies".
- The factory side it asks: `app/api/identity/me/route.ts` (`api_tier` from `lib/api-access.ts` `tierOfIdentity`), and the carriers in `lib/api-gate.ts` (`presentedToken`, `tokensMatch`) and `lib/identity.ts` (`IDENTITY_COOKIE`).
- The same question inside another package: `packages/connector/src/people.ts` (`identify`), which keeps a retry budget for a sign-in. This gate asks once per request with a timeout, because it answers a write in progress.
- Asked by William through A1 JamAI (`miadi-tmux://gmusic@eury:a1-nairobi-jamai-2612141219`, brief `BRIEF-COORD-GMUSIC-FACTORY-TOKEN.md`) and steered by Nyro (A4). Built in `miadi-tmux://mia@eury:coord-gmusic-2612141228`.

## Why not in `@miadi/episode-vessel`

eury already imports `@miadi/episode-vessel`, but since 0.5.0 that package re-exports `@medicine-wheel/episode-vessel`, and its code is changed in jgwill/medicine-wheel. A check that asks the Miadi factory is Miadi's, so it lives here, with no dependency, and the vessel stays the file law of an episode folder.

`README.md` is published to npm, so it holds behaviour and configuration only (jgwill/Miadi#685).
