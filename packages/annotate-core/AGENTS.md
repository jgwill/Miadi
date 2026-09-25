# package `@miadi/annotate-core`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#683: the reply annotator (`@miadi/annotate-core`, `@miadi/annotate-ui`) and
  `--annotate --occurrence`.
- Consumers: the Miadi web app (`components/tide/reply-annotator.tsx` in the `/tide` pane
  inspector, through `@miadi/tide`) and miadisabelle/gmtermux.
- Contrast floor: `test/contrast.test.mjs` checks every text colour at 4.5:1 on every surface.
