# Film and music: status

2026-12-25, jgwill/Miadi#1430.

| slice | part | state |
|---|---|---|
| S1 | The reader, `/chronicle/film`, `/chronicle/music`, their two entries on `/chronicle`, the line under an episode's title | built, tested |
| S2a | A turn and a diary page play the piece their words name: `lib/piece-address.ts`, `GET /api/chronicle/pieces?address=`, `components/pieces/named-pieces.tsx` | built, tested |
| S2b | The field `media` on a turn and on a diary entry, in jgwill/medicine-wheel | built in jgwill/medicine-wheel#213, not released |
| S2c | A piece added while speaking or writing, and "Spoken about here" on the episode | next |
| S3a | A companion's card plays a film, in jgwill/miadi-orchestration-kit | agreed, not built |
| S3b | A piece enters an episode by a person's yes to one file | agreed in principle, waits for jgwill/Miadi#1428 |
| S4 | A recording made for a turn, a moment inside a film, the connector and the media door on the one reader | specified only |

Read by S1: `kind`, `made_by`, `starts_from`, `version`, `boundary`, `instruments`, `seconds`, `key`, `tempo`. Not read yet: `answered_by`, `may`, `files`, `made_in`, `version_of`.

The three film records of today carry no `made_by`, so their cards name no maker. No record says `kind: music`, so MUSIC opens empty.
