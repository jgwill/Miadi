# package `@miadi/media-door`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package. Pointers live here (jgwill/Miadi#685).

- Implements "The media door" and the agent door of `rispecs/media-provider/media-provider.spec.md` (jgwill/Miadi#1218).
- Asked for by Guillaume on 2026-12-23, in Episode 591 (miadi-chronicle://591): the factory's own `media.sanctuaireagentique.com` over its own R2 bucket, independent of any one contributor, so Jerry and the Chronicle use the factory's libraries.
- Uses `@miadi/media-provider` (jgwill/Miadi#1329) and `@miadi/media-provider-r2` (Jerry, jgwill/Miadi#1335, Episode 596 chapter 2).
- On gaia: a user service behind the `sanctuaireagentique.com` tunnel, state in `/srv/miadi/factory/media`, bucket `miadi-media` (private).
- Not yet: a browser's sign-in on `/o` (the identity cookie is set for the app's host), grants to agents, the Dropbox adapter.
