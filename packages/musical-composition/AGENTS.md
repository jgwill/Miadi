# package `@miadi/musical-composition`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Born as `@miadi/composition` (commit `29673b6c`); the three roles were separated at the
  human's ruling, 2026-08-09, that entangled they "will always be confused".
- Songbird ruling, 2026-08-09: it is "really part of what's going to help me create some
  musical elements to my film." It runs today in miadisabelle/gmtermux (branch
  `50-songbird-sung-capture` lineage), protected by the strangler rule: nothing that sings
  falls silent.
- Vocabulary law: `rispecs/capture/capture-vocabulary.spec.md` §3. The studio successor's shape was held
  by the human (§11.2) until William answered it on 2026-10-10: jgwill/eury `apps/studio`, a
  Next app on gaia first (`9e90066a`, jgwill/Miadi#768).
- jgwill/Miadi#768: `CompositionStore` and the manifest law, lifted from miadisabelle/gmtermux
  `web/pixel/compositions/*` (store, clips, texts, images, midi, movement, capture-bundles) and
  `web/movement/studio.mjs` (its attach). See jgwill/eury
  `rispecs/gmtermux-migration/composition-reuse-map.md` (P1, M01 to M08). What changed from
  gmtermux:
  - every manifest write is atomic, where four were not (map F2);
  - one tlid rule for movement takes (map F3);
  - slug and file-name checks;
  - one change at a time per composition.
  The MIDI reading matches gmtermux's on all 8 Songbird takes under `/srv/miadi/healing`.
- The old README said the package was private; it has been on npm (0.1.0) since.

## PROVENANCE (moved from the README, kept verbatim)



The paragraph below was written by the human at the top of this README's
ancestor, when the package was still `@miadi/composition` (committed at
`29673b6c`). It is kept verbatim, in this package, because this is where the
wound was named: the discovery that one word — "composition" — was carrying the
musical domain, the capture act, and the migration path all at once. Naming
that entanglement is what founded this domain home, so the founding document
keeps the founder's words.

> STATUS: some of the definitions bellow comes from spagetti-code that agents could not understood the difference between a musical-composition versus a simple need to shoot a voice memo.  I think the term 'composition' alone is not vocabulary enough to describe the musical artifacts versus some recording that are not of that domain alone.... Something that was not there when I started using gmtermux was a way to work within that episodic environment and its app and started using the 'composition.json' not for its original intended purpose and this here feels like a splash of the spagetti that is not yet resolved.  For sure, the recent `@miadi/recording` and `@miadi/recording-client` are meant to offer a more clear separation of the musical-composition domain versus the simple recording domain for which we shall be capable to work within what we call 'episodes' / miadi-chronicle in my case (I have no idea how other  member of the community will actually use such tools but surely, the need for something that is not a direct product created such as a musical peace, a film animation or other thing needs a numbered ways to organized ourselves which is what I created in `@miadi/episodic-memory-schema` that obviously, I'll want musical-composition to be capable to be part of it but not with the how the original created REAME by agent had actually understood it.  Maybe the `@miadi/episodic-memory-schema` will need adjustments simply because this spagetti might have been introduced long time ago when clearly, I started in such path `/workspace/repos/miadisabelle/gmtermux/compositions-nyro/ep122-chronicle-runtime-and-forgewright-interface` and others recording and classifying what is meant to be into `/srv/miadi/episodes/miadi-chronicle/2026-07-10-episode-122-chronicle-runtime-and-forgewright-interface` if there's one refactoring and adjustments of all that, it is that this folder `/workspace/repos/miadisabelle/gmtermux/compositions-nyro` that the Pixel Recorder was running on the same port as the 'Composition' 8768 is meant to run into another port using `@miadi/recording` and the gmtermux-composition and our own `@miadi/composition` is meant to be used for musical-composition and not for simple recording therefore, it will consume the `@miadi/recording-client` that will consume a simple recording services that you'll be capable to also trigger from the whole 'miadi-chronicle' various interface running on the 8031 (miadisabelle/forgewright which shows our chronicle, diagrams and this would be where you would actually do recordings (within the chronicle tab to actually add to an episode which supports what you'd create with your agent in their respective studio for which one of them is musical-composition.
