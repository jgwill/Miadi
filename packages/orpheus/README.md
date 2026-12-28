# @miadi/orpheus

> This package was `@miadi/ava8` until 0.5.0. It is the same code under a new name: change the name in your
> imports. The command `ava8` is `orpheus`. Exported names that start with `Ava8`, the class `ava8-cursor` and the
> `data-ava8-*` attributes are unchanged.

Miadi's music packages: four drawn from the Ava8 prototype that can be taken separately,
plus two later siblings that read back what the four write, in one install with a CLI and a
server.

In the Miadi stack, the orpheus packages are the music layer of the studio: they write ABC
notation, render and play scores, and check a rendered piece against what it claimed. They are
groundwork for the musical composition side of Miadi's relational productions (film and
performance), which is not built yet.

**ESM only.** Every one of them is `"type": "module"` with a single `import`
condition and no CommonJS build. `require('@miadi/orpheus')` fails with
`ERR_PACKAGE_PATH_NOT_EXPORTED`; from a CommonJS file, reach it with
`await import('@miadi/orpheus')`. Node 20.19 or newer in the 20 line, 22.13 or newer in
the 22 line, or 24 and later: `render`, `tunebook` and `frames` run in jsdom, which works on these.

## Prototype status

**This is a tested prototype surface, not a completed instrument or product.** The packages make a set of experimental contracts concrete enough to
measure, review, and change; their test coverage proves those contracts as they
exist now, not the larger creative system they are meant to become.

The current line does not settle the participatory studio surface, generative
composition practice, end-to-end film and performance orchestration, consent
governance, or field validation with performers and audiences. Those relations
remain design work, and the APIs may change while the family remains in 0.x.

## 0.6.3

In 6/8 and its like, a score with no `Q:` was played in a browser one and a half times faster than its cursor ran:
the sound at 180, the cursor at 120. Both are at 120 now. `frames` says that `--tempo` moves the changes of tempo
inside a tune too, which the MIDI of the same score does not do.

## 0.6.2

What was chosen for you is said, and a cut recording is named.

- **Which tune.** `frames` says which tune of a file it draws, and takes `--tune-index`, as `render` does.
- **Which tempo.** `frames` and `midi` say the tempo they use when the score gives none. `midi` says when the
  tempo changes inside the tune. In 6/8 and its like, a score with no `Q:` first and a change of tempo inside
  made a MIDI file that lasted too long, and it lasts what its cursor does now.
- **A WAV that was cut** is measured on what is there, and `measure` says how long it was meant to be.
- **An accent stays in its word** in the name of a stored melody. One kept under its former name is still found.
- **A port that is taken** is named by `serve`, with what to do.

## 0.6.1

