# @miadi/ava8

The Ava8 symphony, absorbed from `jgwill/Ava8@3cf080a` into four packages that can
be taken separately.

## Build status on this branch

All four packages are built and green.

| Package | State on this branch |
| --- | --- |
| `@miadi/ava8-core` | **built** — 83 `node --test` assertions passing |
| `@miadi/ava8-abcjs` | **built** — 47 assertions, `abcjs` pinned exactly `6.6.4` |
| `@miadi/ava8-react` | **built** — 33 assertions under jsdom + `react-dom/client` |
| `@miadi/ava8` (this package) | **built** — 55 assertions: the CLI as a spawned process, the server over real HTTP, the storage layer against a real filesystem, and `example/node/compose.mjs` as a consumer |

Every section below runs today. The frozen API surface each package was built to is
[`rispecs/ABSORPTION-CONTRACT.md`](./rispecs/ABSORPTION-CONTRACT.md); what this package
did with it, and where it went beyond it, is
[`rispecs/ava8-umbrella.spec.md`](./rispecs/ava8-umbrella.spec.md).

Three runnable consumers live in [`example/`](./example/README.md) — a node script that
composes a cosmology which is *not* Chaosophia, a framework-free browser page, and a
React component.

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

## The four-package map

| Package | Runs where | Depends on | Take it when you want |
| --- | --- | --- | --- |
| `@miadi/ava8-core` | node + browser, no DOM, no React | `midi-writer-js` | ABC text model, notes↔MIDI, instruments, tempo, glyph cosmology, symphony composition — with no rendering and no audio |
| `@miadi/ava8-abcjs` | browser + node (jsdom) | `ava8-core`, `abcjs` | score rendering and soundfont playback, driven from your own UI or from none |
| `@miadi/ava8-react` | React 18/19 | `ava8-core`, `ava8-abcjs`, `react` (peer) | components and hooks that already own the render/play lifecycle — no radix, no tailwind |
| `@miadi/ava8` | node + browser | all three | one import for everything, plus the `ava8` CLI and the standalone symphony server |

Rules the split enforces:

- `ava8-core` touches no `window` and no `document`. A test walks the built output and
  fails if a DOM global appears in it.
- `ava8-abcjs` returns bytes and DOM nodes; it never returns React.
- `ava8-react` declares `react`/`react-dom` as **peerDependencies**, so a node-only
  consumer of `@miadi/ava8` never installs React. React lives behind the `./react`
  subpath export.

## Install

```bash
# everything, including the CLI and the server
pnpm add @miadi/ava8

# or take only the layer you need
pnpm add @miadi/ava8-core                 # headless music model
pnpm add @miadi/ava8-abcjs                # + rendering and playback
pnpm add @miadi/ava8-react react react-dom  # + components and hooks
```

Subpath exports of `@miadi/ava8`:

```
"."          -> re-export of ava8-core + ava8-abcjs
"./react"    -> re-export of ava8-react   (keeps React out of node consumers)
"./server"   -> createAva8Server
"./package.json"
```

## Start here

### 1. Node script

Composes a symphony from the loaded cosmology and writes ABC and MIDI to disk. Every
symbol here is exported from the built `@miadi/ava8-core`.

```js
import { writeFile } from 'node:fs/promises'
import {
  buildSymphony, symphonyToAbc, symphonyDurationBeats,
  getGlyph, notesToMidiBytes, instrumentMidiProgram,
  parseAbcHeaders, validateAbc, tempoName,
} from '@miadi/ava8-core'

const symphony = buildSymphony({ title: 'Ava8', tempo: 108 })
const abc = symphonyToAbc(symphony)          // multi-tune ABC, X: renumbered 1..n

symphonyDurationBeats(symphony)              // 29
tempoName(108)                               // 'Moderato'
parseAbcHeaders(abc).title                   // 'Ava8 — The Spiral Awakens'
validateAbc(abc).valid                       // true

const spiral = getGlyph('spiral')
const bytes = notesToMidiBytes(spiral.notes, {
  tempo: 108,
  program: instrumentMidiProgram('triangle'),  // 73, GM Flute
})

await writeFile('ava8.abc', abc)
await writeFile('spiral.mid', bytes)          // Uint8Array, never a Blob
```

