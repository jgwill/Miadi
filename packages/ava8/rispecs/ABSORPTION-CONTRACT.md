# Ava8 → `@miadi/ava8*` — Absorption Contract (API surface at 0.2.0)

Source prototype: `jgwill/Ava8` @ `3cf080a` (branch `main`), plus the CLI exploration on
`origin/codex/explore-creating-distributable-package-with-cli-2025-06-21-22-18-57` (`bin/chaosophia.js`, `SPECIFICATIONS.md`).

## What 0.2.0 changed in this contract

The 0.1.0 surface below was frozen before any of it had run in a browser, and two
signatures in it could not survive contact with one:

| Was frozen as | Is now | Because |
|---|---|---|
| `notesToMidiBytes(notes, opts): Uint8Array` | `Promise<Uint8Array>` | `midi-writer-js` is pure CommonJS; a static import broke **module evaluation** of `ava8-core` and, through it, `ava8-abcjs`, in every browser and ESM-first bundler. The import moved inside the function. There is no sync variant: the alternatives are the bug, or `createRequire` in a package that must run in a browser. |
| `notes: string[]` | `notes: NoteSpec[]` | a bare string still means what it meant, so every 0.1.0 call still works and still emits the same bytes. Objects add chords, rests and per-note durations, which is what makes a transcribed ABC tune expressible. |
| `UseAbcPlayerResult.duration` | `durationSeconds` | it names the same quantity as `Ava8Player.durationSeconds` one layer down and disagreed with it by one word. |
| `renderScoreToSvgString(abc, opts?)` returning `outerHTML` | returns an `XMLSerializer` document, `SvgExportOptions.standalone` defaulting `true`, `responsive` defaulting **false** for the string forms | `outerHTML` emits no `xmlns`, so no browser and no vector editor opens the file as SVG. A responsive `<svg>` carries no `width`/`height` — abcjs sizes it from a container that a *string* has left behind, so the markup collapsed to 4px in the viewport corner wherever it landed. |
| `RenderOptions.padding` defaulting to all-zero | omitted entirely unless asked for | all-zero shaves the leftmost accidental, pushes the composer line against the right edge and clips the last staff. |
| one renderer, one tune | `renderTunebook` / `renderTunebookToSvgStrings`, and `RenderResult.tuneIndex`/`tuneCount` | `symphonyToAbc` emits multi-tune ABC **by design**, and `renderAbc` paints one tune per target element — so the composition layer's own output was being truncated in silence. |

Everything else below still holds. The additive surface each package grew beyond
this contract is listed in its own `rispecs/*.spec.md`.

## Why four packages

The prototype's ABC knowledge works but is fused to three things it should not need:
Next.js (`next/script`), the shadcn/radix UI kit, and the Ava8 glyph cosmology.
A consumer writing *any* musical composition should be able to take the ABC rendering
without inheriting a Next.js app. The split follows that seam:

| Package | Runs where | Depends on | Holds |
|---|---|---|---|
| `@miadi/ava8-core` | node + browser, **no DOM, no React** | nothing | ABC text model, notes↔MIDI, instruments, tempo, glyph cosmology, symphony composition |
| `@miadi/ava8-abcjs` | browser + node(jsdom) | `ava8-core`, `abcjs` | the abcjs binding: score rendering **and** synth playback |
| `@miadi/ava8-react` | React 18/19 | `ava8-core`, `ava8-abcjs`, `react` (peer) | headless components + hooks, **no radix, no tailwind** |
| `@miadi/ava8` | node + browser | all three | umbrella re-export, `ava8` CLI, standalone symphony server |

Rendering exists twice in the prototype and the two copies disagree
(`components/abc-notation-renderer.tsx` loads abcjs from a jsdelivr `<Script>`;
`components/music-notation.tsx` dynamic-imports the npm module). The absorption
reconciles them into **one** renderer with a pluggable loader strategy.

