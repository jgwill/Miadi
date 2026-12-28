# @miadi/orpheus-abcjs

> This package was `@miadi/ava8-abcjs` until 0.4.2. It is the same code under a new name: change the name in your
> imports. Exported names that start with `Ava8` and the class `ava8-cursor` are unchanged.

The abcjs binding of Miadi's music packages — **one** score renderer, **one** playback lifecycle,
and a loader that lets abcjs arrive from wherever your runtime can reach it.

No React, no Next.js, no UI kit. It runs in a browser, and with the optional
`jsdom` it runs headless in node — which is what `orpheus render` is built on.
jsdom cannot measure text, so there the room for part names, chords and words is
computed from the letter widths of Helvetica and Times. An exported SVG places its
small signs (the 8 of a clef, the note of a tempo) so that Inkscape and rsvg draw
them where a browser does.

Everything musical that does not need abcjs lives one layer down in
[`@miadi/orpheus-core`](https://www.npmjs.com/package/@miadi/orpheus-core): the ABC
text model, notes↔MIDI, the instrument registry, tempo naming and the swappable
glyph cosmology. This package uses core rather than restating it.

In the Miadi stack, the orpheus packages are the music layer of the studio: they write ABC
notation, render and play scores, and check a rendered piece against what it claimed. They are
groundwork for the musical composition side of Miadi's relational productions (film and
performance), which is not built yet.

## Install

```bash
npm i @miadi/orpheus-abcjs
```

**ESM only.** There is no CommonJS build and no `require()` entry point: the
package is `"type": "module"` with a single `import` condition. In a CommonJS
file, reach it with `await import('@miadi/orpheus-abcjs')`.

`abcjs` comes with it, types included — you never add abcjs to your own
dependencies to describe a `visualObj`, because this package re-exports
`TuneObject`, `AbcElem` and `NoteTimingEvent`. `jsdom` does not come with it: it
is an *optional* peer, wanted only by the node-side rendering paths. A browser
consumer never installs it.

## Why abcjs is pinned to 6.6.4

Three declarations in the prototype disagreed with each other:

| Where | What it said |
| --- | --- |
| `package.json:41` | `"abcjs": "latest"` |
| `pnpm-lock.yaml:1388` | `latest` had resolved to **6.6.0** |
| `components/abc-notation-renderer.tsx:75` | a jsdelivr `<script>` pinned to **6.2.2** |

So one page could run two different abcjs builds at once — 6.6.0 through
`import("abcjs")` in `music-notation.tsx`, and 6.2.2 through the `<Script>` tag
in `abc-notation-renderer.tsx`. Two engravers, two synth implementations, one
app.

Here there is one constant, `abcjsPinnedVersion`, and both the npm dependency and
the **default CDN URL are built from it** — `strategy:'cdn'` fetches
`abcjs@6.6.4`, never the stale 6.2.2. It is pinned **exactly**, not with a
caret: the render tests assert on real SVG markup, and abcjs's engraving output
is version-sensitive, so a floating range would turn a dependency bump into a
mystery test failure. `6.6.4` is the newest patch of the `6.6` line the
prototype's lockfile had already resolved to, so it is the version the prototype
actually ran, with its patches.

```js
import { abcjsPinnedVersion, defaultAbcjsCdnUrl } from '@miadi/orpheus-abcjs'

abcjsPinnedVersion  // '6.6.4'
defaultAbcjsCdnUrl  // 'https://cdn.jsdelivr.net/npm/abcjs@6.6.4/dist/abcjs-basic-min.js'
```

## Two renderers became one

The prototype wrote the same feature twice, and the two copies disagreed:

