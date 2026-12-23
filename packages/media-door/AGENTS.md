# package `@miadi/media-door`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package. Pointers live here (jgwill/Miadi#685).

- Implements "The media door" and the agent door of `rispecs/media-provider/media-provider.spec.md` (jgwill/Miadi#1218).
- Asked for by Guillaume on 2026-12-23, in Episode 591 (miadi-chronicle://591): the factory's own `media.sanctuaireagentique.com` over its own R2 bucket, independent of any one contributor, so Jerry and the Chronicle use the factory's libraries.
- Uses `@miadi/media-provider` (jgwill/Miadi#1329) and `@miadi/media-provider-r2` (Jerry, jgwill/Miadi#1335, Episode 596 chapter 2).
- On gaia: a user service behind the `sanctuaireagentique.com` tunnel, state in `/srv/miadi/factory/media`, bucket `miadi-media` (private).
- 0.2.0 (2026-12-23), from the Episode 587 companion seat's review: a browser signed in to Miadi opens `/o` under the app's host at `/media/` (the tunnel routes that path to the door; the host-only cookie is never widened), takes and captures are refused, and `backup` keeps the records in the bucket (a user timer runs it on gaia).
- 0.4.0 (2026-12-23), Guillaume's word of 14:22 and 14:25 relayed by the Episode 587 companion seat (V1 to V6): pages on the media host, the sign-in hand-off, short addresses read from the film records (`miadi.film.v1`, `versions[].media`) and from `media:`, shares with the same page.
- 0.5.0 (2026-12-23), from the second reading of the door and its deliveries (Mission S, repaired by Mission T, both in Episode 587, miadi-chronicle://587): what is private is told by the bytes, through `refusePrivateMedia` of `@miadi/inquiry-weave`, the one function that Miadi's episode door uses too; the media sign-in ends with Miadi's; an outage of Miadi is not "nobody"; the page says why a piece does not play.
- `test/page.test.mjs` drives the page in Chrome and is skipped on a host with none (`CHROME_BIN` names another).
- Not yet: grants to agents, who reads takes and captures (Guillaume, in the ceremony miadi-ceremony://fa3864d2-e47e-4b3c-86d4-af7b8ed85d39), the Dropbox adapter.
