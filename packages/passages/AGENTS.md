# package `passages`

## Relations — issues, repos, episodes, grounding

`js/README.md` is published to npm with the package, so it describes behaviour and
configuration only. Pointers into this repo's issues, episodes and other repos live here.
Convention: jgwill/Miadi#685.

- Contracts: `rispecs/mkepisode.spec.md`, `rispecs/episode-to-book.spec.md` §S3 and
  `rispecs/episode-to-passages.contract.md` (full mapping table, the ep311 worked fixture, and
  what a machine cannot produce).
- jgwill/Miadi#490: vessels visible at birth (`--register`, `.mw-registration.json`).
- `--adopt` was written because two episodes in the live chronicle had no `episode.yaml` while
  the wheel reported them healthy. The original example adopted episode 67 (the Renaud meeting,
  `provenance/nicolas-renaud-260619.md`).
- `validate` is the structural half of PARITY ALWAYS; rendering `.twee` to library-visible
  `.html` stays with the Twine repo's donor injector (`miadi-chronicle-to-twine` skill,
  `~/Documents/Twine`).
- The chronicle→book edge and its four owners: `packages/CLAUDE.md` (jgwill/Miadi#592).
- `js/package.json` gained a `files` list on 2026-09-25; before it, `test/` shipped.
- Its dependency ranges (`@miadi/inquiry-weave ^0.12.1`, `@miadi/episodic-memory-schema
  ^0.10.0`) do not reach the current releases (0.13.x, 0.11.x); raising them is a separate
  change that needs its tests run against the new versions.
- `py/`, `publish.sh`, `llms.txt`, `output/`: development material, not in the npm tarball.
