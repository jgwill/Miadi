# package `@miadi/episode-vessel`

## Relations — issues, repos, episodes, grounding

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