Repo conventions to follow (verified against `packages/musical-composition-to-episode` — `packages/composition` at verification time — `packages/inquiry-weave`,
`packages/tide-contract`): `"type": "module"`, `main`/`types` → `dist`, `exports` map including
`./package.json`, `publishConfig.access: public`, `files`, build via
`../../node_modules/.bin/tsc -p tsconfig.build.json`, tests via `node --test`,
sibling deps as `workspace:*`, a `rispecs/` folder, `repository.directory` set.
Version every new package `0.1.0` — all four are at **0.2.0** as of the revision
recorded above, and they move together because two of the changes are breaking.

Every package also carries `homepage`, `bugs`, `engines.node` and
`sideEffects: false`, states **ESM only** in its `description`, and installs with
`npm i` in its README.

---

## `@miadi/ava8-core` — `src/index.ts`

No `window`, no `document`, no `react`, zero runtime dependencies except `midi-writer-js`.
Every export below must be reachable from the package root.

### `src/abc.ts`
```ts
export interface AbcTuneInfo {
  index?: string        // X:
  title?: string        // T:
  meter?: string        // M:
  unitNoteLength?: string // L:
  key?: string          // K:
  tempo?: number        // Q: (bpm, best effort)
  composer?: string     // C:
  rhythm?: string       // R:
}
export function parseAbcHeaders(abc: string): AbcTuneInfo
export function abcTitle(abc: string): string | undefined
export function setAbcHeader(abc: string, field: 'X'|'T'|'M'|'L'|'K'|'Q'|'C'|'R', value: string): string
export function normalizeAbc(abc: string): string
export function validateAbc(abc: string): { valid: boolean; errors: string[]; warnings: string[] }
export function splitAbcTunes(abc: string): string[]   // multi-tune file -> individual tunes
export function joinAbcTunes(tunes: string[]): string  // renumbers X: 1..n
```
`validateAbc` is structural only (no abcjs): missing `X:`, missing `K:`, `K:` before body,
unknown header letters, empty body. Errors block, warnings do not.
`parseAbcHeaders` must survive the prototype's real data, e.g.
`"X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|"`.

### `src/notes.ts`
```ts
export function noteToMidiNumber(note: string): number   // "C4"=60, "C#4"=61, "Bb3"=58; throws on garbage
export function midiNumberToNote(midi: number): string   // sharps spelling
export function noteToFrequency(note: string): number    // A4 = 440
export function transposeNote(note: string, semitones: number): string
```
Ported from `lib/midi-export.ts` `noteToMidiNumber`, **extended** to accept flats and to
throw a typed error instead of returning `NaN` (the prototype silently produced `NaN`
for an unknown note name — that is the bug this absorption closes).

### `src/midi.ts`
```ts
export interface MidiRenderOptions { tempo?: number; velocity?: number; duration?: string; program?: number }
export type NoteSpec = string | { pitch: string | string[]; duration?: string; velocity?: number; rest?: boolean }
export function notesToMidiBytes(notes: NoteSpec[], opts?: MidiRenderOptions): Promise<Uint8Array>
```
Uses `midi-writer-js`, reached through a **dynamic `import()` inside the function** —
that is what keeps the package importable in a browser, and what makes the function
async. Returns bytes, **not** a `Blob` — `Blob` is a browser concern and belongs in
`ava8-abcjs`/`ava8-react`. The prototype's `downloadMidi` DOM helper does not belong
in core.

### `src/abc-notes.ts` — new in 0.2.0
```ts
export interface AbcNotesOptions { applyKeySignature?: boolean }   // default true
export function abcBodyToNotes(abc: string, opts?: AbcNotesOptions): NoteSpec[]
export function abcKeyAccidentals(key: string | undefined): Map<string, number>
```
The path between core's two representations of the same melody. A glyph carries its
tune twice — as `abcNotation` and as `notes` — and nothing checked the two agreed, so a
transposed score kept exporting the old pitches forever. It **transcribes; it does not
interpret**: anything that would change the music if guessed at (grace notes, tuplets,
broken rhythm, inline key changes) raises `UnsupportedAbcError` naming the construct
rather than being dropped.

