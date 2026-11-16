# package `@miadi/media-generation`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Implements the provider-neutral contract of jgwill/Miadi#1036, specified in
  `rispecs/media-generation/00-media-generation-master.spec.md` and `01-provider-contract.spec.md`.
  First provider: `packages/media-generation-elevenlabs` (jgwill/Miadi#1034).
- Asked for in Guillaume's voice take `261116144721`, Episode 44 (miadi-chronicle://44): two
  packages, the provider one able to make music too.
- Field names follow `foundations/production-script-and-take-records/` (`miadi-foundation:production-script-and-take-records`):
  P2 ClipPromptVersion → `PromptVersion`, P3 GenerationJob → `GenerationJob` (with `origin: manual`),
  P4 generated Take → `GeneratedTake`. P5 TakeMark (a person's judgment) is deliberately not here.
- Take numbering follows P4's proposal for the packet's open question Q1 (count within a shot
  across prompt versions). If Q1 is settled the other way, `nextTakeNo` changes.
- The job reference `miadi-media:job/<id>` is this package's proposal for the master spec's open
  decision on reference syntax; the take keeps Episode 120's capture address. The TLID rule is
  `@miadi/capture`'s `tlidOf`, the one implementation.
- Precedent for the split: `packages/tracing` and `packages/tracing-langfuse`.
- Not here: the episode workspace (jgwill/Miadi#1033), the host's webhook route and take
  persistence, speech (`@miadi/voice`), musical composition from ABC (`@miadi/jeremyai`, jgwill/Miadi#1035).
