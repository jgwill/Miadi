# package `@miadi/pde-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published with the package and describes behaviour only. Pointers live here (convention: jgwill/Miadi#685).

- jgwill/Miadi#1081 opened it; spec `rispecs/pde/04-pde-reading-packages.rispec.md` (the reading order, the cards, the directions, what grounds each part).
- The first decomposer's reading (IAIP, `/opt/iaip/app/prompt-decomposer`) gave the compass with the selected direction beside it and the four cards. Its emoji became lucide icons (they sit in controls) and its colours became the wheel's tokens.
- Every change meets the Miadi UI signature and its gate: `skills/miadi-ui-signature/SKILL.md`. Contrast is measured in both themes; the values are in the header of `styles.css`.
- Consumers: `app/pde/[uuid]/page.tsx` (stylesheet imported in `app/pde/layout.tsx`). Phase 2 moves the list's `DecompositionCard` here.
- On npm since 0.1.0 (2026-11-22, Guillaume's "yes publish", D2 of spec 04). Publish with `pnpm publish` from the package folder, `@miadi/pde-core` first.
