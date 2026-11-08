# package `@miadi/episodic-memory-schema`

Types and JSON Schema for episodic memory — one session = one episode, fed back to Miadi world memory at session close by the Export Steward.

## How to Work Here

Episodic memory is the session-to-session continuity layer. When a Storyweaver session ends, the Export Steward extracts an episode object from this schema and writes it to world memory. The next session inherits what the previous one built. Keep the schema stable — downstream serialization depends on it.

## Memory Type Framing

| Memory Type | Storyweaver Analogue |
|-------------|----------------------|
| Episodic (events) | **This schema** — one session record |
| Semantic (facts) | Story Bible |
| Procedural (how-to) | Skills + agent rules |

## The chronicle→book edge

**This package owns the DECLARATION of that edge, and only the declaration.**
`StoryManifestEntry`, `StoryLibraryManifest`, `observeStoryLibrary`, `indexStoriesByEpisode`,
`linkStoryForms` and `EpisodeManifestEntry.stories` all live here, filesystem-free: they shape
a snapshot they are handed and never read a directory.

The other three halves live elsewhere and no new package is created for any of them —
`@miadi/inquiry-weave` enumerates the shelf (`buildStoryLibraryCatalog`, and the
`inquiry-weave stories` / `catalog` subcommands) and never authors a story; `packages/passages`
derives a book from a vessel as a read-only projection of the chronicle; `app/chronicle`
renders and serves and scrapes nothing. See `packages/AGENTS.md` (jgwill/Miadi#592).

## Key Decisions

- `schema/` holds the JSON Schema — source of truth for validation
- `src/` holds TypeScript types (currently hand-written, future: generate from schema)
- `examples/` — reference episode objects for testing and documentation
- Schema changes must be backward-compatible or versioned

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Editing TypeScript types without updating JSON Schema | Schema is source of truth — types follow schema |
| Breaking required fields | Check all consumers before removing required props |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The declaration half of the chronicle→book edge: `packages/AGENTS.md` (jgwill/Miadi#592).
- Reviews in an episode: jgwill/Miadi#682; the `review:<uuid>` shape was set on the wheel in
  Episode 345.
- Screenwalks: jgwill/Miadi#707. The type comes from Episode 550's `diagrams/screenwalk.erdf.json`
  and its two state machines; `screenwalk.json` beside `capture.json` was Guillaume's decision D1 on
  2026-10-06 (proposal page `screenwalk-record-proposal.html` in that episode). The test fixtures are
  Episode 550's four hand-written records as of that day.
- Notebooks: jgwill/miadi-orchestration-kit#80 (A1). The shape is what Deep Diver's `/deepdive` wrote by hand in
  Episodes 120, 140 and 550 on 2026-10-07/10; those three entries are the test fixtures (`test/fixtures/notebooks/`).
- Storyweaver grounding: `foundations/narrative-studies-and-digital-storytelling/`.
- Consumers in the app: `app/chronicle` (transpiled via `next.config` `transpilePackages`).
- The README's version list stopped at 0.2.0 while the package reached 0.11.0; replaced by a
  sentence on 2026-09-25.
- `rispecs/`: the package's RISE pair; not shipped.
- jgwill/Miadi#767: `EpisodeCaptureAudio.durationSeconds` (0.14.1), the duration measured from the file. Its observation and the capture manifest entry carry it only when it is a finite number of seconds, zero or more.