Swapping the cosmology is one call — this is what makes the library usable for a
composition that has nothing to do with Chaosophia:

```js
import { loadMusicData, resetMusicData, glyphIds, instruments } from '@miadi/ava8-core'

loadMusicData({ glyphs: { /* your glyphs */ }, instruments: { /* yours */ }, glyphInstrumentSettings: {} })
glyphIds()        // your ids
instruments       // your registry — an ESM live binding, already updated

resetMusicData()  // back to spiral / puzzle / feather / crystal
```

### 2. Vanilla browser page

Plain ESM, no framework. Renders a score into an element and plays it.

```html
<div id="score"></div>
<button id="play">Play</button>

<script type="module">
  import { getGlyph } from '@miadi/ava8'
  import { renderScore, createPlayer, unlockAudio } from '@miadi/ava8'

  const abc = getGlyph('spiral').abcNotation
  await renderScore(document.getElementById('score'), abc, { responsive: true, scale: 1 })

  const player = await createPlayer(abc, { instrumentId: 'triangle', tempo: 108 })
  document.getElementById('play').onclick = async () => {
    await unlockAudio()          // iOS needs a gesture before audio starts
    player.isPlaying ? player.stop() : await player.play()
  }
</script>
```

`renderScore` clears the container before drawing. `createPlayer` returns an
`Ava8Player` with `play()`, `stop()`, `destroy()`, `setTempo(bpm)`, and the readonly
`isPlaying` / `durationSeconds`. `stopAllAudio()` is the process-wide teardown.
`loadAbcjs(source)` / `setDefaultAbcjsSource(source)` choose how abcjs arrives —
`{strategy:'module'}` (default), `{strategy:'global'}`, `{strategy:'cdn', url?}`, or
`{strategy:'inject', abcjs}` for tests and SSR. Concurrent `loadAbcjs()` calls share one
in-flight promise.

This page ships as [`example/vanilla/index.html`](./example/vanilla/index.html). It reaches
the built package through a four-entry **import map** and takes abcjs from the pinned CDN
build, so there is no bundler anywhere. Serve the package directory and open it —
browsers block ES modules on `file://` URLs, and the page says so and falls back to a
CDN-only engraving when you try. [`example/README.md`](./example/README.md) has the commands.

### 3. React app

```tsx
import { Ava8Provider, AbcPlayer, useAbcPlayer, useGlyphs } from '@miadi/ava8/react'
import { getGlyph } from '@miadi/ava8'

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
const { play, stop, toggle, isPlaying, duration, error, ready } = useAbcPlayer(abc, { tempo: 108 })
const { glyph, glyphId, setGlyph, next, prev, ids } = useGlyphs('spiral')
```

`AbcScore` renders without playback; `useAbcScore(ref, abc, opts)` does the same against
an element you own. Component modules ship `"use client"`, so Next.js App Router
consumers import them unchanged. Every effect tears its player down on unmount **and**
on `abc` change.

This component ships as [`example/react/App.tsx`](./example/react/App.tsx).

## CLI

Bin name `ava8`, compiled to `dist/bin.js`.

| Verb | Does |
| --- | --- |
| `ava8 glyphs` | list the cosmology |
| `ava8 render <file.abc\|-> [-o out.svg]` | headless SVG via jsdom |
| `ava8 midi <file.abc\|-> [-o out.mid]` | ABC → MIDI |
| `ava8 export <glyph> [-o out.mid]` | glyph melody → MIDI |
| `ava8 symphony [--glyphs a,b,c] [--tempo N] [--title T] [-o out.abc]` | compose a multi-movement score |
| `ava8 serve [--port 8480] [--data <dir>]` | standalone symphony server |
| `ava8 init [dir] [--force]` | write `music-data.json` (chaosophia parity) |
| `ava8 info <file.abc\|->` | parsed headers + validation report |
| `--help` / `--version` | |

A `-` file argument reads stdin; omitting `-o` writes stdout. Validation errors exit
non-zero with the reason on stderr.

```bash
ava8 glyphs
ava8 render tune.abc -o tune.svg
cat tune.abc | ava8 midi - > tune.mid
ava8 symphony --glyphs spiral,puzzle --tempo 120 --title Probe -o probe.abc
ava8 serve --port 8480 --data ./melodies
```

