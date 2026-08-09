# @miadi/musical-composition

The studio artifact domain — a musical composition as a musician's artifact:
a folder holding voice clips, Whisper transcripts, images, MIDI takes, and
the songwriting layer of a piece — key, capo, tempo, sections, chords.

The boundary this name draws: **musical-composition is not capture.** A
simple voice memo, a video take, a MIDI capture — those belong to the capture
domain (`@miadi/capture`, `@miadi/capture-client`). This package owns what a
studio makes *of* captures: the composed, songwriting-layered artifact. It
will consume `@miadi/capture-client` for its capture needs — that wiring is
future work; today this package depends on neither `@miadi/capture` nor
`@miadi/capture-client`, and this README says so honestly.

## The weaver — the migration instrument

This package reads a gmtermux composition folder and weaves its provenance
into a miadi-chronicle episode:

```bash
composition weave <dir> --number N
```

The weaver is how existing gmtermux compositions migrate into the episodic
world without being rewritten: it reads the folder, authors provenance into
the chronicle, never invents an episode number, and marks every projection
`canonical: false`. A film or musical production and an episode ledger can
hold the same work without either one rewriting the other.

## The ownership split

| Concern | Owner |
| --- | --- |
| Creating and narrating episodes | `passages` |
| Relating and syncing artefacts to episodes | `@miadi/inquiry-weave` |
| Reading compositions, authoring their provenance | `@miadi/musical-composition` |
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
composition observe  <dir>              # read a composition, print its observation
composition classify <dir>              # classify it without touching it
composition project  <dir>              # print the episode.yaml overlay it would write
composition weave    <dir> --number 250 # create the vessel and relate both sides
composition weave    <dir> --episode 250 --dry-run
```

```ts
import { readComposition, classifyComposition, weaveComposition } from "@miadi/musical-composition"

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

## PROVENANCE — the confession that named this package

The paragraph below was the top of this README when the package was still
`@miadi/composition` (committed at 29673b6c). It is kept verbatim: it is the
human's own record of why the musical domain and the capture domain had to be
separated, and it is the reason this package is now `@miadi/musical-composition`.

> STATUS: some of the definitions bellow comes from spagetti-code that agents could not understood the difference between a musical-composition versus a simple need to shoot a voice memo.  I think the term 'composition' alone is not vocabulary enough to describe the musical artifacts versus some recording that are not of that domain alone.... Something that was not there when I started using gmtermux was a way to work within that episodic environment and its app and started using the 'composition.json' not for its original intended purpose and this here feels like a splash of the spagetti that is not yet resolved.  For sure, the recent `@miadi/recording` and `@miadi/recording-client` are meant to offer a more clear separation of the musical-composition domain versus the simple recording domain for which we shall be capable to work within what we call 'episodes' / miadi-chronicle in my case (I have no idea how other  member of the community will actually use such tools but surely, the need for something that is not a direct product created such as a musical peace, a film animation or other thing needs a numbered ways to organized ourselves which is what I created in `@miadi/episodic-memory-schema` that obviously, I'll want musical-composition to be capable to be part of it but not with the how the original created REAME by agent had actually understood it.  Maybe the `@miadi/episodic-memory-schema` will need adjustments simply because this spagetti might have been introduced long time ago when clearly, I started in such path `/workspace/repos/miadisabelle/gmtermux/compositions-nyro/ep122-chronicle-runtime-and-forgewright-interface` and others recording and classifying what is meant to be into `/srv/miadi/episodes/miadi-chronicle/2026-07-10-episode-122-chronicle-runtime-and-forgewright-interface` if there's one refactoring and adjustments of all that, it is that this folder `/workspace/repos/miadisabelle/gmtermux/compositions-nyro` that the Pixel Recorder was running on the same port as the 'Composition' 8768 is meant to run into another port using `@miadi/recording` and the gmtermux-composition and our own `@miadi/composition` is meant to be used for musical-composition and not for simple recording therefore, it will consume the `@miadi/recording-client` that will consume a simple recording services that you'll be capable to also trigger from the whole 'miadi-chronicle' various interface running on the 8031 (miadisabelle/forgewright which shows our chronicle, diagrams and this would be where you would actually do recordings (within the chronicle tab to actually add to an episode which supports what you'd create with your agent in their respective studio for which one of them is musical-composition.