| | `abc-notation-renderer.tsx` (A) | `music-notation.tsx` (B) |
| --- | --- | --- |
| how abcjs arrives | `next/script` from jsdelivr, then `window.ABCJS` | `import("abcjs")` inside the effect |
| responsive | a prop, default `'resize'` | hard-coded `'resize'` |
| scale | a prop, default `1` | hard-coded `0.8` |
| staff width | `740` when not responsive | hard-coded `500` |
| click listener | an empty one, "to enable note highlighting" | none |
| errors | `onError` callback + an inline message | swallowed |

Neither was wrong; they were two answers to a question nobody had asked out
loud. The reconciliation:

- **Loading became a parameter**, not a fork in the code — `AbcjsSource` with
  four strategies. B's dynamic import is `strategy:'module'`, the default. A's
  script tag is `strategy:'cdn'`, now pointing at the pinned version.
- **A's defaults win every conflict but one.** `responsive` and `scale` are
  options rather than constants, the staff width default is `740`, and an empty
  `clickListener` is always supplied so abcjs installs its note-selection
  handling. B's `500` / `0.8` were one component's layout preference; they belong
  in a caller's props, not in a library.
- **Padding is the exception.** Variant A forced all four sides to `0`, and that
  choice reached every consumer of this package. Measured ink bounds at
  `740×439`: left `0`, right `0`, bottom `0` — `R:air` shaved to `air` at the
  left edge, the composer line against the right edge, the last staff cut off.
  Ask for `padding` and you get it; ask for nothing and the four `padding*` keys
  are not sent at all, so abcjs's own margins apply.
- **Errors are returned, not swallowed** — `renderScore` resolves with abcjs's
  `warnings` *and* core's `validation`, separately, and throws only when abcjs
  itself fails or when you asked for `strict`.

One function, `renderScore`, now covers both call sites.

## The four loader strategies

```ts
type AbcjsSource =
  | { strategy: 'module' }            // import('abcjs')  — the default
  | { strategy: 'global' }            // window.ABCJS, already on the page
  | { strategy: 'cdn'; url?: string } // inject a <script>, default = the pinned jsdelivr build
  | { strategy: 'inject'; abcjs }     // you hand us the module
```

| Strategy | Use it when |
| --- | --- |
| `'module'` | You have a bundler, or you are in node. abcjs is a real dependency and gets code-split like any other. **Start here.** |
| `'global'` | The host page already loads abcjs — a CMS, a Rails asset pipeline, another widget on the same page. Nothing is fetched; a missing global fails loudly instead of quietly loading a second copy. |
| `'cdn'` | No bundler: a plain `<script type="module">` page, or a Next.js app that wants abcjs off the critical path. This is the prototype's variant A, with the version drift closed. |
| `'inject'` | Tests, SSR, and any runtime where you have already resolved abcjs yourself. Every test in this package uses it to drive the player without a browser. |

```js
import { loadAbcjs, setDefaultAbcjsSource } from '@miadi/orpheus-abcjs'

setDefaultAbcjsSource({ strategy: 'cdn' })   // process-wide default
const abcjs = await loadAbcjs()              // or pass a source per call
```

Concurrent calls **share one in-flight promise**: two components mounting in the
same tick inject one `<script>`, not two. A load that *rejects* is evicted from
the cache as it rejects, so one failed CDN fetch does not poison the process — a
later call retries. Failures throw `AbcjsLoadError`, which carries the
`strategy` that failed.

## Rendering

```js
import { renderScore, renderScoreToSvgString } from '@miadi/orpheus-abcjs'
import { getGlyph } from '@miadi/orpheus-core'

// In a browser — into an element you own. The container is cleared first.
const { svg, visualObj, warnings, validation, cleanup } =
  await renderScore(el, getGlyph('spiral').abcNotation)

// Headless — one standalone SVG document. This is what `orpheus render` runs.
const svgText = await renderScoreToSvgString(getGlyph('spiral').abcNotation)
```

### Options

