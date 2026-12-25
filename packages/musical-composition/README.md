# @miadi/musical-composition

The studio's musical composition domain: its name and vocabulary.

In the Miadi stack, this package belongs to the studio. A **musical composition** is a musician's artifact: the songwriting layer of a
piece — key, capo, tempo, sections, chords — together with the MIDI takes and
other captures a studio gathers around it. This package is where that domain
lives in the Miadi workspace: its name, its vocabulary, and eventually its
studio code.

## The three roles, fully separated

Three roles were once entangled in one package. They are now separate so they are not
confused:

| Role | Package |
| --- | --- |
| **Studio artifact domain** (this package) | `@miadi/musical-composition` |
| Migration weaver — legacy composition folders → chronicle episodes (transitional) | `@miadi/musical-composition-to-episode` |
| The device act of capturing | `@miadi/capture`, `@miadi/capture-client` |

**musical-composition is not capture.** A simple voice memo, a video take, a
MIDI capture — those are takes in the capture domain. This domain owns what a
studio makes *of* captures: the composed, songwriting-layered artifact. It will
consume `@miadi/capture-client` for its capture needs — that wiring is future
work; today this package depends on neither `@miadi/capture` nor
`@miadi/capture-client`, and this README says so honestly.

**musical-composition is not the migration weaver.** The code that reads a
legacy composition folder and weaves its provenance into a chronicle episode lives at
`@miadi/musical-composition-to-episode`, transitional tooling whose "composition" refers to
the legacy source format, not to this domain.

## Songbird belongs here

**Songbird — sing a phrase, see its notes, get a MIDI — belongs to this domain.** It helps
create musical elements for film. Do not confuse it with the capture domain's `midi` kind:
`@miadi/capture` ingests a MIDI take that already exists on a device (origin `captured`);
Songbird *authors* MIDI from a sung phrase (origin `authored`/`derived`), which is a studio
act. Its take chain is `@miadi/songbird` and its take card `@miadi/songbird-ui`; what they
attach is stored here (`attachMidiTake` with `meta.songbird`).

## What exists today

The vocabulary, and the law of a composition folder:

```ts
import { CompositionStore, MUSICAL_COMPOSITION_DOMAIN, SONGWRITING_LAYER } from "@miadi/musical-composition"

const store = new CompositionStore({ root: "/home/me/compositions", recordingsDir: "/home/me/recordings" })
await store.list()                                   // newest change first
await store.create("Chanson d'été")                  // folder chanson-d-ete, composition.json inside
await store.update("chanson-d-ete", { key: "E minor", bpm: 92 })
await store.addClip("chanson-d-ete", "261010140000.m4a", "verse take")
await store.attachMidiTake("chanson-d-ete", "261010140100.mid", { sectionIndex: 0, meta: { key: "E minor" } })
```

- **A folder is a composition.** One made by hand from a shell is listed at once. Its
  manifest stays virtual, computed from the folder, until the first change writes it.
  Fields this package does not know are kept as they are.
- **Every write of `composition.json` is atomic:** a temp file, then a rename. Changes
  to one composition go one at a time within a process, so share one store per root.
- **Names are checked before a path is built.** A slug is one folder name. Every file
  is a plain name inside its composition.
- **Clips** are copied from the recordings folder once an audio take has finished
  being written (`waitForAudio`), and the copy is checked (`probeAudio`). Pass
  ffprobe-based checks where ffprobe exists. `ensureClipCurrent` repairs a stale copy.
- **Texts:** `attachTranscription` writes a recording's words under fixed names
  (`transcription_<recording>_<LANG>.txt`), so a retry replaces them.
- **MIDI takes** are read through `@miadi/orpheus-measure` into notes in seconds. A take
  goes into a section (seeding its chords only when it has none) or the list. The
  reading differs from gmtermux's in four cases, and is the correct reading in all four:
  - a note that never closes is kept;
  - two overlapping notes of one pitch are two notes;
  - the same pitch on two channels is two notes;
  - a first tempo set after tick 0 applies from where it is set.

  A file is copied in only once it reads.
- **Reading a take gives one shape.** `get()` reads every MIDI take, in `midi[]` and in a
  section, through `readMidiTake`: `notes` is always an array of notes. A sentence an
  entry keeps where its notes go (an ABC render's description) comes back as `comment`, a
  `noteCount` that was never counted is `null`, and `songbird: false` is absent. Reading
  changes no file, and a write keeps each entry as it was stored. `readManifestTakes`
  does the same for a manifest a host read itself.
  `relinkSongbirdTake` and `removeSongbirdTake` follow a Songbird take that was renamed
  or discarded. A discard removes only a take the composition holds (a `midi[]` or
  section take naming both the `.mid` and the voice), since the recordings folder is
  shared, and the voice may be the `.webm` a browser records without mp4
  (`VOICE_EXTENSIONS`).
- **Removing** a `.mid` clip also drops its `midi[]` entry. `removeText(slug, index,
  expectedFilename)` removes nothing when the text at that index is no longer that file.
- **What a file is:** `mediaKindOf(name)` answers `audio`, `video`, `midi`, `image` or
  `null` from the extension tables. `.mp3` is audio since 0.1.4.
- **Movement takes** get one tlid (`movementTlid`) whichever surface attaches them.
- **Paired captures** (voice, Songbird MIDI, movement) are kept as one bundle. A bundle
  said complete is held to its four files.

Each change answers `{ success: true, composition }` or `{ success: false, error }`.
