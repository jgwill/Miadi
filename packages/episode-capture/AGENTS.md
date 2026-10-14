# package `@miadi/episode-capture`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#644: this package is the address of the association ceremony.
- jgwill/Miadi#622: three episodes carry `/data/data/com.termux/files/home/…` as provenance,
  which is why every recorded path is relative.
- `rispecs/capture/capture-vocabulary.spec.md` §6: an id the wheel minted is permanent.
- Ancestor: miadisabelle/gmtermux `web/pixel/episodes/captures.js`.

### Why this package exists

`@miadi/capture` opens by stating what it will not do:

> A take is durable before it belongs to anything… Association is owned elsewhere.

Elsewhere had no address. The only implementation of the ceremony lived in gmtermux, which is why every capture bundle in the chronicle was written by the lineage the `@miadi/*` packages were meant to replace — 33 of them, against one `miadi.take.v1` record. This package is that address (jgwill/Miadi#644).


### Parity with the ancestor

`test/gmtermux-parity.test.mjs` reproduces real bundles from the chronicle and asserts the descriptor matches key for key — including each transcript's sha256, which catches any change to newline policy, encoding or the filename rule. **8 real bundles reproduce exactly.**

What did not come across from `web/pixel/episodes/captures.js`: HTTP status codes thrown out of a storage layer (`EpisodeCaptureError(…, 409)`), a global recordings directory, and `readFileSync` hashing that blocks the recorder's event loop on a phone.


jgwill/Miadi#767: `readEpisodeTakes` replaces the takes views jgwill/eury (`apps/episodes/lib/takes.ts`) and gmtermux's recorder built by hand; `durationSeconds` on the store comes from `@miadi/capture-service`'s `probeDurationSeconds`. On gaia it reads 121 takes in 13 episodes; E339 gives 73 takes, 42 with audio on the host, as eury's panel counts.
