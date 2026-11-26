# 06 — Export: where it landed

## Landed

- Code in `jgwill/Miadi`, branch `feat/1102-screenwalk-entry-door-amend` (worktree `/a/ws/jgwill/Miadi/1102-screenwalk-entry-door-amend`), merged to main, referencing jgwill/Miadi#1102:
  - `packages/episodic-memory-schema/src/screenwalk-registration.ts`: `creative_title`, `proposalNotes`, `entryOf`, `amendmentFromEntry`, `amendmentChanges`; the title rule kept on the title.
  - `lib/screenwalk-registry.ts`: `identityGate`, `isRegistrant`, `amendRefusal`, `relationsTowardEpisode`.
  - `app/api/screenwalks/registrations/route.ts` (amend by entry), `app/api/screenwalks/registrations/[id]/route.ts` (PATCH's who), `app/api/chronicle/episodes/[ref]/relations/route.ts`.
  - `app/screenwalks/new/`, `app/screenwalks/[id]/page.tsx`, `app/chronicle/components/EpisodeRelations.tsx`, `EpisodeRoom.tsx`.
- Tests: `packages/episodic-memory-schema/test/screenwalk-entry-amend.test.mjs`.
- `@miadi/episodic-memory-schema` released, so a consumer of the package reads and writes `creative_title` and keeps it.
- Walked on https://preview.sanctuaireagentique.com (:3363) against a copy of Episode 257, then running on :3335.
- This folder, with its row in `rispecs/README.md`, cited as `rise://jgwill/Miadi/rispecs/screenwalk-entry-door/SPEC.md`.

## How the builder proves it built

- The package tests pass; the round trip of every real registration through `entryOf` amends nothing; the door's proof passes on the preview's copy (`.mia/screenwalk-entry-door-261126/prove-amend.mjs`, its log beside it); Iggy's prepared payload checks as a correction of `stages` and `relations`.
- The acceptance is Iggy's: the prepared correction of 2611260648 through the route, both records re-read at the source, Episode 257's page re-read showing the ten possibilities.

## Who builds next

The factory, from `STATUS.md` "What is not yet".