Two flags reach every verb: `--json` for machine-readable output where it makes sense
(`glyphs`, `info`, `symphony`), and `--music-data <file>` — also honoured as
`MUSIC_DATA_PATH` — to run the whole CLI against a different cosmology. The prototype
set that variable for `next start` alone.

The prototype's exploratory `bin/chaosophia.js` verbs `start`/`build`/`prepare`/`init`
are superseded. `serve` replaces `start` without a Next.js build in the consumer's
working directory — that substitution is the point of the absorption.

## Standalone server

`createAva8Server(opts)`, exported from `@miadi/ava8/server`. Plain node `http`, no
Next.js.

| Route | Response |
| --- | --- |
| `GET /api/melodies` | list, seeding the glyph cosmology on first call |
| `POST /api/melodies` | `{name, abc}` save; 400 when either is missing |
| `GET /api/glyphs` | the cosmology |
| `GET /api/health` | `{ok:true, store:'file'\|'memory'\|'upstash', glyphs:n}` |
| `GET /` | a self-contained player page consuming the bundle over `?abc=` |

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
import { createAva8Server } from '@miadi/ava8/server'

const server = createAva8Server({ dataDir: './melodies' })
await server.listen(8480)
server.storeKind   // 'file'
server.url         // 'http://127.0.0.1:8480'  — loopback, not 0.0.0.0
await server.close()
```

`fileStore` writes one JSON file per melody and never lets a melody name become a path:
the file name is a slug plus a truncated SHA-256 of the original name, so a melody called
`../../etc/passwd` lands inside the data directory like any other. `upstashStore` keeps
the prototype's `melody:<name>` keys, refuses empty credentials at construction, and
imports `@upstash/redis` lazily — absent, it raises `MissingUpstashError` naming the
specifier instead of a blanket 500.

## Absorbed from

Source prototype: `jgwill/Ava8@3cf080a` (branch `main`), plus the CLI exploration on
`origin/codex/explore-creating-distributable-package-with-cli-2025-06-21-22-18-57`
(`bin/chaosophia.js`, `SPECIFICATIONS.md`). The prototype is read only — nothing in
these packages writes back to it.

Rendering existed twice in the prototype and the two copies disagreed:
`components/abc-notation-renderer.tsx` loaded abcjs from a jsdelivr `<Script>` pinned at
`6.2.2`, `components/music-notation.tsx` dynamic-imported the npm module (declared
`"abcjs": "latest"`). The absorption reconciles them into one renderer with a pluggable
loader strategy.

Four defects found in the prototype are closed on the way in: `noteToMidiNumber`
throwing instead of returning `NaN`, the playback end-timer being cleared on stop, the
iOS audio-unlock listeners no longer accumulating, and melody storage no longer
answering a missing credential, a malformed melody and a network outage with the same
HTTP 500.

Moving the `jgwill/Ava8` app itself onto these packages, file by file:
[`rispecs/MIGRATION-from-Ava8-app.md`](./rispecs/MIGRATION-from-Ava8-app.md).

## Documents

| Document | Holds |
| --- | --- |
| [`rispecs/ABSORPTION-CONTRACT.md`](./rispecs/ABSORPTION-CONTRACT.md) | the frozen four-package API surface and the testing bar |
| [`rispecs/ava8-umbrella.spec.md`](./rispecs/ava8-umbrella.spec.md) | why this package exists: the distribution the prototype had no way to offer |
| [`rispecs/MIGRATION-from-Ava8-app.md`](./rispecs/MIGRATION-from-Ava8-app.md) | prototype file → replacement import, one row per file |
| [`example/README.md`](./example/README.md) | how to run the three consumers |
| [`../ava8-core/README.md`](../ava8-core/README.md) | the headless music layer |
| [`../ava8-abcjs/README.md`](../ava8-abcjs/README.md) | the abcjs binding |
| [`../ava8-react/README.md`](../ava8-react/README.md) | the React components and hooks |

## License

MIT for the packaging. The prototype's own content is CC BY-NC 4.0, authored by
Guillaume Descoteaux-Isabelle, with contributions from Gérico Tremblay.