### `src/instruments.ts`
```ts
export interface Ava8Instrument {
  id: string; name: string; icon: string; description: string
  oscillatorType: 'sine'|'square'|'sawtooth'|'triangle'|'custom'
  envelope: { attack: number; decay: number; sustain: number; release: number }
  effects?: { filter?: { type: string; frequency: number; Q: number }; distortion?: number }
}
export const instruments: Ava8Instrument[]
export function getInstrumentById(id: string): Ava8Instrument   // falls back to instruments[0]
export function instrumentMidiProgram(id: string): number
```
`instrumentMidiProgram` is lifted verbatim from `components/echo-composer.tsx:251-266`
(sine→10, triangle→73, square→46, sawtooth→48, custom→11, default→0). It was trapped
inside a UI component; it is data.

### `src/tempo.ts`
```ts
export type TempoName = 'Largo'|'Adagio'|'Andante'|'Moderato'|'Allegro'|'Vivace'|'Presto'
export const tempoLimits: { min: 40; max: 240 }
export function tempoName(bpm: number): TempoName
export function clampTempo(bpm: number): number
```
Ranges from `lib/config.json` `audio.tempoRanges`.

### `src/glyphs.ts`
```ts
export interface Ava8Glyph {
  id: string; name: string; emoji: string; color: string
  description: string; notes: string[]; abcNotation: string
}
export function glyphs(): Record<string, Ava8Glyph>
export function getGlyph(id: string): Ava8Glyph
export function glyphIds(): string[]
export function nextGlyph(current: string, direction: 'left'|'right'): string
export function glyphInstrumentSettings(id: string): Partial<Ava8Instrument>
```
Data ships as `src/data/music-data.json` (copied from `Ava8/lib/music-data.json`:
4 glyphs — spiral/puzzle/feather/crystal, 5 instruments, glyphInstrumentSettings).

### `src/config.ts`
```ts
export interface Ava8MusicData { glyphs: Record<string, Ava8Glyph>; instruments: Record<string, Ava8Instrument>; glyphInstrumentSettings: Record<string, unknown> }
export function loadMusicData(data: Ava8MusicData): void   // replaces the built-in cosmology
export function resetMusicData(): void
export const ava8Config: { app: {...}; defaults: {...}; audio: {...}; ui: {...}; fullscreen: {...} }
```
`loadMusicData` is what makes this usable for **any** composition, not just Chaosophia —
it is the programmatic form of the CLI's `MUSIC_DATA_PATH`. `instruments`/`glyphs()` read
through the loaded data. Because `instruments` must stay reactive to `loadMusicData`,
export it as a getter-backed binding or as `instruments()` — pick one and document it;
do **not** freeze a stale array at module load.

### `src/symphony.ts`
```ts
export interface SymphonyMovement { glyph: string; tempo?: number; instrumentId?: string; repeats?: number }
export interface Symphony { title: string; movements: SymphonyMovement[] }
export function buildSymphony(spec: { title?: string; glyphs?: string[]; tempo?: number; instrumentId?: string }): Symphony
export function symphonyToAbc(symphony: Symphony): string   // multi-tune ABC, X: renumbered
export function symphonyDurationBeats(symphony: Symphony): number
```

---

## `@miadi/ava8-abcjs` — `src/index.ts`

Depends on `@miadi/ava8-core` (`workspace:*`) and `abcjs` (pin a real version — the
prototype used `"abcjs": "latest"` in package.json while its CDN tag said `6.2.2`;
resolve that to one pinned version and say which).