The web page that ships in `example/vanilla` plays again. Since 0.4.0 the package loads `@miadi/orpheus-atelier`
and `@miadi/orpheus-measure` too, and neither the page nor the import map of this README named them. A page of
yours with an import map needs the two lines that [the map below](#browser-without-a-bundler--what-the-import-map-needs) has now.

## 0.6.0

A score plays at the speed it was written, and what goes wrong is said.

- **The tempo.** `Q:1/2=60` in 4/4 played twice too slowly, and `Q:1/8=240` in 7/8 twice too fast: only the
  number was used, and not the note it counts. In 6/8, `orpheus midi --tempo` was not obeyed. A MIDI file made
  from such a score has another tempo now. Every other file is the same to the byte.
- **What could not be read** in a score is said on stderr, with its line, by `render`, `tunebook`, `frames`
  and `midi`. A typo used to leave notes out in silence.
- **A score saved by Notepad**, in UTF-16 or in Windows-1252 is read, with its accents.
- **`--tempo` outside 40 to 240 and an instrument that does not exist are refused.** They were changed to
  another value, and nothing was said.
- **Half a MIDI file is refused** by `measure` and `verify`. `--keeps` used to answer that every note of a cut
  file was still there.
- **A wrong command line exits 2.** An option with no value and an unknown command exited 1, which means that a
  claim failed.

## 0.5.2

What `orpheus midi` writes, what it says about it, and a check for a continued piece.

- **`%%MIDI gchordoff` is obeyed wherever it stands.** Before `K:`, or after it with no part, it was
  ignored, and the names of the chords were played: 24 notes where a score wrote 8. A score that says
  it there now has fewer notes. `I:MIDI …` is read as `%%MIDI …`.
- **`orpheus midi score.abc > score.mid` is a MIDI file and nothing else.** A remark of abcjs could come
  before the first byte. The same is true of `orpheus render`.
- **`orpheus midi` says on stderr what is not as written**: how many notes it added for the names of
  the chords, which `%%MIDI` instructions it did not handle (`control 7`, the volume of a part, is one),
  and that only the first tune of a file was made.
- **`orpheus verify new.mid --keeps old.mid`** says whether every note of `old.mid` is still there, how
  many are new, and where a missing one was.
- **The drawing.** Part names have their own room, and the note of the tempo and the 8 of a clef are in
  place in Inkscape and rsvg.
- **Node.** The range is the one jsdom 29 works on: `^20.19.0 || ^22.13.0 || >=24.0.0`. On an older one,
  `render` now says so instead of asking for jsdom.

## 0.4.0

Two packages joined the family and the CLI grew the two verbs that read them.
Additive: nothing from 0.3.x changed shape.

| Package | Holds |
| --- | --- |
| [`@miadi/orpheus-atelier`](https://www.npmjs.com/package/@miadi/orpheus-atelier) | the atelier's law as data — `RegisterPlan`, `parseMode`, the `STRIDENCE` thresholds and the verdicts they produce, the provenance block, the append-only consent ledger |
| [`@miadi/orpheus-measure`](https://www.npmjs.com/package/@miadi/orpheus-measure) | reading back — Standard MIDI decoding with register, mode, drum-position and note-for-note measures; spectral share and f0 over PCM; OSC movement analysis |

Both reach the root export as **namespaces**, `atelier` and `measure`:

```js
import { atelier, measure, notesToMidiBytes } from '@miadi/orpheus'

const bytes = await notesToMidiBytes(['C5', 'D5', 'E5', 'F5'], { tempo: 96 })
const verdict = measure.verify(bytes, { mode: 'cmajor', noteCount: 4 }, atelier.parseMode)

verdict.ok        // true
verdict.checked   // ['mode', 'noteCount'] — an empty list is NOT a pass
console.log(measure.formatVerdict(verdict))
```

That is not a second convention, it is a collision. `@miadi/orpheus-core` and
`@miadi/orpheus-atelier` both export `GM_DRUMS`, `DRUM_CHANNEL`, `BandsOverlap` and
`WindowTooNarrow`, and they disagree about the drum channel deliberately: core's
is `10`, the number a musician writes as `%%MIDI channel 10`, and the atelier's
is `9`, the nibble a parser reads off the wire. A name carried by two `export *`
clauses is ambiguous, and an ambiguous star export is *silently* unreachable —
so flattening these two in would have made "which channel are the drums on" a
coin toss with no error message. Both packages are zero-dependency and DOM-free,
so admitting them costs the root export nothing it was protecting: no `node:*`,
no React, no jsdom joins the graph.

New verbs, documented under **Reading back** below:

```bash
orpheus measure render.mid                                  # what is actually in it
orpheus verify  render.mid --mode ddorian --kick 0,2,4,6    # exits non-zero when a claim fails
```

## 0.5.0

One new verb, `orpheus acted`, over `@miadi/orpheus-atelier` 0.2.0 and `@miadi/orpheus-measure` 0.2.0.
It holds an acted voice clip to the record its engine wrote beside it
([`assembly-emotion-render`](https://github.com/Gerico1007/assembly-emotion-render) writes
`clip.wav` and `clip.json`).

```bash
orpheus acted clip.wav                                        # the four claims the record makes
orpheus acted clip.wav --tags laugh,chuckle,sigh --min-rms-db -50
orpheus acted clip.wav --json                                 # one JSON document on stdout
```

Exit 0 when every claim held, 1 when one failed, 2 when the command line was wrong or the
wav has no record. `--tags` and `--min-rms-db` have no default, and when either is absent
the verb says on stderr that it was not checked. No flag checks whether the engine acted a
tag out or said it aloud. The library calls are `atelier.parseActedScript`,
`atelier.refuseUnactedTags`, `atelier.voiceConsent` and `measure.verifyActed`.

## 0.2.0

Four packages moved together. Two of the changes are breaking.

**Breaking — `notesToMidiBytes` is async.** It returns `Promise<Uint8Array>`.

```diff
-const bytes = notesToMidiBytes(glyph.notes, { tempo: 108 })
+const bytes = await notesToMidiBytes(glyph.notes, { tempo: 108 })
```

`midi-writer-js@3.2.1` is pure CommonJS. Importing it statically put a CommonJS
module in `@miadi/orpheus-core`'s ESM graph, and the failure landed at *module
evaluation* — so it took down every unrelated export of core, and of
`@miadi/orpheus-abcjs` through it, before a line of code ran. A no-bundler browser
page could not import this package at all. The import now lives inside the one
function that needs it, which is what makes that function async. There is no
`notesToMidiBytesSync`.

**Breaking — `UseAbcPlayerResult.duration` is now `durationSeconds`**, named
exactly as `Ava8Player.durationSeconds` one layer down.

Everything else is additive:

| Package | New in 0.2.0 |
| --- | --- |
| `@miadi/orpheus-core` | `abcBodyToNotes` transcribes an ABC tune into note specs, so a melody is written once instead of twice. `notesToMidiBytes` takes chords, rests and per-note durations. `abcKeyAccidentals`, `UnsupportedAbcError`, `NoteSpec`. |
| `@miadi/orpheus-abcjs` | `renderScoreToSvgString` takes `SvgExportOptions` and serialises through `XMLSerializer`, so the markup carries `xmlns` and its own `width`/`height`. `renderTunebook` / `renderTunebookToSvgStrings` paint every tune. `RenderResult` carries `tuneIndex`/`tuneCount`. The player grew `pause`, `resume`, `seek`, `setVolume`, `currentMs` and a playback cursor. |
| `@miadi/orpheus-react` | `pause`/`resume`/`seek`/`setVolume` on the hook, a cursor on by default (`highlightClassName`), `useAbcCursor`, `useAbcExport`, `scoreClassName`/`scoreStyle`, `renderError`. |
| `@miadi/orpheus` (this package) | `orpheus tunebook`, and the engraving flags `--scale`, `--staff-width`, `--responsive`, `--padding`, `--print`, `--no-standalone`, `--tune-index`, `--selection-color` — which parsed and were then **discarded** for the whole of 0.1.0. An unknown flag is now an error. The served player page gained a transport and a cursor. |

Two defects this release closes, both of which produced no error message at all:

- `orpheus render` called the renderer with **zero options**. Every display flag
  parsed and vanished; the output was byte-identical whatever you passed. There
  was no CLI invocation that produced a correctly-sized SVG.
- That output carried no `xmlns` and, in responsive mode, no `width`/`height`.
  Dropped into a host page it collapsed to 4px in the viewport corner, and
  neither a browser nor Inkscape would open the file as SVG.

## Build status on this branch

All six packages are built and green.

| Package | State on this branch |
| --- | --- |
| `@miadi/orpheus-core` | **built** — `node --test`, including a resolver hook that makes `midi-writer-js` unreachable and imports the package anyway |
| `@miadi/orpheus-abcjs` | **built** — `abcjs` pinned exactly `6.6.4` |
| `@miadi/orpheus-react` | **built** — jsdom + `react-dom/client` |
| `@miadi/orpheus-atelier` | **built** — zero dependencies; a test asserts no band is exported as a default |
| `@miadi/orpheus-measure` | **built** — zero dependencies beyond the atelier; a hand-written FFT, so nothing is trusted that cannot be audited in one sitting |
| `@miadi/orpheus` (this package) | **built** — every CLI verb as a spawned process, the server over real HTTP, the storage layer against a real filesystem, `example/node/compose.mjs` as a consumer, the vanilla example resolved against a planted hoisted `node_modules` as well as a nested one, `orpheus frames` read back off disk with the cursor required to cross the staff, and `orpheus verify` asserted to exit non-zero on a false claim **and** on no claim at all |

Three runnable consumers live in `example/` — a node script that composes a
cosmology which is *not* Chaosophia, a framework-free browser page, and a React
component. `example/README.md` has the commands.

## What the Ava8 symphony is

Ava8 (shipping as *ChaoSophia*) is a musical cosmology: a set of **glyphs**, each one
carrying a name, an emoji, a colour, a note sequence and an ABC-notation tune. The
prototype shipped four — spiral, puzzle, feather, crystal — with five instruments and
per-glyph timbre overrides. A glyph can be rendered as a score, played through a
soundfont, exported as MIDI, or sequenced with its siblings into a multi-movement
**symphony**.

In the prototype that knowledge was fused to three things it does not need: Next.js
(`next/script`), the shadcn/radix UI kit, and the four Ava8 glyphs themselves. The
absorption follows that seam. The cosmology is now *the default*, not *the design* —
`loadMusicData()` replaces it with any other set of glyphs, so a consumer writing an
unrelated composition can take the ABC rendering without inheriting a Next.js app or
the Chaosophia glyphs.

## The package map

The first four are the absorption. The last two arrived in 0.4.0 and go the
other way: everything above them writes a file, and they read one back.

| Package | Runs where | Depends on | Take it when you want |
| --- | --- | --- | --- |
| [`@miadi/orpheus-core`](https://www.npmjs.com/package/@miadi/orpheus-core) | node + browser, no DOM, no React | `midi-writer-js` | ABC text model, ABC→notes transcription, notes↔MIDI, instruments, tempo, glyph cosmology, symphony composition — with no rendering and no audio |
| [`@miadi/orpheus-abcjs`](https://www.npmjs.com/package/@miadi/orpheus-abcjs) | browser + node (jsdom) | `orpheus-core`, `abcjs` | score rendering, standalone SVG export and soundfont playback, driven from your own UI or from none |
| [`@miadi/orpheus-react`](https://www.npmjs.com/package/@miadi/orpheus-react) | React 18/19 | `orpheus-core`, `orpheus-abcjs`, `react` (peer) | components and hooks that already own the render/play lifecycle — no radix, no tailwind |
| [`@miadi/orpheus-atelier`](https://www.npmjs.com/package/@miadi/orpheus-atelier) | node + browser, nothing at all | nothing | the law as data: named non-overlapping register bands one of which must stay empty, mode parsing and purity, the spectral thresholds, provenance, a consent ledger |
| [`@miadi/orpheus-measure`](https://www.npmjs.com/package/@miadi/orpheus-measure) | node + browser, bytes in, never a path | `orpheus-atelier` | to read a rendered artefact back — MIDI notes, registers, mode purity, drum positions, spectral share, f0, movement captures — and hold it to a claim |
| [`@miadi/orpheus`](https://www.npmjs.com/package/@miadi/orpheus) | node + browser | all five | one import for everything, plus the `orpheus` CLI and the standalone symphony server |

Rules the split enforces:

- `orpheus-core` touches no `window` and no `document`. A test walks the built output and
  fails if a DOM global appears in it.
- `orpheus-abcjs` returns bytes and DOM nodes; it never returns React.
- `orpheus-react` declares `react`/`react-dom` as **peerDependencies**, so a node-only
  consumer of `@miadi/orpheus` never installs React. React lives behind the `./react`
  subpath export.

## Install

```bash
# everything, including the CLI and the server
npm i @miadi/orpheus
# or: pnpm add @miadi/orpheus   /   yarn add @miadi/orpheus

# or take only the layer you need
npm i @miadi/orpheus-core                  # headless music model
npm i @miadi/orpheus-abcjs                 # + rendering and playback
npm i @miadi/orpheus-react react react-dom # + components and hooks
npm i @miadi/orpheus-atelier               # the law: bands, modes, thresholds, consent
npm i @miadi/orpheus-measure               # reading a rendered artefact back
```

Subpath exports of `@miadi/orpheus`:

```
"."          -> re-export of orpheus-core + orpheus-abcjs
"./react"    -> re-export of orpheus-react   (keeps React out of node consumers)
"./server"   -> createAva8Server
"./package.json"
```

## Start here

### 1. Node script

Composes a symphony from the loaded cosmology and writes ABC and MIDI to disk. Every
symbol here is exported from the built `@miadi/orpheus-core`.

```js
import { writeFile } from 'node:fs/promises'
import {
  buildSymphony, symphonyToAbc, symphonyDurationBeats,
  getGlyph, abcBodyToNotes, notesToMidiBytes, instrumentMidiProgram,
  parseAbcHeaders, validateAbc, tempoName,
} from '@miadi/orpheus-core'

const symphony = buildSymphony({ title: 'Ava8', tempo: 108 })
const abc = symphonyToAbc(symphony)          // multi-tune ABC, X: renumbered 1..n

symphonyDurationBeats(symphony)              // 29
tempoName(108)                               // 'Moderato'
parseAbcHeaders(abc).title                   // 'Ava8 — The Spiral Awakens'
validateAbc(abc).valid                       // true

const spiral = getGlyph('spiral')
const bytes = await notesToMidiBytes(spiral.notes, {   // async since 0.2.0
  tempo: 108,
  program: instrumentMidiProgram('triangle'),  // 73, GM Flute
})

await writeFile('orpheus.abc', abc)
await writeFile('spiral.mid', bytes)          // Uint8Array, never a Blob
```

A glyph carries its melody twice — as ABC text and as a `notes` array — and until
0.2.0 nothing checked the two agreed. `abcBodyToNotes` derives the second from the
first, with the tune's real rhythm rather than one flat note length:

```js
abcBodyToNotes(spiral.abcNotation)
// [ { pitch: 'C4', duration: '4' }, { pitch: 'Eb4', duration: '4' }, … ]

await notesToMidiBytes(abcBodyToNotes(spiral.abcNotation), { tempo: 108 })
```

The first thing it found was a disagreement in the shipped cosmology itself.
`spiral` is `K:Cmin` and its `notes` array spells the thirds `E4` — a natural,
under a key signature carrying three flats. Read as notation the tune has an
`Eb4` there, and the two spellings have differed since the prototype.
`applyKeySignature: false` transcribes letter-for-letter and reproduces the array
as shipped; the default reads the notation as written. Neither is guessed at:

```js
abcBodyToNotes(spiral.abcNotation, { applyKeySignature: false }).map((n) => n.pitch)
// ['C4', 'E4', 'G4', 'C5', 'G4', 'E4', 'C4']  — the notes array, exactly
```

Swapping the cosmology is one call — this is what makes the library usable for a
composition that has nothing to do with Chaosophia:

```js
import { loadMusicData, resetMusicData, glyphIds, instruments } from '@miadi/orpheus-core'

loadMusicData({ glyphs: { /* your glyphs */ }, instruments: { /* yours */ }, glyphInstrumentSettings: {} })
glyphIds()        // your ids
instruments       // your registry — an ESM live binding, already updated

resetMusicData()  // back to spiral / puzzle / feather / crystal
```

### 2. Vanilla browser page

Plain ESM, no framework. Renders a score, plays it, follows it with a cursor.

```html
<div id="score"></div>
<button id="play">Play</button>
<style>.ava8-playing, .ava8-playing * { fill: #5b4bdb; stroke: #5b4bdb; }</style>

<script type="module">
  import { getGlyph, renderScore, createPlayer, unlockAudio } from '@miadi/orpheus'

  const abc = getGlyph('spiral').abcNotation
  const { visualObj } = await renderScore(document.getElementById('score'), abc, { responsive: true })

  const player = await createPlayer(abc, {
    instrumentId: 'triangle', tempo: 108,
    visualObj,                       // reuse the engraved tune — see below
    onEvent: (event) => { /* event.elements are the notes sounding right now */ },
  })

  document.getElementById('play').onclick = async () => {
    await unlockAudio()          // iOS needs a gesture before audio starts
    player.isPlaying ? player.stop() : await player.play()
  }
</script>
```

`renderScore` clears the container before drawing. `createPlayer` returns an
`Ava8Player` with `play()`, `stop()`, `pause()`, `resume()`, `seek(position, units)`,
`setVolume(0..1)`, `destroy()`, `setTempo(bpm)`, and the readonly `isPlaying`,
`durationSeconds`, `currentMs` and `volume`. `stopAllAudio()` is the process-wide
teardown.

Handing `visualObj` back is what makes a cursor possible: without it `createPlayer`
parses the ABC a second time into a throwaway target, and every timing event
addresses real nodes that are not on the page — so highlighting them paints nothing.

`loadAbcjs(source)` / `setDefaultAbcjsSource(source)` choose how abcjs arrives —
`{strategy:'module'}` (default), `{strategy:'global'}`, `{strategy:'cdn', url?}`, or
`{strategy:'inject', abcjs}` for tests and SSR. Concurrent `loadAbcjs()` calls share one
in-flight promise.

This page ships as `example/vanilla/index.html` + `example/vanilla/app.js`, with the
cursor, a seek bar, a volume slider and a MIDI download. There is no bundler anywhere:
it reaches the built package through an **import map**, and takes abcjs from the pinned
CDN build.

#### Browser, without a bundler — what the import map needs

A bundler resolves all of this for you. A plain page resolves it itself, and the
entries are not equally urgent:

```html
<script type="importmap">
{
  "imports": {
    "@miadi/orpheus":       "/node_modules/@miadi/orpheus/dist/index.js",
    "@miadi/orpheus-core":  "/node_modules/@miadi/orpheus-core/dist/index.js",
    "@miadi/orpheus-abcjs": "/node_modules/@miadi/orpheus-abcjs/dist/index.js",
    "@miadi/orpheus-atelier": "/node_modules/@miadi/orpheus-atelier/dist/index.js",
    "@miadi/orpheus-measure": "/node_modules/@miadi/orpheus-measure/dist/index.js",
    "midi-writer-js":    "https://cdn.jsdelivr.net/npm/midi-writer-js@3.2.1/+esm"
  }
}
</script>
```

- **The umbrella and its four siblings** are what `@miadi/orpheus` re-exports, so the
  browser resolves all five when the page imports the package by name.
  **Engraving, playback, the cursor, transport and volume all work with exactly
  these five** — abcjs is *not* mapped, because `setDefaultAbcjsSource({strategy:'cdn'})`
  makes the package fetch its own pinned build.
- **`midi-writer-js` is needed by `notesToMidiBytes` and nothing else.** Core reaches
  its CommonJS dependency through a dynamic `import()`, so an absent mapping surfaces
  the first time MIDI bytes are asked for — as `MidiWriterUnavailableError`, which
  names the specifier and quotes the line above. Leave it out and the score still
  engraves and plays; only the export fails. The CDN copy is verified against
  `midi-writer-js@3.2.1`; `/node_modules/midi-writer-js/build/index.browser.js` is the
  offline equivalent.

Where the sibling packages sit under `node_modules` is the installer's decision — npm
and yarn hoist, pnpm nests — and an import map has one target per specifier and no
fallbacks. The shipped example therefore lists its candidate paths, probes them with
`fetch`, and writes the map before loading `app.js`, so the same two files work under
either installer. Serve, over http, the directory that **contains** `node_modules`:

```bash
npx http-server . -p 8081
# http://127.0.0.1:8081/node_modules/@miadi/orpheus/example/vanilla/index.html
```

If a package path cannot be reached the page says which specifier failed and every path
it tried, and labels the CDN-only staff it draws instead as **not** `@miadi/orpheus`.

### 3. React app

```tsx
import { Ava8Provider, AbcPlayer, useAbcPlayer, useGlyphs } from '@miadi/orpheus/react'
import { getGlyph } from '@miadi/orpheus'

export default function App() {
  return (
    <Ava8Provider soundFontUrl="https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/">
      <AbcPlayer abc={getGlyph('spiral').abcNotation} instrumentId="triangle" tempo={108} showScore />
    </Ava8Provider>
  )
}
```

`AbcPlayer` accepts a render-prop child receiving `UseAbcPlayerResult`, so the transport
UI stays yours. Drop to the hooks when you want to draw every control yourself:

```tsx
const {
  play, stop, toggle, pause, resume, seek, setVolume,
  isPlaying, isPaused, durationSeconds, currentMs, volume, error, ready,
} = useAbcPlayer(abc, { tempo: 108 })

const { glyph, glyphId, setGlyph, next, prev, ids } = useGlyphs('spiral')
```

The playback cursor is on by default: the sounding notes carry
`highlightClassName` (default `ava8-cursor`), and since this package ships no CSS,
one rule in your stylesheet is what turns it on. `currentMs` is a ref-backed
getter rather than state — abcjs fires timing on every animation frame, and
publishing that as state would re-render the host subtree sixty times a second.

`AbcScore` renders without playback; `useAbcScore(ref, abc, opts)` does the same against
an element you own; `useAbcExport(result)` turns what is on screen into a standalone SVG
string, a blob, or a print job. Component modules ship `"use client"`, so Next.js App
Router consumers import them unchanged. Every effect tears its player down on unmount
**and** on `abc` change.

This component ships as `example/react/App.tsx`.

## CLI

Bin name `orpheus`, compiled to `dist/bin.js`.

| Verb | Does |
| --- | --- |
| `orpheus glyphs` | list the cosmology |
| `orpheus render <file.abc\|-> [-o out.svg]` | headless standalone SVG via jsdom |
| `orpheus tunebook <file.abc\|-> -o <dir>` | one SVG per tune of a multi-tune file |
| `orpheus frames <file.abc\|-> -o <dir>` | one SVG per frame, cursor on the sounding note |
| `orpheus midi <file.abc\|-> [-o out.mid]` | ABC → MIDI. On stderr: the notes added for the names of the chords, the `%%MIDI` instructions that were not handled, and a change of tempo inside the tune |
| `orpheus export <glyph> [-o out.mid]` | glyph melody → MIDI |
| `orpheus symphony [--glyphs a,b,c] [--tempo N] [--title T] [-o out.abc]` | compose a multi-movement score |
| `orpheus measure <file\|->` | read a rendered artefact — MIDI, WAV or a movement capture — and print what is in it |
| `orpheus verify <file\|-> [claims]` | hold a rendered MIDI to claims, and **exit non-zero when one fails** |
| `orpheus acted <clip.wav> [claims]` | hold an acted voice clip to the record its engine wrote beside it, and exit non-zero when a claim fails |
| `orpheus serve [--port 8480] [--data <dir>]` | standalone symphony server |
| `orpheus init [dir] [--force]` | write `music-data.json` (chaosophia parity) |
| `orpheus info <file.abc\|->` | parsed headers + validation report |
| `--help` / `--version` | |

`render`, `tunebook`, `frames` and `midi` say on stderr each place of a score that could not be
read, with its line in the tune. What is written there, often a note, is missing from what is made.

`frames` and `midi` also say the tempo they use when no `Q:` gives a number: 180 beats a minute, or 120
in 6/8 and its like, where a beat is three eighths. A MIDI file made here has one tempo. When the tempo
changes inside the tune, the notes after the change are written longer or shorter instead. The file
sounds as the score says, a score made from it shows other note values, and `midi` says so.

A score can be saved as UTF-8, with or without a byte-order mark, as UTF-16, or in the older
Windows-1252, which is said on stderr.

A `-` file argument reads stdin; omitting `-o` writes stdout. Validation errors exit
non-zero with the reason on stderr. **An unknown flag is an error** — nothing is
accepted and then discarded.

```bash
orpheus glyphs
orpheus render tune.abc -o tune.svg
orpheus render tune.abc --no-responsive --scale 1.5 --staff-width 900 -o big.svg
orpheus tunebook symphony.abc -o ./score      # tune-1.svg, tune-2.svg, …
orpheus frames tune.abc -o ./frames --fps 30  # frame-001.svg, frame-002.svg, …
cat tune.abc | orpheus midi - > tune.mid
orpheus symphony --glyphs spiral,puzzle --tempo 120 --title Probe -o probe.abc
orpheus serve --port 8480 --data ./melodies
```

### Engraving flags — `render`, `tunebook` and `frames`

| Flag | Does |
| --- | --- |
| `--scale <n>` | engraving scale. **abcjs ignores it while responsive is on**, so pass `--no-responsive` too |
| `--staff-width <n>` | engraved staff width in points, default `740` |
| `--responsive` / `--no-responsive` | size from a container instead of the staff width. Off by default for a file: a string has no container to be responsive to |
| `--padding <n>` | engraving margin on all four sides |
| `--print` | page layout rather than screen layout |
| `--no-standalone` | omit the `width`/`height` a detached `<svg>` needs. Only for markup you are re-parenting into a container you styled yourself |
| `--tune-index <n>` | on `render` and `frames`, which tune of a multi-tune file to engrave, 0-based |
| `--selection-color <css>` | note highlight. abcjs hard-codes `#ff0000` otherwise — the worst possible colour on a dark theme |
| `--all-tunes` | on `render`, behave as `tunebook`. Needs `-o <dir>` |

`orpheus render` and `orpheus frames` on a file holding more than one tune engrave one and
**say which on stderr**. `orpheus midi` makes the first, and says so. `orpheus info` reports the count under `Tunes:`. `symphonyToAbc` emits
multi-tune ABC by design, so this is the common case, not the exotic one.

### Frame sequences — `orpheus frames`

`tunebook` splits one ABC file across **space**: one tune, one file. `frames`
splits the same file across **time**: one moment, one file, with the note
sounding at that moment carrying a class you can style. The contract is the same
one — `-o <dir>` is required, the directory is created, and the names are
zero-padded to the digit width of the count, so `frame-001.svg` sorts and globs
in order.

```bash
orpheus frames tune.abc -o ./frames                       # the whole tune, 30 fps
orpheus frames tune.abc -o ./frames --fps 12 --tempo 84   # slower reading, fewer files
orpheus frames tune.abc -o ./lead-in --from 0 --to 2000   # one window of it
orpheus frames tune.abc -o ./frames --cursor-class tide   # your class, your stylesheet
```

| Flag | Does |
| --- | --- |
| `--fps <n>` | frames per second, a whole number from 1 to 120. Default `30` |
| `--from <ms>` | moment of the first frame. Default `0` |
| `--to <ms>` | stop here instead of at the end of the tune. The window is `[from, to)` |
| `--cursor-class <c>` | class written on the sounding note. Default `ava8-cursor`, the same class `@miadi/orpheus-react`'s cursor uses |
| `--tempo <bpm>` | tempo the timeline is computed at. Omit it and the tune's own `Q:` decides |

The frame count comes from the tune: `scoreTimings` is asked where the score
ends, and that is the same arithmetic the cursor lands on, so the last frame of a
default run is the last moment the score has. Each frame's moment is computed
from its own index rather than by adding an interval to the previous one — over
2700 frames an accumulated `1000 / fps` drifts far enough to light the wrong
note. A moment before the first note or past the last one is a frame with no
cursor on it, not an error: a film's lead-in and tail are legitimate frames of
the same score.

No CSS ships with the frames. One rule of your own dresses them, and dresses a
live cursor in a browser at the same time:

```css
.ava8-cursor { fill: #e26d5c; stroke: #e26d5c; }
```

**`frames` writes SVG and stops there** — exactly as `render` and `tunebook` do.
There is no rasteriser, no encoder and no headless browser in this package.
Turning a frame directory into a video is **`ffmpeg`**'s work, and it belongs to
whoever is making the film:

```bash
orpheus frames tune.abc -o ./frames --fps 30
# SVG is vector; rasterise first unless your ffmpeg was built with librsvg.
for f in ./frames/*.svg; do rsvg-convert -w 1920 "$f" -o "${f%.svg}.png"; done
ffmpeg -framerate 30 -i ./frames/frame-%03d.png -pix_fmt yuv420p tune.mp4
```

Keeping SVG as the master is the point of stopping here: the frames are
re-encodable at any size, and a package that starts shelling out to encoders has
stopped being a music package.

### Reading back — `orpheus measure` and `orpheus verify`

Every verb above turns an intention into a file. These two go the other way. A
generator's header states what it meant; at least three tools sit between that
intention and the bytes on disk, and each of them has quietly changed something
at least once. `measure` prints what a rendered artefact actually contains.
`verify` holds it to claims and **exits non-zero when one fails** — that exit
code is the entire product, because a verifier that always exits 0 is a
decoration a build script will run forever without ever reporting anything.

```bash
orpheus measure render.mid            # notes, registers, tempo map, mode weights, drum grid
orpheus measure take.wav              # rate, length, spectral share in 2000-5000 Hz, and whether it was cut
orpheus measure movement.jsonl        # packets, held ratio, rates, onsets, heading, stillness
orpheus measure render.mid --json     # the same, as one JSON document
```

**Dispatch is on content, never on the extension.** `MThd` is Standard MIDI,
`RIFF`/`WAVE` is a wave file, one JSON object a line carrying `t` and `values`
is a movement capture. A `.mid` that is really a WAV is an ordinary accident of
a pipeline with three tools in it, so the header wins and the disagreement is
reported on stderr rather than becoming a parse error deep inside a reader.

```bash
orpheus verify render.mid \
  --empty 88-96 \
  --mode ddorian --min-purity 0.95 \
  --tempo 96,136 \
  --kick 0,2,4,6 \
  --seconds 8.5 --tolerance 0.2 \
  --notes 60 \
  --source previous.mid
```

| Claim | Holds when |
| --- | --- |
| `--empty <LO-HI>` | no melodic note falls inside that inclusive MIDI band. Channel 10 is excluded, so a drum kit never raises a false alarm |
| `--mode <name>` | the sounding duration inside that mode is at least `--min-purity`. `ddorian`, `"e phrygian"`, `Bb-major`, `dsdorian` for D sharp, or a bare list `2,4,6,7,9,11,1` |
| `--min-purity <s>` | a share from 0 to 1. Default `1` — exactly pure |
| `--tempo <a,b,…>` | the file's tempo **events**, in order, within `--tempo-tolerance` bpm (default `0.5`) |
| `--kick <0,2,4,6>` | note 36 lands on exactly those eighth-note slots within the bar, and nowhere else |
| `--seconds <s>` `--tolerance <s>` | the last note ends there, give or take. Tolerance defaults to `0.5` s, which is tick arithmetic and not a judgement |
| `--source <f.mid>` | the same material as another render, note-for-note; `--multiset` forgives the order and nothing else |
| `--keeps <f.mid>` | every note of that file is still in this one, at the same moment (within 0.05 of a quarter note) and pitch. The answer counts the new notes and says where each missing one was. Track, channel, length and loudness are not compared |
| `--notes <n>` | there are exactly that many notes |
| `--json` | the whole verdict as JSON on stdout, **and nothing else on stdout** |

Exit codes, which is what a script reads:

| Code | Means |
| --- | --- |
| `0` | every claim held, **and there was at least one** |
| `1` | the artefact was read and a claim failed |
| `2` | the command line was wrong, or no claim was made at all |

`1` and `2` are deliberately different. "This file does not do what you said"
and "you did not say anything" are opposite situations, and a pipeline that
cannot tell them apart will report a green run for a check that never happened.

#### Two things that do not bend

**The register band is never a default.** `--empty` has no fallback value.
A void band — a register left empty on purpose, so that a person can sing
through it — is a measurement of that person's body. Shipping one as a default
would publish it, and a published version cannot be unpublished after
seventy-two hours. `@miadi/orpheus-atelier` makes the same refusal one layer down
by taking its bands as a required argument. So `orpheus verify` without `--empty`
checks **no** band, and says so on stderr:

```
orpheus: no register band was checked — pass --empty LO-HI to check one. This CLI
ships no default band, because a void band is a measurement of a living
person's voice and a default would publish it.
```

Silence there would read as a pass, which is the failure this sentence exists
to prevent. A test in this package reads the compiled verb back and fails if a
numeric band edge has grown into it.

**Nothing checked is not everything passed.** `orpheus verify render.mid` with no
claim flags prints `nothing was claimed, so nothing was checked — this is not a
pass` and exits `2`. `Verdict.ok` from `@miadi/orpheus-measure` is `true` in that
case, and correctly so — no finding failed, because there were none — so the CLI
requires that at least one claim was actually checked before it will report
success. `--json` carries the same fact as `checked: []` and
`nothingClaimed: true`.

Two flags reach every verb: `--json` for machine-readable output where it makes sense
(`glyphs`, `info`, `symphony`, `measure`, `verify`), and `--music-data <file>` — also
honoured as `MUSIC_DATA_PATH` — to run the whole CLI against a different cosmology. The
prototype set that variable for `next start` alone.

The prototype's exploratory `bin/chaosophia.js` verbs `start`/`build`/`prepare`/`init`
are superseded. `serve` replaces `start` without a Next.js build in the consumer's
working directory — that substitution is the point of the absorption.

## Standalone server

`createAva8Server(opts)`, exported from `@miadi/orpheus/server`. Plain node `http`, no
Next.js.

| Route | Response |
| --- | --- |
| `GET /api/melodies` | list, seeding the glyph cosmology on first call |
| `POST /api/melodies` | `{name, abc}` save; 400 when either is missing |
| `GET /api/glyphs` | the cosmology |
| `GET /api/health` | `{ok:true, store:'file'\|'memory'\|'upstash', glyphs:n}` |
| `GET /` | a self-contained player page consuming the bundle over `?abc=` |

The player page has a full transport — play, pause/resume, stop, a seek bar and a
volume slider — and follows the tune with a cursor. Its render parameters are
`abcjsRenderParams()` serialised into the page rather than restated there, so the
page, `orpheus render` and `@miadi/orpheus-react` engrave the same ABC the same way.

Storage is an interface, not a vendor:

```ts
export interface Melody { name: string; abc: string; updatedAt?: string }
export interface MelodyStore {
  list(): Promise<Melody[]>
  get(name: string): Promise<Melody | null>
  save(melody: Melody): Promise<void>
  remove(name: string): Promise<void>
}
export function memoryStore(seed?: Melody[]): MelodyStore
export function fileStore(dir: string): MelodyStore
export function upstashStore(opts: { url: string; token: string }): MelodyStore
```

The server picks `upstashStore` when `MELO_UPSTASH_REDIS_REST_URL` and
`MELO_UPSTASH_REDIS_REST_TOKEN` are both non-empty, otherwise `fileStore` when a data
directory is given, otherwise `memoryStore`. The prototype's `app/api/melodies/route.ts`
constructed its Redis client from those two env vars with an empty-string fallback and
turned every resulting failure into HTTP 500, so the composer could not run without a
Redis account. `upstashStore` is an optional dependency here; no store is required.

```js
import { createAva8Server } from '@miadi/orpheus/server'

const server = createAva8Server({ dataDir: './melodies' })
await server.listen(8480)
server.storeKind   // 'file'
server.url         // 'http://127.0.0.1:8480'  — loopback, not 0.0.0.0
await server.close()
```

`fileStore` writes one JSON file per melody and never lets a melody name become a path:
the file name is a slug plus a truncated SHA-256 of the original name, so a melody called
`../../secrets.txt` lands inside the data directory like any other. `upstashStore` keeps
the prototype's `melody:<name>` keys, refuses empty credentials at construction, and
imports `@upstash/redis` lazily — absent, it raises `MissingUpstashError` naming the
specifier instead of a blanket 500.

## The family on npm

[`@miadi/orpheus-core`](https://www.npmjs.com/package/@miadi/orpheus-core),
[`@miadi/orpheus-abcjs`](https://www.npmjs.com/package/@miadi/orpheus-abcjs),
[`@miadi/orpheus-react`](https://www.npmjs.com/package/@miadi/orpheus-react),
[`@miadi/orpheus-atelier`](https://www.npmjs.com/package/@miadi/orpheus-atelier),
[`@miadi/orpheus-measure`](https://www.npmjs.com/package/@miadi/orpheus-measure).
`example/README.md` has the commands for the three runnable consumers.

## License

MIT for the packaging. The prototype's own content is CC BY-NC 4.0, authored by
Guillaume Descoteaux-Isabelle, with contributions from Gérico Tremblay.
