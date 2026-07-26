# @miadi/ava8-core

The headless music layer of Ava8 — ABC notation text model, notes↔MIDI, an
instrument registry, tempo naming, a **swappable glyph cosmology**, and symphony
composition.

No `window`, no `document`, no React, no abcjs. One runtime dependency:
`midi-writer-js`. It imports cleanly in bare node, in a bundler, and in a
browser.

Rendering and playback live one layer up in `@miadi/ava8-abcjs`; components live
in `@miadi/ava8-react`. This package is the part that has no opinion about where
it runs.

## Install

```bash
pnpm add @miadi/ava8-core
```

## The swappable cosmology

The prototype's music knowledge was fused to four glyphs named spiral, puzzle,
feather and crystal. Here that data is *the default*, not *the design*:

```js
import { loadMusicData, resetMusicData, glyphIds, instruments } from '@miadi/ava8-core'

loadMusicData({
  glyphs: {
    ebb:   { name: 'Ebb',   emoji: '🌊', color: '#0ea5e9', description: 'Water withdrawing',
             notes: ['D4', 'A3', 'F3'], abcNotation: 'X:1\nT:Ebb\nM:3/4\nL:1/8\nK:Dm\nD2A,2F,2|' },
    flood: { name: 'Flood', emoji: '🌕', color: '#f97316', description: 'Water returning',
             notes: ['F3', 'A3', 'D4'], abcNotation: 'X:1\nT:Flood\nM:3/4\nL:1/8\nK:Dm\nF,2A,2D2|' },
  },
  instruments: { reed: { id: 'reed', name: 'Reed', icon: '🎋', description: 'A single reed',
                         oscillatorType: 'sawtooth',
                         envelope: { attack: 0.1, decay: 0.2, sustain: 0.8, release: 0.4 } } },
  glyphInstrumentSettings: { ebb: { oscillatorType: 'triangle' } },
})

glyphIds()                     // ['ebb', 'flood']
instruments.map((i) => i.id)   // ['reed']

resetMusicData()
glyphIds()                     // ['spiral', 'puzzle', 'feather', 'crystal']
```

`loadMusicData` copies what you give it, so mutating your object afterwards
changes nothing here. A load that cannot be used throws `InvalidMusicDataError`
and leaves the previous cosmology in force.

### How `instruments` stays reactive — an ESM live binding

Everything derived from the cosmology is read at call time, never frozen at
module load:

| Export | Mechanism |
| --- | --- |
| `glyphs()`, `getGlyph()`, `glyphIds()`, `nextGlyph()`, `glyphInstrumentSettings()` | accessor functions — they read the store on every call |
| `instruments` | an **ESM live binding** (`export let`, reassigned when the cosmology changes) |

`import { instruments }` binds the export cell rather than copying the array, so
after `loadMusicData()` the same imported identifier already points at the new
registry — no re-import, no getter call. Namespace access
(`const api = await import('@miadi/ava8-core'); api.instruments`) is live for the
same reason: ESM namespace properties are getters. Because imported bindings are
read-only, consumers cannot assign to it.

## ABC text model — `src/abc.ts`

```js
import { parseAbcHeaders, setAbcHeader, validateAbc, splitAbcTunes, joinAbcTunes } from '@miadi/ava8-core'

const tune = 'X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|'

parseAbcHeaders(tune)
// { index: '1', title: 'The Spiral Awakens', meter: '4/4', unitNoteLength: '1/8', key: 'Cmin' }

setAbcHeader(tune, 'Q', '84')
// 'X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nQ:84\nK:Cmin\nC2E2G2c2|G2E2C4|'
//  — inserted at its canonical rank, always before K:

validateAbc('X:1\nT:Keyless\nM:4/4')
// { valid: false, errors: ['Missing K: key header', ...], warnings: [] }

joinAbcTunes(splitAbcTunes(multiTuneFile))   // round-trips, X: renumbered 1..n
```

`validateAbc` is **structural only** — no abcjs, no music parsing. Blocking
errors: no `X:`, no `K:`, tune body before `K:`, empty body. Non-blocking
warnings: unknown header letters, missing `T:`, missing `M:`.

`Q:` is read best-effort from all three notations — `Q:120`, `Q:1/4=96`,
`Q:"Allegro" 1/4=168`.

## Notes and MIDI — `src/notes.ts`, `src/midi.ts`

```js
import { noteToMidiNumber, midiNumberToNote, transposeNote, noteToFrequency,
         notesToMidiBytes, InvalidNoteError } from '@miadi/ava8-core'

noteToMidiNumber('C4')    // 60
noteToMidiNumber('C#4')   // 61
noteToMidiNumber('Bb3')   // 58   — flats, ♭/♯, double sharps, negative octaves
midiNumberToNote(58)      // 'A#3' — sharps spelling
transposeNote('Bb3', 2)   // 'C4'
noteToFrequency('A4')     // 440

noteToMidiNumber('H9')    // throws InvalidNoteError { value: 'H9' }

const bytes = notesToMidiBytes(['C4', 'E4', 'G4', 'C5'], { tempo: 84, program: 10 })
bytes instanceof Uint8Array           // true — never a Blob
[...bytes.slice(0, 4)]                // [0x4d, 0x54, 0x68, 0x64] — 'MThd'
```

Writing the file is the caller's business: `fs.writeFile(path, bytes)` in node,
`new Blob([bytes], { type: 'audio/midi' })` in a browser. Core does not touch
`document` or `URL.createObjectURL`.

## Instruments and tempo — `src/instruments.ts`, `src/tempo.ts`

