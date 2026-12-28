# Film and music: status

2026-12-25, jgwill/Miadi#1430.

| slice | part | state |
|---|---|---|
| S1 | The reader, `/chronicle/film`, `/chronicle/music`, their two entries on `/chronicle`, the line under an episode's title | merged, jgwill/Miadi#1443 |
| S2a | A turn and a diary page play the piece their words name: `lib/piece-address.ts`, `GET /api/chronicle/pieces?address=`, `components/pieces/named-pieces.tsx` | merged, jgwill/Miadi#1444 |
| S2b | The field `media` on a turn and on a diary entry, in jgwill/medicine-wheel | released in 0.35.0, jgwill/medicine-wheel#213 |
| S2c | A piece added while speaking or writing: `components/pieces/add-piece.tsx`, `GET /api/chronicle/pieces`. "Spoken about here" on the episode: `GET /api/chronicle/pieces/spoken?episode=`, `app/chronicle/components/SpokenPieces.tsx` | built, tested |
| S2d | The site keeps the field and reads it: `app/chronicle/lib/keptPieces.ts`, both routes, `components/pieces/named-pieces.tsx`. A film's page says where it was spoken about: `GET /api/chronicle/pieces/spoken?address=`, `app/chronicle/components/SpokenOf.tsx` | built, tested |
| S3a | A companion's card plays a film or a piece of music, in jgwill/miadi-orchestration-kit. It reads `GET /api/chronicle/pieces?address=` with its reader's sign-in, which S2c allows | merged, jgwill/miadi-orchestration-kit#333, version 0.6.88. It plays once S2c is in service |
| S3b | A piece enters an episode by a person's yes to one file | agreed in principle, waits for jgwill/Miadi#1428 |
| S4 | A recording made for a turn, a moment inside a film, the connector and the media door on the one reader | specified only |

Read by S1: `kind`, `made_by`, `starts_from`, `version`, `boundary`, `instruments`, `seconds`, `key`, `tempo`. Not read yet: `answered_by`, `may`, `files`, `made_in`, `version_of`.

The three film records of today carry no `made_by`, so their cards name no maker. No record says `kind: music`, so MUSIC opens empty.

2026-12-26, jgwill/Miadi#1309: a film has a page of its own, `/chronicle/film/<episode>/<name>`, and its card opens its book when one is kept (`rispecs/film-companion/04-viewer.spec.md`, The hosted book).

## Known limits

- A piece is found by the field `media` and by the address in the words. A turn that only says a title is not found.
- An answer given to a turn keeps no field, and is not listed on a film's page.
- A piece of music has no page of its own, so nothing says where it was spoken about, except its episode's page.
- A card keeps its dark ground on a light page.
