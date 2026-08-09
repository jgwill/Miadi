# @miadi/composition-to-episode

The migration weaver. This package reads a **legacy gmtermux composition
folder** and weaves its provenance into a **miadi-chronicle episode**:

```bash
composition-to-episode weave <dir> --number N
```

The word "composition" in this package's name refers to the legacy **source
format** — the gmtermux `compositions*/` folder with its lazy
`composition.json` manifest — not to the musical-composition studio domain.
The studio domain lives at `@miadi/musical-composition`; the device act of
capturing lives at `@miadi/capture`. This package is neither: it is the
instrument that carries the old world into the new one.

## Transitional, strangler-era

This is migration tooling. It exists because years of gmtermux compositions
predate the chronicle and must cross over without being rewritten. It is the
instrument that will execute the 74-row migration map ruled in the episode 318
vessel:

```
/srv/miadi/episodes/miadi-chronicle/2026-08-09-episode-318-a-folder-is-a-composition-the-capture-service-the-code-cannot-yet-hold/MIGRATION-MAP-compositions-to-chronicle-260809.md
```

When the corpus has crossed and the capture family owns new takes end-to-end,
this package's work is done. It accretes no studio features and no capture
features — a strangler-fig instrument, not a domain home.

## The three roles, separated

Three roles were once entangled in `@miadi/composition`. They are now fully
separate — otherwise, in the human's ruling, they "will always be confused":

| Role | Package |
| --- | --- |
| Studio artifact domain (key, capo, tempo, sections, chords) | `@miadi/musical-composition` |
| Migration weaver (this package — transitional) | `@miadi/composition-to-episode` |
| The device act of capturing | `@miadi/capture`, `@miadi/capture-client` |

## The ownership split

| Concern | Owner |
| --- | --- |
| Creating and narrating episodes | `passages` |
| Relating and syncing artefacts to episodes | `@miadi/inquiry-weave` |
| Reading legacy compositions, authoring their provenance | `@miadi/composition-to-episode` |
| Observing heterogeneous sources without judging them | `@miadi/episodic-memory-schema` |

The dependency runs one way. This package imports inquiry-weave and the schema;
neither may ever import it. There is exactly one episode scaffold algorithm in
this repository and it lives in inquiry-weave — every filesystem primitive on
the episode side is delegated there.

## What it will not do

- **Rewrite a composition.** Reading is the only operation performed on a
  composition folder. No repair, no normalization, no schema-version stamping.
- **Invent an episode number.** A slug reading `ep250-` is evidence about a
  recording, not authorization to claim episode 250. The number is offered as a
  candidate; a caller must confirm it.
- **Bump the weave version.** `weave: 1` is what every existing reader parses.
  Composition provenance travels in `episode.yaml`, never by versioning up.
- **Claim to be canonical.** Everything projected is marked `canonical: false`.
  A machine-derived projection is a proposal to the chronicle, not a ruling.
- **Project to authored `EpisodicMemory`.** That schema requires a session id,
  an opened-at, a charter purpose, and consent decisions. A composition supplies
  none of them, and inventing them would be authoring disguised as reading.

## Classification, not validation

The composition corpus is deliberately heterogeneous — hand-authored folders sit
beside editor-written ones and both are legitimate. A boolean valid/invalid
would declare half the corpus broken, so compositions are classified:

| Classification | Meaning |
| --- | --- |
| `current-ui-ready` | Carries every collection the current editor writes |
| `compatible-legacy` | Readable and whole, predating some of those collections |
| `repairable` | Readable, with defects a human could resolve |
| `unsafe-or-ambiguous` | Cannot be read, or its identity cannot be trusted |

A folder with no `composition.json` is `compatible-legacy`, not an error — the
directory is the identity and the manifest materializes on the first edit.

## Usage

```bash
composition-to-episode observe  <dir>              # read a composition, print its observation
composition-to-episode classify <dir>              # classify it without touching it
composition-to-episode project  <dir>              # print the episode.yaml overlay it would write
composition-to-episode weave    <dir> --number 250 # create the vessel and relate both sides
composition-to-episode weave    <dir> --episode 250 --dry-run
```

The bin is named `composition-to-episode`, whole. The bare word `composition`
belongs to the studio domain's future and is over-broad by ruling
(`rispecs/capture-vocabulary.spec.md` §3) — this CLI never claims it.

```ts
import { readComposition, classifyComposition, weaveComposition } from "@miadi/composition-to-episode"

const source = await readComposition("/path/to/compositions-nyro/ep250-routing")
const assessment = classifyComposition(source)

const result = await weaveComposition({
  compositionDir: source.dir,
  number: 250,
  issue: "miadisabelle/gmtermux#31",
})
```

### Environment

Inherited from `@miadi/inquiry-weave`, unchanged:

| Variable | Meaning |
| --- | --- |
| `MIADI_CHRONICLE_ROOT` | Episode vessel root |
| `MIADI_INQUIRY_ROOT` | Where artefact folders are resolved from |
| `MIADI_INQUIRY_REPO` | Fallback repo for issue references |

A composition folder anywhere on disk registers as an artefact by absolute path;
it never has to be moved under the inquiry root.

## What gets written

Weaving writes three files, none of them inside the composition's manifest:

```
<composition>/.weave.yaml                     durable relation (weave: 1)
<composition>/AGENTS.md                       back-link appended
<episode>/inquiry/weave.yaml                  sync state (weave: 1)
<episode>/episode.yaml                        source_composition, projection, lineage
```

In `episode.yaml`, only `source_composition`, `projection`, and
`composition_musical` are ever replaced. `lineage` is written only when absent —
a hand-authored lineage always wins. Every other key is left exactly as found.

## Requires

`@miadi/episodic-memory-schema@^0.3.0` — 0.2.0 swept the songwriting layer into
`unmappedFields` and labelled `.mid` and `.mp4` clips as audio.

## Provenance

This code was born as `@miadi/composition`, briefly carried the name
`@miadi/musical-composition` (2026-08-09, same day), and settled here when the
human ruled the three roles fully separate. The confession that named the
entanglement — the founding wound — lives verbatim in the PROVENANCE section of
`packages/musical-composition/README.md`, the studio domain home, where it was
written.