| Option | Default | What it does |
| --- | --- | --- |
| `responsive` | `true` for `renderScore`, **`false`** for the string forms | abcjs `responsive:'resize'` |
| `scale` | `1` | Ignored while `responsive` is on — see below |
| `staffWidth` | `740` when `responsive` is off | Honoured in both modes when you pass it |
| `addClasses` | `true` | The `abcjs-note` / `abcjs-staff` classes highlighting needs |
| `padding` | abcjs's own margins | `12`, or `{ top, right, bottom, left }` — sides you leave out fall back independently |
| `clickListener` | an empty one | Receives one named `AbcClickEvent`, not five positional `unknown`s |
| `tuneIndex` | `0` | Which tune of a multi-tune ABC to engrave -> abcjs `startingTune` |
| `format` | — | abcjs's 25 typography attributes, so a score can match a design system |
| `selectionColor`, `dragColor` | abcjs's hard-coded `#ff0000` | The worst possible colour on a dark theme |
| `wrap` | — | Real line reflow. With `staffWidth`, this is how a score fits a phone |
| `tablature` | — | Guitar / mandolin tab |
| `visualTranspose` | — | Engrave in another key without touching the ABC |
| `ariaLabel` | abcjs's `Sheet Music for "<title>"` | |
| `print` | — | abcjs `print: true`, page layout rather than screen layout |
| `strict` | `false` | Reject instead of painting when `validateAbc()` reports errors |
| `abcjsParams` | — | **The escape hatch**, applied last and overriding everything above |

`abcjsParams` is there so this package is never the reason you cannot reach
abcjs. Anything not named above — `jazzchords`, `oneSvgPerLine`, `lineBreaks`,
`germanAlphabet`, `showDebug` — goes through verbatim:

```js
await renderScore(el, abc, { abcjsParams: { jazzchords: true, oneSvgPerLine: true } })
```

### `scale` and `responsive` do not combine

abcjs drops `scale` whenever `responsive` is on — `engraver-controller.js` reads
`if (responsive === "resize") scale = undefined`. A responsive score is sized by
its container, which is what makes it responsive. Since `responsive` defaults to
`true` for `renderScore`, `scale: 2` on the default path has always been inert;
now it says so on `console.warn` rather than quietly doing nothing. Pass
`responsive: false` for `scale` to mean anything.

### Warnings and validation are two different things

```js
const { warnings, validation } = await renderScore(el, 'X:1\nT:Keyless\nM:4/4\nCDEF|')

warnings    // [] — abcjs engraves it happily and says nothing
validation  // { valid: false, errors: ['Missing K: key header', …], warnings: [] }
```

`warnings` is abcjs's parse output alone. `validation` is core's `validateAbc`
verdict, unflattened — an error stays an error and a warning stays a warning.
`renderScore(el, '')` and a keyless tune both used to come back with an svg,
`status: 'ready'` and nothing at all to distinguish them from a clean render.
Pass `strict: true` and a tune with errors rejects instead of painting.

### The container is yours, and abcjs will write on it

abcjs mutates the element you hand it: `display:inline-block; position:relative;
width:100%; padding-bottom:<aspect>%; overflow:hidden`, plus `abcjs-container`
appended to its `class`. Clearing `innerHTML` undoes none of that, so a div that
once held a score keeps a phantom aspect ratio forever.

```js
const result = await renderScore(el, abc)
result.cleanup()               // clears it and puts back the original class/style
releaseScoreContainer(el)      // the same, when you did not keep the result
```

`@miadi/orpheus-react` should still pass an **inner div it owns exclusively**:
restoring attributes cannot restore a layout a host stylesheet already computed
against the phantom padding.

### Multi-tune ABC

`renderAbc` paints one tune per target element, so a two-tune tunebook handed to
one element came back with one svg and `warnings === []` — tune two gone with
zero signal, while core's `symphonyToAbc` emits multi-tune ABC *by design*.