### Loader — reconciles the prototype's two divergent strategies
```ts
export type AbcjsSource =
  | { strategy: 'module' }                       // import('abcjs') — default
  | { strategy: 'global' }                       // window.ABCJS, already present
  | { strategy: 'cdn'; url?: string }            // inject <script>, default jsdelivr abcjs-basic-min
  | { strategy: 'inject'; abcjs: unknown }       // caller hands us the module (tests, SSR)
export function loadAbcjs(source?: AbcjsSource): Promise<AbcjsModule>
export function setDefaultAbcjsSource(source: AbcjsSource): void
```
Concurrent `loadAbcjs()` calls must share one in-flight promise. A failed load rejects
with a typed error carrying the strategy that failed.

### Rendering
```ts
export type RenderPadding = number | { top?: number; right?: number; bottom?: number; left?: number }

export interface RenderOptions {
  responsive?: boolean      // default true -> abcjs responsive:'resize'
  scale?: number            // default 1 — abcjs *ignores it* while responsive is on
  staffWidth?: number       // default 740 when responsive is off; honoured in both modes
  addClasses?: boolean      // default true
  padding?: RenderPadding   // omitted entirely when absent, so abcjs's own margins apply
  clickListener?: (event: AbcClickEvent) => void   // default noop — its presence is what enables note selection
  tuneIndex?: number        // which tune of a multi-tune ABC, 0-based. Default 0
  selectionColor?: string; dragColor?: string      // abcjs hard-codes #ff0000 otherwise
  format?: Record<string, unknown>                 // abcjs's typography attributes
  wrap?: RenderWrap; tablature?: Array<Record<string, unknown>>
  visualTranspose?: number; ariaLabel?: string; print?: boolean
  strict?: boolean          // reject instead of painting when validateAbc() errors
  abcjsParams?: Record<string, unknown>            // escape hatch, applied last
  source?: AbcjsSource
}

export interface SvgExportOptions extends RenderOptions {
  document?: Document
  standalone?: boolean      // default true: width/height present, no position:absolute
}

export interface RenderResult {
  visualObj: AbcjsVisualObj | null
  svg: SVGSVGElement | null
  warnings: string[]        // abcjs parse warnings only
  validation: AbcValidation // core's structural verdict, unmerged
  tuneIndex: number
  tuneCount: number         // > 1 means the rest were not painted
  cleanup(): void           // restores the class/style abcjs overwrote
}
export interface TunebookResult { tunes: RenderResult[] }

export function renderScore(el: HTMLElement, abc: string, opts?: RenderOptions): Promise<RenderResult>
export function renderTunebook(el: HTMLElement, abc: string, opts?: RenderOptions): Promise<TunebookResult>
export function renderScoreToSvgString(abc: string, opts?: SvgExportOptions): Promise<string>
export function renderTunebookToSvgStrings(abc: string, opts?: SvgExportOptions): Promise<string[]>
export function releaseScoreContainer(el: HTMLElement): void
export function abcjsRenderParams(opts?: RenderOptions): Record<string, unknown>
```
`renderScore` clears the container first. `renderScoreToSvgString` must work under
**node + jsdom** — it is what powers `ava8 render`. Keep `jsdom` an optional/peer dep so
browser consumers never pull it.

`abcjsRenderParams` exists so that `@miadi/ava8-react`, the `ava8` CLI and the server's
player page apply **one** set of defaults rather than three. Any consumer restating
`responsive:'resize', add_classes:true, scale:1` inline is a copy that will drift.

`responsive` defaults to **false** in the string forms: a live element has a container to
be responsive *to*, and a string does not.

