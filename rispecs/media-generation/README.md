# Media Generation

Status: intention draft for jgwill/Miadi#1036. API behavior and package
boundaries are not yet verified or settled.

Read in this order:

1. [`00-media-generation-master.spec.md`](./00-media-generation-master.spec.md) —
   the factory capability and proposed package boundaries.
2. [`01-provider-contract.spec.md`](./01-provider-contract.spec.md) — the
   provider-neutral job and result vocabulary.
3. [`02-elevenlabs-avatar-video-provider.spec.md`](./02-elevenlabs-avatar-video-provider.spec.md) —
   the first provider stub for jgwill/Miadi#1034.
4. [`03-studio.spec.md`](./03-studio.spec.md) — phase 2: the studio where a
   person works with the takes (projects, board, marks, library), with the
   decisions taken on its proposal (jgwill/Miadi#1033).
5. [`media-generation.kin.md`](./media-generation.kin.md) — relations,
   boundaries, and propagation needs.
5. [`03-mietta-miaco-pragmatics-sequences.spec.md`](./03-mietta-miaco-pragmatics-sequences.spec.md) —
   seven proposed clips with Mietta on pragmatics and the miaco parts they open, with the
   next clip in three variations. The prompts are in
   [`mietta-miaco-pragmatics-sequences.workspace.json`](./mietta-miaco-pragmatics-sequences.workspace.json);
   `scripts/media-generation/clip-prompt.mjs` prints one. Nothing is generated.

The vocabulary is a seed only. Its proposed foundations location is beside
`foundations/tracing-provider-vocabulary/`; research and canonical definitions
remain future work.
