# package `@miadi/episode-vessel`

## Relations — issues, repos, episodes, grounding

### Where the code lives (from 0.5.0)
- jgwill/medicine-wheel#166: the source moved to jgwill/medicine-wheel `src/episode-vessel` and is published as
  `@medicine-wheel/episode-vessel` in the suite (0.25.0). This package re-exports it with the same entry
  points. Change the code there. The tests here stay as conformance tests of the re-export.
  Rule and academic grounding: `skills/medicine-wheel-upstream-delivery` ("The direction").

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

### Provenance
- Lifted from `miadisabelle/gmtermux:web/pixel/episodes/store.js`, the one place this law had
  been written and proven, and from `jgwill/Miadi:lib/chronicle-vessel.ts`, which had copied
  half of it by hand (jgwill/Miadi#651). jgwill/Miadi#644 applies the same measurement to
  captures.
- Consumers: the Miadi web app (`app/chronicle`) and gmtermux's episode store. CommonJS
  `require()` of the ESM build was proven on Node 24 on gaia and on the Android device (ilex).
- Accepting both ceremony id forms came from finding that half the wheel's ceremonies were
  unwritable when only one was accepted.
- `./http` and the manifest lists (`references`, `sourcePaths`, `issueUrl`): lifted from Miadi
  `app/api/chronicle/episodes/[ref]/files/**` and `app/chronicle/lib/episodeRoom.ts`, and from
  jgwill/eury's copy in `apps/episodes` (jgwill/Miadi#766). The list reader was checked against
  a full YAML parser on every `episode.yaml` in the gaia chronicle (149 of 149 agree). Miadi's
  routes still carry their own code until they migrate.
- Consumers added by jgwill/Miadi#766: jgwill/eury `apps/episodes`.
- jgwill/Miadi#767: `mayReadOutsideRoom` takes a predicate, and `resolveEpisodeFile` refuses a
  symlink at any segment. jgwill/eury found that a folder symlink inside the vessel
  (`captures/x -> ../ceremonies`) carried a path past a check made on its spelling. In the gaia
  chronicle one folder symlink points inside its vessel (E098 `_LN2_Ilex_Sync -> _ilex/…`). Its
  files still read by their real path, but no longer through the link.
