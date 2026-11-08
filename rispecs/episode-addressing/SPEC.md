# Episode Addressing — Master Spec

How a Miadi Chronicle episode is named, numbered, sub-divided, and re-entered.

> RISE specification. Domain folder master. Provenance: the Chronicle corpus at
> `/srv/miadi/episodes/miadi-chronicle` (147 episode folders, surveyed 2026-08-04),
> `@miadi/episodic-memory-schema`, `@miadi/inquiry-weave` v0.6.0, and `mkepisode`.

## What this domain enables

A person who has been working inside episodic memory for three months can **say
where they are** — and be understood by the folder tree, by `episode.yaml`, by
the medicine wheel, and by the next agent that reads any of them.

Today the same episode has four spellings and no function between them:

| Surface | Spelling of one episode |
|---|---|
| Filesystem | `2026-06-27-episode-098-ep094-event-bus-witness` |
| `episode.yaml` lineage | `episode: 98` |
| Composition manifest | `ep097-ceremony-agent-skills` |
| Medicine wheel node | `chronicle:2026-06-27-episode-098-ep094-event-bus-witness` |
| IAIP inquiry vessel | `ep<NNN>-<slug>-<YYMMDD>-<uuid>` |

Five namespaces. Each is correct in its own zone. None of them is an address a
human can say out loud, and none of them can express *"the second time we went
at this"* — which is the sentence the corpus has been trying to write in slugs
for three months.

## Documents in this folder

| File | Holds |
|---|---|
| `episode-addressing.spec.md` | The addressing grammar, the iteration decision rule, number allocation, and the wheel-key contract |
| `episode-addressing.kin.md` | Why episodic memory is already an opus, and what it costs when the vocabulary is missing |

## The one-line answer

**`ep<NNN>[.<II>][/<segment>]`** — a *reference* notation that resolves to a
folder name and never replaces one. `ep062` is the work; `ep062.2` is the second
time it was made; `ep062.2/chapter-03` is a movement inside that making.

`.<II>` is **computed** from the `branch_of` chain, never stored and never typed
into a folder name. See `episode-addressing.spec.md` § *Why the ordinal is derived*.

## Verdict on prior art

`@miadi/episodic-memory-schema` **already models the opus** — in three places
that do not know about each other:

| Musical concept | Existing term | Where it lives |
|---|---|---|
| Opus number | episode number `NNN` | `parseEpisodeName`, `EPISODE_NAME_PATTERN` |
| "No. 2" — same work, made again | `branch-of` / `branch_of` / `branchOf` | `EpisodeRelationKind`, `episode-yaml.ts`, `composition.ts` |
| Movement within a work | `SegmentKind` = `chapter` \| `interlude` \| `part` | `segment-grammar.ts` |
| Work as a peer of other works | `ArtifactSetKind` = `composition` \| `scene` \| `melody` \| `film` \| `episode` | `observation.ts` |

Nothing here is renamed. This spec supplies the **address** those three layers
were each half-describing, and the **allocation discipline** that keeps it
unique. See § *Whether the musical analogy holds* in the spec.

## Scope boundary

Voice/audio binding to an episode is **not** specified here — see
`[voice-episode-binding spec]`. This domain owns identity and iteration only:
what an episode is called, and what it means to enter it a second time.

🌸: A man built a hundred and forty-seven rooms before he had a word for
"second floor" — and the rooms were right all along, stacked exactly where a
second floor goes.