### Playback — extracted from `components/echo-composer.tsx:188-266`
```ts
export interface PlayerOptions {
  instrumentId?: string          // resolved via core instrumentMidiProgram
  program?: number               // explicit override
  tempo?: number                 // qpm
  soundFontUrl?: string          // default https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/
  source?: AbcjsSource
  onEnded?: () => void
  onError?: (err: Error) => void
  visualObj?: AbcjsVisualObj     // reuse the engraved tune, so cursor events address the *visible* svg
  onEvent?: (event: AbcjsNoteTimingEvent | null) => void
  onBeat?: (beat: number, totalBeats: number, totalTime: number) => void
  beatSubdivisions?: number
  volume?: number                // 0..1
}
export interface Ava8Player {
  play(): Promise<void>
  stop(): void
  pause(): void
  resume(): void
  seek(position: number, units?: 'seconds' | 'percent' | 'beats'): void
  setVolume(v: number): void
  destroy(): void
  setTempo(bpm: number): void
  readonly isPlaying: boolean
  readonly durationSeconds: number
  readonly currentMs: number
  readonly volume: number
}
export function createPlayer(abc: string, opts?: PlayerOptions): Promise<Ava8Player>
export function stopAllAudio(): void
export function clampVolume(v: number): number
export function abcToMidiBytes(abc: string, opts?: PlayerOptions): Promise<Uint8Array>
export function abcToMidiBlob(abc: string, opts?: PlayerOptions): Promise<Blob>
```
Without `opts.visualObj` the ABC is parsed a second time into a throwaway target, and
the `elements` on every timing event belong to that detached parse — real nodes, real
classes, not on the page, so a cursor drawn from them paints nothing. abcjs 6.6 has no
volume API at all, so `setVolume` splices a `GainNode` between `synth.directSource` and
`context.destination`; that is the only control that moves while a tune is playing.
Preserve the working lifecycle exactly: `new synth.CreateSynth()` → `init({visualObj, options})`
→ `prime()` → `start()`. Preserve the defensive teardown from `stopAllAudio()` in the
prototype (synth.stop, midiBuffer.stop, `ABCJS.synth.stopAll`, each in its own try/catch) —
that code is the residue of a real fixed bug (`f75b0e1 fix: properly stop audio playback`).
**Fix while porting:** the prototype ends playback with a `setTimeout(duration*1000)` that is
never cleared, so a stop-then-play leaves a stale timer that flips `isPlaying` false mid-tune.
Track and clear the timer in `stop()`/`destroy()`.

### Audio unlock — ported from `lib/audio-context.ts`
```ts
export function getAudioContext(): AudioContext | null
export function unlockAudio(): Promise<boolean>
export function isIOSDevice(): boolean
```
**Fix while porting:** the prototype's `initializeAudio` registers three `{once:true}`
listeners and removes them inside the handler; whichever fires first resolves, the other two
leak until some later gesture. Resolve once and remove all three deterministically.

---

## `@miadi/ava8-react` — `src/index.ts`

`react` and `react-dom` are **peerDependencies** (`>=18`). No radix, no tailwind, no
`next/*` import anywhere. Every component takes `className`/`style` passthrough so the host
app owns styling. Ship `"use client"` at the top of component modules so Next.js App Router
consumers work unchanged.

