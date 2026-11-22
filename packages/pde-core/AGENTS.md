# package `@miadi/pde-core`

## Relations — issues, repos, episodes, grounding

`README.md` is published with the package and describes behaviour only. Pointers live here (convention: jgwill/Miadi#685).

- jgwill/Miadi#1081 opened it; spec `rispecs/pde/04-pde-reading-packages.rispec.md`. Phase 2 (`05-pde-lineages-and-phases`) adds a `./fs` subpath carrying `lib/pde/fs-store.ts`, `tree-reader.ts`, `steers.ts` and a settlements reader.
- The shapes follow what miaco writes: jgwill/mia-code `miaco/src/decompose.ts` and `src/settle.ts` (jgwill/mia-code#99). A change there comes first; this package follows.
- Direction names come from `@medicine-wheel/ontology-core` `DIRECTION_VOCABULARIES.decomposition`. Do not write direction strings here; the west/north question is jgwill/medicine-wheel#113 and D1 of spec 04.
- Consumers: `@miadi/pde-ui`, `app/pde/[uuid]/page.tsx`.
- On npm since 0.1.0 (2026-11-22, Guillaume's "yes publish", D2 of spec 04). Publish with `pnpm publish` from the package folder, `@miadi/pde-core` first.
- The lineage and phases, for the next instance: `skills/miadi-pde-lineage/SKILL.md`.
