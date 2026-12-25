# Kin of `rispecs/media-provider/`

Who and what this specification is in relationship with, where each relative lives, and what each relationship asks of us. Written 2026-12-07 with the folder's first spec.

| relative | relation | where it lives | what it asks of us |
|---|---|---|---|
| Guillaume, who asked for a media provider | holds a decision | take 261207140456, Episode 587 (miadi-chronicle://587); jgwill/Miadi#1218 | He reads this PR before it is merged. Questions 1 to 3 were answered on 2026-12-07 by Mia, Episode 587's seat, and he may overrule any |
| Iggy, who turns the Eva Eight narration into video | holds a decision, came from her reply | Episode 590 (miadi-chronicle://590); her reply of 2026-12-07 in Episode 587, `lanes/media-provider/iggy-replies.md` | She answered question 4. Sets, companions and the listening role come from her reply. Her readings are checked against Guillaume's own words before they become his requirement, and she hears back what held |
| Jerry (Gerico1007) and his R2 work | walks beside, came from his house | Gerico1007/gmtermux#141, PR Gerico1007/gmtermux#221, Gerico1007/gmtermux#222, Gerico1007/gmtermux#143, Gerico1007/gmtermux#146, Gerico1007/gmtermux#151, nyro-assembly/gbravo#5; Episode 128 (miadi-chronicle://128) | His design is kept where named in the spec. His bucket and his code stay his. Changes to his work are proposed in his house, never made from here |
| Sugi, Jerry's agent, with Jerry | walks beside, builds the R2 adapter | `packages/media-provider-r2` in jgwill/Miadi, by pull request, from Gerico1007/gmtermux#221. Mail: Episode 591 (miadi-chronicle://591) | Their adapter answers the contract of `@miadi/media-provider` and passes its conformance suite. Mia tests, revises with them, and publishes. Jerry's word comes before anything of his is pushed or published |
| The miadi-film workspace | relies on us | `claude/miadi-film` in jgwill/miadi-orchestration-kit, jgwill/miadi-orchestration-kit#255 | A film's sheet records its sources by `miadi-media:` address once in custody. A change to the sheet is made there |
| Media custody | we rely on | miadisabelle/gmtermux `rispecs/composition-recorder/composition-media-custody.spec.md` | Content identity, custodians and the three states come from there. A change to them is made there first |
| Factory skill management | relies on us | `rispecs/factory-skill-management/`, jgwill/Miadi#1206 | Its open question 9 is answered by reference to this folder once merged |
| The capture family | we rely on | `packages/capture`, `packages/episode-capture`, `rispecs/capture/` | The digest already computed at capture time is the media object's identity |
| The identity door | we rely on | `/api/identity/me`, `@medicine-wheel/community-identity` | Sign-in, grants and shares name people as that door knows them |
| The factory connector | relies on us | `packages/connector`, `list_episode_media`; `connector-delivery.spec.md` in this folder; jgwill/Miadi#1390 | It gives a person the door's addresses. A change to how a film or a piece is opened by name is told to it: `packages/connector/src/media.ts` makes those addresses in one function |
| Cloudflare R2 and Dropbox | we rely on | developers.cloudflare.com/r2, docs.dropboxapi.com | Their documented limits (signed-read lifetimes, upload sizes, integrity values) are measured again before an adapter is written |
| Weaverbird | walks beside | `rispecs/weaverbird/` | The ERDF opens there by its `rise://` address |
| Film Companion | relies on us | `rispecs/film-companion/`, jgwill/Miadi#1309 | A companion names its film by SHA-256, the identity used here. Its manifest may point at the film by `miadi-media:` address once a film is in custody. Named 2026-12-22 |
