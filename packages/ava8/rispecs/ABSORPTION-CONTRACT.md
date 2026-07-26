# Ava8 → `@miadi/ava8*` — Absorption Contract (frozen API surface)

Source prototype: `jgwill/Ava8` @ `3cf080a` (branch `main`), plus the CLI exploration on
`origin/codex/explore-creating-distributable-package-with-cli-2025-06-21-22-18-57` (`bin/chaosophia.js`, `SPECIFICATIONS.md`).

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

Repo conventions to follow (verified against `packages/composition`, `packages/inquiry-weave`,
`packages/tide-contract`): `"type": "module"`, `main`/`types` → `dist`, `exports` map including
`./package.json`, `publishConfig.access: public`, `files`, build via
`../../node_modules/.bin/tsc -p tsconfig.build.json`, tests via `node --test`,
sibling deps as `workspace:*`, a `rispecs/` folder, `repository.directory` set.
Version every new package `0.1.0`.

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
export function notesToMidiBytes(notes: string[], opts?: MidiRenderOptions): Uint8Array
```
Uses `midi-writer-js`. Returns bytes, **not** a `Blob` — `Blob` is a browser concern and
belongs in `ava8-abcjs`/`ava8-react`. The prototype's `downloadMidi` DOM helper does not
belong in core.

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
export interface RenderOptions {
  responsive?: boolean      // default true -> abcjs responsive:'resize'
  scale?: number            // default 1
  staffWidth?: number       // used when responsive === false; default 740
  addClasses?: boolean      // default true
  padding?: { top?: number; right?: number; bottom?: number; left?: number }  // default all 0
  clickListener?: (...args: unknown[]) => void   // default noop — required for note highlighting
  source?: AbcjsSource
}
export interface RenderResult { visualObj: unknown; svg: SVGSVGElement | null; warnings: string[] }
export function renderScore(el: HTMLElement, abc: string, opts?: RenderOptions): Promise<RenderResult>
export function renderScoreToSvgString(abc: string, opts?: RenderOptions & { document?: Document }): Promise<string>
```
`renderScore` clears the container first. `renderScoreToSvgString` must work under
**node + jsdom** — it is what powers `ava8 render`. Keep `jsdom` an optional/peer dep so
browser consumers never pull it.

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
}
export interface Ava8Player {
  play(): Promise<void>
  stop(): void
  destroy(): void
  setTempo(bpm: number): void
  readonly isPlaying: boolean
  readonly durationSeconds: number
}
export function createPlayer(abc: string, opts?: PlayerOptions): Promise<Ava8Player>
export function stopAllAudio(): void
export function abcToMidiBytes(abc: string, opts?: PlayerOptions): Promise<Uint8Array>
```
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
  tempo?: number
  autoPlay?: boolean
  showScore?: boolean
  onEnded?: () => void
  children?: (state: UseAbcPlayerResult) => React.ReactNode   // render-prop for custom transport UI
}
export function AbcPlayer(props: AbcPlayerProps): JSX.Element

export function useAbcScore(ref: React.RefObject<HTMLElement>, abc: string, opts?: RenderOptions):
  { ready: boolean; error: string | null; result: RenderResult | null }

export interface UseAbcPlayerResult {
  play: () => void; stop: () => void; toggle: () => void
  isPlaying: boolean; duration: number; error: string | null; ready: boolean
}
export function useAbcPlayer(abc: string, opts?: PlayerOptions): UseAbcPlayerResult

export function useGlyphs(initial?: string):
  { glyph: Ava8Glyph; glyphId: string; setGlyph: (id: string) => void; next: () => void; prev: () => void; ids: string[] }

export function Ava8Provider(props: { source?: AbcjsSource; soundFontUrl?: string; musicData?: Ava8MusicData; children: React.ReactNode }): JSX.Element
export function useAva8(): { source?: AbcjsSource; soundFontUrl?: string }
```
Every effect must tear down its player on unmount and on `abc` change — the prototype only
tore down on unmount.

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

### CLI — `bin/ava8.js`, bin name `ava8`
```
ava8 glyphs                                  list the cosmology
ava8 render <file.abc|-> [-o out.svg]        headless SVG via jsdom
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
- `ava8`: CLI integration — spawn `bin/ava8.js render` on a temp file and assert SVG on
  stdout; `serve` boots, `GET /api/health` returns ok, `POST` then `GET /api/melodies`
  round-trips; `example/node/compose.mjs` runs green.
- Browser truth pass (driven by the integrator, not the builders): Playwright against
  `example/vanilla/index.html` — an `<svg>` with note paths is present in the DOM.

Do not write a test that asserts a function was called with no observable outcome. Assert
bytes, strings, DOM, exit codes.
