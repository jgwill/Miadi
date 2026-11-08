## Context

Guillaume opened a cycle of five user-experience areas on 2026-10-29. Each area arrives as a screenshot of the app on :3335. Each one is built on `main`, checked by cheaper-model subagents, and put back into production on :3335. Jev scores the related enhancements around each area (`skills/proposal-visualization/scoring/score-proposal.mjs` in jgwill/miadi-orchestration-kit). The packages the work touches are published.

- **Area 1, home "Where you sit" rail.** `CircleRail` in `components/wall/wall.tsx` showed each circle on one line, cut off after about 25 characters, with only a browser title on hover. Many names share the prefix "Follow-up at the date:", so the rows could not be told apart. Below 1024px the rail rendered after the whole feed, and the strip above the composer showed names only.
- **Area 2, the circles' memory on the home page.** The ceremony room has "Ask the circle's memory" (this ceremony, this circle, all my circles). The home page has no way to ask the memory of every circle a person sits in, and no component that presents what the memory answers.

Areas 3 to 5 are added here as they arrive.

## Desired State

- Every circle row on the home page shows its name in full or on two lines, with a shared prefix shown as a small label, and a line under it (ceremony open, people seated, last active).
- On a pointer device, a hover card shows the circle's intention, visibility, the person's role, members, episode, open ceremonies, latest turn and its `miadi-circle://` address.
- On a phone, a strip of cards at the top of the wall opens the same detail in a drawer.
- The rows come from one reusable component (`components/web-slice`, places from `lib/web-slice.ts`), so other pages can show where a person sits.
- The home page has a memory panel that asks across all the person's circles, with a reusable component for asking and one for presenting answers. The prompt wrapper it uses can be read and edited on the platform.
- Each area is live on :3335, and its packages are published.

## Action Steps

- [ ] Area 1: `lib/web-slice.ts` + `components/web-slice/web-slice.tsx` + the extended `GET /api/wall` circles, tested (`tests/web-slice.test.mjs`), rebuilt on :3335
- [ ] Area 2: the home memory panel and its reusable ask and answer components, with upstream changes where the wheel's memory needs them
- [ ] Areas 3 to 5 as their screenshots arrive
- [ ] Publish the touched packages and run `scripts/ops/miadi-delivery.sh` when the cycle closes

## Structural Tension

The home page lists where a person sits, but it says almost nothing about each place, and on a phone it hides that list below the feed. The circles' memory can be asked only from inside one ceremony. The cycle builds a home page that shows those places, and the memory across them, on desktop and on a phone.

## Related

- jgwill/Miadi#690 and jgwill/Miadi#698: circle memory through the wheel (`wheel().memory.ask`)
- jgwill/medicine-wheel#149: the wheel's memory door
- jgwill/Miadi#867: Episode Root Circles, which make most of the rows on the rail
- Episode 564 (miadi-chronicle://564): Jev decides with the Factory