```js
import { getInstrumentById, instrumentMidiProgram, tempoName, clampTempo } from '@miadi/ava8-core'

getInstrumentById('triangle').name   // 'Wooden Flute'
getInstrumentById('nonsense').id     // 'sine' — falls back to the first instrument
instrumentMidiProgram('triangle')    // 73 (GM Flute)

tempoName(59)    // 'Largo'
tempoName(60)    // 'Adagio'
clampTempo(9999) // 240
```

## Glyphs and symphony — `src/glyphs.ts`, `src/symphony.ts`

```js
import { getGlyph, nextGlyph, buildSymphony, symphonyToAbc, symphonyDurationBeats } from '@miadi/ava8-core'

getGlyph('spiral').notes            // ['C4','E4','G4','C5','G4','E4','C4']
nextGlyph('crystal', 'left')        // 'spiral' — wraps in both directions

const symphony = buildSymphony({ title: 'Ava8', tempo: 108 })
symphonyToAbc(symphony)             // multi-tune ABC, X: renumbered 1, 2, 3, 4
symphonyDurationBeats(symphony)     // 29
```

`'left'` (a right-to-left swipe) advances, `'right'` goes back — the prototype's
gesture semantics, preserved. `getGlyph` on an unknown id throws
`UnknownGlyphError` carrying the ids that *are* available.

## Errors

`Ava8Error` is the base class. `InvalidNoteError` (unparseable or out-of-range
pitch), `UnknownGlyphError` (id absent from the loaded cosmology) and
`InvalidMusicDataError` (unusable `loadMusicData` argument) extend it.

## Absorbed from

Source prototype: **`jgwill/Ava8@3cf080a`** (branch `main`). The prototype is read
only — nothing in this package writes back to it.

| Module here | Absorbed from | Change on the way in |
| --- | --- | --- |
| `src/data/music-data.json` | `lib/music-data.json` | copied **verbatim** — 4 glyphs, 5 instruments, 4 `glyphInstrumentSettings` |
| `src/config.ts` `ava8Config` | `lib/config.json` | values unchanged; typed as `Ava8Config` instead of a raw JSON import |
| `src/config.ts` `loadMusicData` / `resetMusicData` | *(new)* | the programmatic form of the CLI's `MUSIC_DATA_PATH`; the prototype had no way to swap the cosmology |
| `src/notes.ts` | `lib/midi-export.ts` `noteToMidiNumber` | accepts flats/♭/♯/double sharps/negative octaves; **throws `InvalidNoteError` where the prototype returned `NaN`** |
| `src/midi.ts` `notesToMidiBytes` | `lib/midi-export.ts` `createMidiFile` | returns `Uint8Array`, not a `Blob`; optional GM program change; tempo clamped |
| — | `lib/midi-export.ts` `downloadMidi` / `exportGlyphAsMidi` | **not absorbed** — DOM helpers, they belong in `ava8-abcjs`/`ava8-react` |
| `src/instruments.ts` registry | `lib/instruments.ts` | `OscillatorType`/`BiquadFilterType` DOM lib globals replaced with `Ava8OscillatorType`/`string`; the array became a live binding instead of a module-load snapshot |
| `src/instruments.ts` `instrumentMidiProgram` | `components/echo-composer.tsx:251-266` `getInstrumentMidiProgram` | lifted verbatim out of a React component — it is data, not UI |
| `src/tempo.ts` `tempoName` | `components/echo-composer.tsx:176-185` `formatTempo` | same lift; **boundary fixed** (see below) |
| `src/glyphs.ts` `nextGlyph` | `lib/music-data.ts` `getNextGlyph` | swipe semantics preserved; reads the loaded cosmology instead of the JSON import |
| `src/glyphs.ts` accessors | `lib/music-data.ts` `abcNotations`/`glyphNotes`/`glyphDescriptions`/`glyphColors`/`glyphEmojis`/`glyphNames` | six parallel maps hard-coded to four glyph ids became `glyphs()` / `getGlyph()` over any cosmology |
| `src/glyphs.ts` `glyphInstrumentSettings` | `lib/instruments.ts` `getGlyphInstrumentSettings` | fallback to `{ oscillatorType: 'sine' }` preserved |
| `src/abc.ts`, `src/symphony.ts` | *(new)* | the prototype passed ABC strings around raw and played one glyph at a time |

### The tempo boundary, deliberately changed

`formatTempo` compared with strict `<` against each range's `max`, so 59 bpm read
as "Adagio" even though the config the prototype itself shipped declares
`largo: { min: 40, max: 59 }`. Every boundary value landed one range too high.
Here each range owns its own `max`: `tempoName(59) === 'Largo'`,
`tempoName(60) === 'Adagio'`.

### Local typings for `midi-writer-js`

`midi-writer-js@3.2.1` ships `.d.ts` files but its `exports` map declares no
`types` condition, so `moduleResolution: NodeNext` cannot reach them. Its
`main.d.ts` also declares an ESM `export default` while the runtime module ends
in `module.exports = main`. `src/midi-writer-js.d.ts` models the runtime shape
(`export =`) for exactly the surface `src/midi.ts` uses. Nothing from it leaks
into this package's public `.d.ts` — `notesToMidiBytes` returns a plain
`Uint8Array`.

## Build and test

```bash
npm run build   # ../../node_modules/.bin/tsc -p tsconfig.build.json, strict
npm test        # build, then node --test test/*.test.mjs
```

The suite asserts bytes, strings, numbers and thrown errors — MIDI header bytes
and tempo meta-events, every MIDI number round-tripped through
`midiNumberToNote`, header parsing against all four real glyph tunes, every
`tempoName` boundary, `nextGlyph` wraparound both ways, a full cosmology swap and
restore, and `X:` renumbering. One test walks the built output and fails if any
DOM global or unexpected import appears in it.
