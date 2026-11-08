# package `@miadi/annotate-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#683: the reply annotator (`@miadi/annotate-core`, `@miadi/annotate-ui`) and
  `--annotate --occurrence`.
- Consumers: the Miadi web app (`components/tide/reply-annotator.tsx` in the `/tide` pane
  inspector, through `@miadi/tide`) and miadisabelle/gmtermux.
- Parity: a test holds this package's markup to `@miadi/annotate-core`'s `renderAnnotatorHtml`. `scripts/copy-core-css.mjs` copies core's stylesheet at build time; it is not shipped.