```js
import { renderTunebook, renderTunebookToSvgStrings } from '@miadi/orpheus-abcjs'

const { tunes } = await renderTunebook(el, abc)   // one owned child <div> per tune
tunes[1].svg                                      // the second movement, engraved

const svgs = await renderTunebookToSvgStrings(abc)  // one standalone document each
```

`renderScore` still engraves one tune — `tuneIndex` picks which — but it now
reports `tuneCount` and pushes a warning naming what it left out. Silent
truncation is gone either way.

### The string forms are standalone documents

`renderScoreToSvgString` used to return `svg.outerHTML`, which carries
`xmlns:xlink` and **no** `xmlns="http://www.w3.org/2000/svg"` — rejected by
`<img src>`, by Inkscape and by every XML parser. It now serialises through
`XMLSerializer`, which writes the namespace.

It also inherited `responsive: true`, so the string carried `position:absolute`
with no width or height: measured in a browser, the host div collapsed to **4px**
and the score jumped to the corner of the viewport. A live element has a
container to be responsive *to*; a string does not, so `responsive` defaults to
`false` here. `standalone` (default `true`) guarantees dimensions and no absolute
positioning even when you ask for `responsive: true` anyway; pass
`standalone: false` for abcjs's raw fragment.

**Document resolution** for the string forms, in order: the `document` you pass,
the global one, then a JSDOM built on demand. Only the last needs the optional
dependency; without it you get a `MissingDomError` that says so.

abcjs reads the bare `document` global rather than an element's `ownerDocument`,
so on the node path this package publishes the element's own view onto
`globalThis` for the duration of the call and restores the previous descriptors
in a `finally`. Importing this package in bare node touches no DOM global at all.

### A score at one moment — `renderScoreFrameToSvgString`

The cursor below runs in a browser, driven by sound. `renderScoreFrameToSvgString`
asks the same question with no audio, no browser and no `TimingCallbacks`: *what
does this score look like at 8400 ms?*

```js
import { renderScoreFrameToSvgString, scoreTimings } from '@miadi/orpheus-abcjs'

const timeline = await scoreTimings(abc)
// [{ index: 0, startMs: 0, durationMs: 333 }, { index: 1, startMs: 333, ... }]

const frame = await renderScoreFrameToSvgString(abc, { atMs: 8400 })
const first = await renderScoreFrameToSvgString(abc, { noteIndex: 0 })
```

The note sounding at that moment carries `cursorClassName` (default
`'ava8-cursor'` — the same class `useAbcCursor` writes in `@miadi/orpheus-react`, so
one stylesheet rule dresses a live cursor and a rendered frame alike). No CSS
ships with it:

```css
.ava8-cursor { fill: #e26d5c; stroke: #e26d5c; }
```

Everything the string forms guarantee still holds, because it is the same code
producing it: `xmlns`, real `width` / `height`, `responsive` off, `standalone`
on, and every engraving option above. A frame opens in `<img src>` exactly as a
plain export does.

| | |
| --- | --- |
| `atMs` **or** `noteIndex` | two ways to name one moment. Passing both throws — a caller who believes they are different is about to get the next frame wrong too. |
| out of range | **not** an error. Before the first note or past the last, you get the score with nothing lit: a film's lead-in and its tail are legitimate frames of the same tune. |
| neither | the plain export, byte for byte. No moment named, no note lit. |
| `tempo` | qpm, clamped by core's `clampTempo`, so a frame and `createPlayer({ tempo })` cannot disagree. Omitted means the tune's own `Q:`. |

`scoreTimings` engraves to obtain the numbers — abcjs computes them against the
elements it drew — but nothing engraved survives the call. Rests are counted:
abcjs emits them as timing events with real `elements`, a browser cursor moves
onto them, and `noteIndex` addresses the same sequence a browser cursor walks.

Both take `tuneIndex`, 0-based, for a text that holds several tunes. Without it they take the first.

## Playback

