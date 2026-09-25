# package `@miadi/attention-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#631: the attention contract and its first host.
- jgwill/Miadi#635: quiet history and the public witness boundary.
- Items come from `attention.json` in a chronicle episode, read by `@miadi/inquiry-weave`
  (`readEpisodeAttention`). Consumers: the Miadi web app (`app/chronicle`, `app/docs`) uses
  `@miadi/attention-ui`; miadisabelle/gmtermux uses `@miadi/attention-core`.
- Hosts named in earlier text: a Forgewright view (miadisabelle/forgewright) can reuse the panel.
- `scripts/copy-core-css.mjs` copies core's stylesheet at build time; it is not shipped.