```tsx
export interface AbcScoreProps extends RenderOptions {
  abc: string
  className?: string
  style?: React.CSSProperties
  onError?: (message: string) => void
  onRendered?: (result: RenderResult) => void
}
export function AbcScore(props: AbcScoreProps): JSX.Element

export interface AbcPlayerProps extends AbcScoreProps {
  instrumentId?: string
  program?: number
  tempo?: number
  volume?: number
  soundFontUrl?: string
  autoPlay?: boolean
  showScore?: boolean
  onEnded?: () => void
  scoreClassName?: string; scoreStyle?: React.CSSProperties   // dress the nested score
  highlightClassName?: string                                 // the class the sounding notes carry
  children?: (state: UseAbcPlayerResult) => React.ReactNode   // render-prop for custom transport UI
}
export function AbcPlayer(props: AbcPlayerProps): JSX.Element

export function useAbcScore(ref: React.RefObject<HTMLElement>, abc: string, opts?: UseAbcScoreOptions):
  { ready: boolean; error: string | null; result: RenderResult | null }

export interface UseAbcPlayerResult {
  play(): void; stop(): void; toggle(): void
  pause(): void; resume(): void
  seek(position: number, units?: AbcjsProgressUnit): void
  setVolume(v: number): void
  isPlaying: boolean; isPaused: boolean
  currentMs: number          // ref-backed getter, deliberately not state
  durationSeconds: number    // `duration` before 0.2.0
  volume: number
  error: string | null; ready: boolean
}
export function useAbcPlayer(abc: string, opts?: UseAbcPlayerOptions): UseAbcPlayerResult

export function useAbcCursor(player: UseAbcPlayerResult, opts?: { className?: string }): void
export function useAbcExport(result: RenderResult | null): UseAbcExportResult
export const defaultCursorClassName = 'ava8-cursor'

export function useGlyphs(initial?: string):
  { glyph: Ava8Glyph; glyphId: string; setGlyph: (id: string) => void; next: () => void; prev: () => void; ids: string[] }

export function Ava8Provider(props: { source?: AbcjsSource; soundFontUrl?: string; musicData?: Ava8MusicData; children: React.ReactNode }): JSX.Element
export function useAva8(): { source?: AbcjsSource; soundFontUrl?: string }
```
Every effect must tear down its player on unmount and on `abc` change — the prototype only
tore down on unmount.

`currentMs` must **not** be React state: abcjs's timing fires on every animation frame,
and publishing it would re-render the host's whole subtree sixty times a second for a
number most consumers only read on a transition.

---

## `@miadi/ava8` — umbrella + CLI + server

### Exports
```
"."          -> re-export of ava8-core + ava8-abcjs
"./react"    -> re-export of ava8-react   (keeps React out of node consumers)
"./server"   -> createAva8Server
"./package.json"
```

