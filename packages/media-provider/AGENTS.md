# package `@miadi/media-provider`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration only. Pointers into this repo's issues, episodes and other repos live here. Convention: jgwill/Miadi#685.

- Implements `rispecs/media-provider/media-provider.spec.md` (jgwill/Miadi#1218, specification PR jgwill/Miadi#1220, revision on `spec/1218-media-provider-placement`): "The packages and the agent door", "Providers, configured", "Placement: what is stored where", "Referencing what a person already keeps".
- Asked for by Guillaume: take 261207140456 in Episode 587 (miadi-chronicle://587); the reusable package, its naming, placement by production stage and the media services layer on 2026-12-22, in Episode 591 (miadi-chronicle://591).
- Adapters: `packages/media-provider-dropbox` (Mia) and `packages/media-provider-r2` (Jerry, from Gerico1007/gmtermux#221, through his fork, Episode 596 miadi-chronicle://596).
- Precedent for the split: `packages/media-generation` and `packages/media-generation-elevenlabs`.
- Not here: records and their persistence (custodies, grants, shares, openings), the media door at `media.sanctuaireagentique.com`, the host cache. The service returns records and the platform stores them.
