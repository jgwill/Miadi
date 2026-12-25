# Weaverbird: kin

Who and what this specification is in relationship with, where each lives, and what each relationship asks of us (`llms-rispecs-kinship.md`).

## Came from

- **Guillaume**, take 261205194932 in Episode 587 (miadi-chronicle://587): Iggy needs to reach the diagrams, so she needs a place where she can connect, and a Weaverbird subdomain reached with a token. Asks: keep the name and the public exposure his decision (H1).
- **Iggy**, jgwill/Miadi#1196 (Lumino access for Iggy): her desired outcome, to open a drawing by address, select shapes, explain with them and talk while Guillaume follows. Asks: answer her in that issue with what exists and what does not.
- **jgwill/Miadi#1195**, the first drawing to pass: `rispecs/shorts-registration/shorts-registration.erdf.json`.
- **Episode 587's decomposition**, `.pde/2612051955--420bc676-5bdd-4c2b-9867-adc0223ffdbd/`.

## We rely on

- **`@miadi/stateloom-canvas`, `@miadi/stateloom-react`, `@miadi/stateloom-protocol`** (jgwill/smcraft): the canvases and the element boxes. Asks: a change to how they draw goes there first. Four belong there now: relation labels of an ERD are not in `erdElementBoxes` (the page places them itself with `routeEdges` and `placeLabels` to fit them); label chips stack between close entities and lines cross them; `erdAutoLayout` sizes an entity narrower than a long attribute row; no decision-model board exists (phase 5).
- **`@miadi/inquiry-weave`** (`packages/inquiry-weave`, this repository): `parseRiseUri` and `resolveRiseLocation`. Asks: the order of resolution stays the rise:// door's; change it there.
- **The factory's identity** (`lib/identity.ts`, `lib/api-access.ts`, `@medicine-wheel/community-identity`). Asks: no second gate; a change to who may read goes through `may` and the permission catalog.
- **GitHub's REST API**, read with `MIADI_FACTORY_GITHUB_TOKEN`. Asks: the token never leaves the server.

## Relies on us

- **Iggy** and any agent that talks over a drawing with a factory token.
- **Companion seats** (mia-episode-companion), from phase 4.

## Walks beside

- **rispecs/stateloom-stage-embed**: the same canvases in the episode room, with marks and the stage. Phase 2 and 3 reuse what it built.
- **rispecs/spec-system-binding**: a topic's spec and its system of drawings; a Weaverbird address opens any member of such a system.

## Holds a decision

- **Guillaume**: H1, the name and the route off the tailnet; merging this branch opens the door on the public front behind the token.
- **An admin**: H2, `weaverbird_read` for Iggy.
