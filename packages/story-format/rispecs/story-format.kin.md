# Kin of this specification

| Kin | Where | What it asks of this package |
|---|---|---|
| The format's specification | miadisabelle/story-architect-foundational-package, `rispecs/story-format/` (RISE 2.3.0): `SPEC.md`, `03-ncp-bridge.spec.md`, `04-telling.spec.md`, `05-absorption.spec.md` | This package is A1 of `05-absorption.spec.md`. The shape, the telling's rules and the mapping from NCP are specified there |
| The studio's code | the same repository: `src/story/document.ts`, `scripts/ncp-to-story.mjs`, `examples/` | The source of `src/` and `test/fixtures/` here. Both hold the shape until the studio imports the package |
| The episode's side | `packages/episodic-memory-schema/src/episode-story.ts` (jgwill/Miadi#1161) | A story names its episode in `links.episode`. An episode names its stories in `stories:` with the relation `is-told-in` |
| NCP Studio | `packages/ncp-story-studio` | The converter reads a stored project as that package stores it: `project_id`, `document`, `meta` |
| The generator | jgwill/storytelling, `js/` | Step N3 of jgwill/Miadi#1157: a story document as the generator's source |