### Melody store — replaces the prototype's hard Upstash coupling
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
export function upstashStore(opts: { url: string; token: string }): MelodyStore  // optional dep
```
`app/api/melodies/route.ts` in the prototype hard-required `MELO_UPSTASH_*` and 500'd
without them. The server picks `upstashStore` when both env vars are set, else `fileStore`,
else `memoryStore` — seeded from the glyph cosmology exactly as `seedInitialData()` did.

### Server — `createAva8Server(opts)`
Plain node `http` (no Next.js). Routes:
- `GET  /api/melodies` → list (seeds on first call)
- `POST /api/melodies` → `{name, abc}` save; 400 when either missing
- `GET  /api/glyphs` → the cosmology
- `GET  /api/health` → `{ok:true, store:'file'|'memory'|'upstash', glyphs:n}`
- `GET  /` → a self-contained player page consuming the built bundle over `?abc=`

The page's render parameters are `abcjsRenderParams()` **serialised into it**, never
restated. JSON carries no functions, so the empty `clickListener` whose presence enables
note selection is re-attached in the page. The page carries a transport (play,
pause/resume, stop, seek, volume) and a playback cursor.

### CLI — `bin/ava8.js`, bin name `ava8`
```
ava8 glyphs                                  list the cosmology
ava8 render <file.abc|-> [-o out.svg]        headless standalone SVG via jsdom
ava8 tunebook <file.abc|-> -o <dir>          one SVG per tune of a multi-tune file
ava8 midi   <file.abc|-> [-o out.mid]        ABC -> MIDI
ava8 export <glyph>      [-o out.mid]        glyph melody -> MIDI (prototype exportGlyphAsMidi)
ava8 symphony [--glyphs a,b,c] [--tempo N] [--title T] [-o out.abc]
ava8 serve  [--port 8480] [--data <dir>]     standalone symphony server
ava8 init   [dir]                            write music-data.json (chaosophia parity)
ava8 info   <file.abc>                       parsed headers + validation report
--help / --version
```
Read `stdin` when the file argument is `-`; write stdout when `-o` is absent. Exit non-zero
on validation errors. `chaosophia.js`'s `start`/`build`/`prepare`/`init` verbs are superseded —
`serve` replaces `start` without needing a Next.js build in the consumer's cwd, which is the
whole point of the absorption.

Every display option of `SvgExportOptions` must be **reachable from the command line and
observable in the output**: `--scale`, `--staff-width`, `--responsive` /
`--no-responsive`, `--padding`, `--print`, `--no-standalone`, `--tune-index`,
`--selection-color`, plus `--all-tunes`. In 0.1.0 these parsed into a map no verb read;
the SVG was byte-identical whatever was passed, and nothing said so.

**An unknown flag must be an error.** An ignored flag is worse than a rejected one: the
user believes it took effect and the output never contradicts them.

`ava8 render` on a file holding more than one tune engraves one and reports the
truncation on stderr, because `symphonyToAbc` produces multi-tune ABC as its normal
output.

### Dummy consumer — `packages/ava8/example/`
Proof that an unrelated project can consume this. Must contain:
- `example/vanilla/index.html` — plain ESM page, no framework, renders a score and plays it
- `example/node/compose.mjs` — builds a symphony from a custom `loadMusicData()` cosmology
  (NOT the four Ava8 glyphs) and writes `.abc` + `.mid`, proving the library is not
  hard-wired to Chaosophia
- `example/react/App.tsx` — `<Ava8Provider><AbcPlayer/></Ava8Provider>`

---

## Testing bar

- `ava8-core`: `node --test`, real assertions — MIDI header bytes, `noteToMidiNumber`
  round-trip incl. flats and the throw-on-garbage case, header parse against all four real
  glyph tunes, `tempoName` boundaries (59/60, 75/76, 107/108, 119/120, 167/168, 199/200),
  `nextGlyph` wraparound both directions, `loadMusicData` swap then `resetMusicData`,
  `symphonyToAbc` X: renumbering.
- `ava8-abcjs`: `node --test` + jsdom — `renderScoreToSvgString` emits an `<svg>` containing
  staff paths for a real glyph tune; loader dedupes concurrent calls; player lifecycle driven
  against an injected fake abcjs (`strategy:'inject'`) asserting init→prime→start order and
  that `stop()` clears the end timer.
- `ava8-react`: jsdom + `react-dom/client` — `AbcScore` mounts, renders, and tears down;
  `useAbcPlayer` toggles; unmount destroys the player.
- `ava8`: CLI integration — **every verb** spawned as a real child process, asserting exit
  codes and the bytes that reach stdout and disk; every engraving flag asserted to change
  the output, and an unknown flag asserted to exit non-zero; `serve` boots, `GET
  /api/health` returns ok, `POST` then `GET /api/melodies` round-trips;
  `example/node/compose.mjs` runs green.
- Browser truth pass (driven by the integrator, not the builders): Playwright against
  `example/vanilla/index.html` and against `ava8 serve`'s `GET /` — an `<svg>` with note
  paths in the DOM, a cursor class appearing on the sounding notes, a seek bar advancing,
  and `notesToMidiBytes` returning `MThd` bytes **in the browser**, which is what proves
  the CommonJS dependency no longer breaks the module graph.

### The publish guard

Every package's test suite must fail if its **README** contains a path-traversal
sequence into a system directory.

This is not a security control; the READMEs are prose. Cloudflare's WAF in front of
`registry.npmjs.org` matches such a string in the plaintext publish body and blocks the
request at the edge with a bare `403` and an HTML page — the request never reaches npm,
and nothing in the output names the cause. `@miadi/ava8@0.1.0` never published for
exactly this reason, and it cost two hours to find: bisected unauthenticated PUTs showed
that with the string the answer was Cloudflare's 403 HTML, and with it replaced — same
manifest, same tarball — the answer was npm's own 404 JSON. The tarball is opaque to the
WAF, so the same string in a test file or a spec is harmless; the README is not.

Do not write a test that asserts a function was called with no observable outcome. Assert
bytes, strings, DOM, exit codes.