```js
import { createPlayer, stopAllAudio, unlockAudio } from '@miadi/orpheus-abcjs'

await unlockAudio()   // iOS wants a user gesture before any sound

const player = await createPlayer(abc, {
  instrumentId: 'triangle',   // -> GM program 73, resolved through @miadi/orpheus-core
  tempo: 96,                  // qpm; omitted -> the tune's own Q: header
  soundFontUrl: 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/',  // default
  volume: 0.71,               // 0..1, live
  onEnded: () => setPlaying(false),
  onError: (err) => toast.error(err.message),
})

await player.play()
player.durationSeconds   // seconds, re-timed whenever setTempo is called
player.currentMs         // milliseconds into the tune
player.isPlaying
player.setTempo(132)     // clamped to 40..240; applies on the next play()
player.setVolume(0)      // the mute toggle
player.pause()
player.resume()
player.seek(0.5, 'percent')   // or 'seconds' (default) or 'beats'
player.stop()
player.destroy()         // always call this on unmount
```

The lifecycle abcjs demands is preserved exactly: `new synth.CreateSynth()` →
`init({ visualObj, options })` → `prime()` → `start()`.

`onError` is the error channel when you supply one — `play()` reports and
resolves. Without it, `play()` rejects. The error is never lost and never
delivered twice.

`pause`, `resume` and `seek` are a **mapping** onto abcjs's `MidiBuffer`, which
already has all three; the end timer is re-armed on `resume()` for the time that
is actually left, so a pause never shortens a tune.

### The playback cursor

Hand the player the tune you already engraved and the cursor addresses the
**visible** svg:

```js
const { visualObj } = await renderScore(el, abc)

const player = await createPlayer(abc, {
  visualObj,                                    // <- this is the whole trick
  onEvent: (e) => e?.elements?.[0]?.[0]?.classList.add('is-playing'),
  onBeat: (beat, totalBeats, totalTime) => setProgress(beat / totalBeats),
  beatSubdivisions: 2,
})
```

Without `visualObj`, `createPlayer` parses the ABC a second time into
`renderAbc('*')` — a throwaway target. The audio is identical, but every
`elements[0][0]` on a timing event belongs to that detached parse: real `<g
class="abcjs-note …">` nodes that are not on the page, so highlighting them
paints nothing. There was no way for a consumer holding the right object to hand
it over. Now there is.

A `TimingCallbacks` is built only when `onEvent` or `onBeat` is supplied — an
unwatched `requestAnimationFrame` loop per silent player is not free — and it is
started and stopped alongside `synth.start()` / `stop()`.

### Volume

abcjs 6.6 has no volume API. `CreateSynth` bakes
`soundFontVolumeMultiplier` into the rendered buffer at `prime()`, where it can
no longer move, and then connects every `directSource[n]` straight to
`context.destination`. That edge is the only place a live level can live, so
`volume` / `setVolume` splices a `GainNode` into exactly that edge — which is
what the prototype's master gain (`app/page.tsx:86-88`) did, and what core's
`defaults.volume: 71` has been describing to nobody ever since.

Volume changes ramp with the prototype's `setTargetAtTime(…, 0.01)`; the initial
attach is immediate, because a ramp there would fade in the start of every tune.
A runtime with no Web Audio graph cannot have a live level, and says so on
`console.warn` once rather than no-oping in silence.

### ABC → MIDI

```js
import { abcToMidi, abcToMidiBytes, abcToMidiBlob } from '@miadi/orpheus-abcjs'

const bytes = await abcToMidiBytes(abc, { instrumentId: 'sawtooth', tempo: 90 })
bytes instanceof Uint8Array           // true — node and browser get the same value
await fs.writeFile('tune.mid', bytes) // node

const blob = await abcToMidiBlob(abc)  // additive browser convenience, type 'audio/midi'
```

`abcToMidi` returns the same bytes with what a person should know about them:

