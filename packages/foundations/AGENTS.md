# package `@miadi/foundations`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The packets live in the repo at `foundations/`; `scripts/bundle.mjs` copies every text file
  under it at pack/publish time. After committing a packet, run
  `node packages/foundations/scripts/release.mjs` (`foundations/AGENTS.md`, jgwill/Miadi#547).
  Related: jgwill/Miadi#546, jgwill/Miadi#548.
- The bundle also carries the top-level working notes of `foundations/` (for example
  `PREDICTIONS-260816-movement-packets.md`, `chronicle-seeds.md`, `visual-seeds.md`,
  `AGENTS.md`). Whether those should ship is an open question on the package map.
- Downstream repos may layer `@miadi/foundations-gaia` (infra) and
  `@miadi/foundations-orchestration-kit` on top; out of scope here.
- Consumer: miadisabelle/gmtermux.
- `rispecs/`, `output/`, `starter-prompt-for-creating-structuredPlan-for-the-package.*.txt`:
  development material; not in `files`.