```js
const { bytes, tuneCount, chordNotes, unhandled, messages } = await abcToMidi(abc)
chordNotes // how many notes come from the names of the chords, and not from the staff
unhandled  // ['%%MIDI control 7 70'] — instructions abcjs did not handle, as they are written
```

The tempo of the file is the one the score names, `Q:1/2=60` as well as `Q:1/4=120`, and `tempo` is counted
in beats of the meter, as the cursor and the player count it: a dotted quarter in 6/8.

`abcTempos` says what no `Q:` said, one answer for each tune. `assumed` is the tempo abcjs chose because
the score gives no number, or `null`. `changes` are the tempos the music goes to. A MIDI file made here has
one tempo: after a change its notes are written longer or shorter instead, so it sounds as the score says,
and a score made from it shows other note values.

```js
await abcTempos('X:1\nM:4/4\nL:1/4\nK:C\nCDEF|[Q:1/4=60]GABc|')
// [{ assumed: 180, changes: [60] }]
```

`abcReadingWarnings` says what abcjs could not read in a score, in plain text, one list for each tune.
A sign it does not know is left out of the drawing and of the MIDI file:

```js
await abcReadingWarnings('X:1\nK:C\nCDEF|G?AB|')
// [['line 3, character 7: Unknown character ignored:  CDEF|G >>?<< AB|']]
```

`%%MIDI gchordoff` leaves the chord notes out wherever it stands: before `K:`, after it, or in a
part. `I:MIDI …` is read as `%%MIDI …`. abcjs's own remarks are kept off standard output:
`abcToMidi` returns them, and `abcToMidiBytes` gives them to `console.warn`.

`abcToMidiBytes` is the contract export and returns bytes so node and the browser
agree. `abcToMidiBlob` is **additive**: it exists so a download button does not
have to re-wrap the bytes itself.

### Audio unlock

```js
import { getAudioContext, unlockAudio, isIOSDevice } from '@miadi/orpheus-abcjs'
```

`getAudioContext()` returns one lazily created shared context, or `null` where
there is no `window`. `unlockAudio()` resolves `true` once the context is
running. Concurrent callers share one registration.

## Additive exports

Beyond the frozen absorption contract:

| Export | Why |
| --- | --- |
| `abcToMidiBlob` | the browser wrapper around `abcToMidiBytes` |
| `abcReadingWarnings` | the places of a score abcjs could not read, with their line in the tune |
| `abcTempos` | the tempo abcjs chose when the score gives none, and the tempos the music goes to |
| `abcToMidi` | the bytes, with the chord notes that were added and the instructions that were not handled |
| `abcjsPinnedVersion`, `defaultAbcjsCdnUrl` | the one version constant, readable by consumers |
| `abcjsRenderParams` | the reconciled defaults as data, so `@miadi/orpheus-react` and the `orpheus` CLI apply one set rather than three |
| `resetAbcjsCache`, `getDefaultAbcjsSource` | loader control for tests and for runtime CDN swaps |
| `defaultSoundFontUrl` | the prototype's hard-coded soundfont, now nameable |
| `renderTunebook`, `renderTunebookToSvgStrings` | multi-tune ABC, which core emits and this layer used to drop |
| `renderScoreFrameToSvgString`, `scoreTimings` | the score at a moment, and the timeline it is a moment of — `noteTimings` was declared here and never read |
| `releaseScoreContainer` | undo abcjs's mutations of a container you own |
| `clampVolume` | the same 0..1 clamp `setVolume` applies, so a slider can show the value it will get |
| `Ava8AbcjsError`, `AbcjsLoadError`, `MissingDomError` | typed failures |
| `AbcClickEvent`, `AbcjsNoteTimingEvent`, `AbcjsProgressUnit`, `AbcjsTimingCallbacks` | the abcjs shapes this package hands you, named |
| `TuneObject`, `AbcElem`, `NoteTimingEvent`, `AbcVisualParams` | abcjs's own declarations, re-exported so you never install them yourself |
