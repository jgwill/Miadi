# Migrating the `jgwill/Ava8` app onto `@miadi/ava8`

How the Next.js prototype at `jgwill/Ava8@3cf080a` stops carrying its own `lib/` and
renderer components and consumes the packages instead.

This is the reverse direction of
[`ABSORPTION-CONTRACT.md`](./ABSORPTION-CONTRACT.md): the contract says what the
packages export, this says what each prototype file becomes.

## State of the packages

All four packages are built and tested on this branch: `@miadi/ava8-core` (83
`node --test` assertions), `@miadi/ava8-abcjs` (47), `@miadi/ava8-react` (33) and
`@miadi/ava8` (55). Every step below can be taken today; the markers that
used to flag steps waiting on an unbuilt package are gone.

## Dependency changes

```jsonc
{
  "dependencies": {
    "@miadi/ava8": "^0.1.0",     // brings ava8-core + ava8-abcjs; ./react subpath for components
    "abcjs": "6.6.0",            // now a transitive dependency of @miadi/ava8-abcjs — drop the direct entry
    "midi-writer-js": "…",       // drop — transitive via @miadi/ava8-core
    "@upstash/redis": "…"        // drop — optional, behind upstashStore
  }
}
```

The prototype declared `"abcjs": "latest"` (`package.json:41`), which the lockfile
resolved to **6.6.0** (`pnpm-lock.yaml:1388`), while
`components/abc-notation-renderer.tsx:75` loaded **6.2.2** from jsdelivr. One page could
therefore run two abcjs versions at once. `@miadi/ava8-abcjs` pins one version and every
loader strategy resolves to it.

## File-by-file

| Prototype file | Becomes |
| --- | --- |
| `lib/music-data.ts` | `glyphs()`, `getGlyph()`, `glyphIds()`, `nextGlyph()` from `@miadi/ava8-core` |
| `lib/instruments.ts` | `instruments`, `getInstrumentById()`, `glyphInstrumentSettings()` from `@miadi/ava8-core` |
| `lib/midi-export.ts` | `notesToMidiBytes()` + `instrumentMidiProgram()` from `@miadi/ava8-core`; the two DOM helpers stay in the app |
| `lib/audio-context.ts` | `getAudioContext()`, `unlockAudio()`, `isIOSDevice()` from `@miadi/ava8-abcjs` |
| `lib/config.json` | `ava8Config` from `@miadi/ava8-core` |
| `lib/music-data.json` | `defaultMusicData()` from `@miadi/ava8-core`; app-specific cosmologies go through `loadMusicData()` |
| `lib/gesture-utils.ts` | `getNextGlyph` → core `nextGlyph()`; the touch math stays |
| `components/abc-notation-renderer.tsx` | `<AbcScore>` from `@miadi/ava8/react` |
| `components/music-notation.tsx` | `<AbcScore>` — the same one |
| `components/echo-composer.tsx` | playback half → `useAbcPlayer()`; form/UI half stays |
| `app/api/melodies/route.ts` | thin adapter over `MelodyStore` |
| `types/abcjs.d.ts` | deleted — types ship with `@miadi/ava8-abcjs` |

---

### `lib/music-data.ts` → core glyph accessors

The file exported six parallel `Record<string, …>` maps — `abcNotations` (`:4-9`),
`glyphNotes` (`:12-17`), `glyphDescriptions` (`:20-25`), `glyphColors` (`:28-33`),
`glyphEmojis` (`:36-41`), `glyphNames` (`:44-49`) — each one hard-coded to the four ids
`spiral`, `puzzle`, `feather`, `crystal`, plus `getNextGlyph` (`:52-63`).

```diff
-import { abcNotations, glyphNames, glyphDescriptions } from "@/lib/music-data"
+import { getGlyph, glyphIds, nextGlyph } from '@miadi/ava8-core'

-abcNotations[currentGlyph]
-glyphNames[currentGlyph]
-glyphDescriptions[currentGlyph]
+const glyph = getGlyph(currentGlyph)
+glyph.abcNotation
+glyph.name
+glyph.description
+glyph.emoji
+glyph.color
+glyph.notes
```

One `Ava8Glyph` object replaces six lookups. `getGlyph` on an id absent from the loaded
cosmology throws `UnknownGlyphError` carrying the ids that *are* available, where the
prototype's maps returned `undefined` and the app rendered blank.

`app/page.tsx:291-303` also carried a **third** copy of the note data — a `switch`
returning literal arrays for the four glyphs, duplicating `glyphNotes` and
`lib/music-data.json`. Delete it; use `getGlyph(id).notes`.

### `lib/instruments.ts` → core instrument registry

```diff
-import { instruments, getInstrumentById, getGlyphInstrumentSettings } from "@/lib/instruments"
+import { instruments, getInstrumentById, glyphInstrumentSettings } from '@miadi/ava8-core'
+import type { Ava8Instrument } from '@miadi/ava8-core'
```

- `Instrument` (`:4-24`) → `Ava8Instrument`. The prototype typed `oscillatorType` as the
  DOM lib global `OscillatorType` (`:9`) and `effects.filter.type` as `BiquadFilterType`
  (`:18`), which is why the file could not be imported outside a DOM `lib` setting. Core
  uses `Ava8OscillatorType` and `string`.
- `instruments` (`:27-41`) was an array computed once at module load. Core's `instruments`
  is an ESM live binding reassigned by `loadMusicData()`, so `import { instruments }`
  already points at a swapped registry with no re-import.
- `getInstrumentById` (`:44-46`) keeps its fallback to `instruments[0]`.
- `getGlyphInstrumentSettings` (`:49-73`) → `glyphInstrumentSettings`, including its
  fallback to `{ oscillatorType: 'sine' }` for an unknown glyph. `app/page.tsx:165-176`
  consumes it unchanged.

### `lib/midi-export.ts` → core `notesToMidiBytes`, minus the DOM helpers

Four exports, three destinations:

| Prototype | Destination |
| --- | --- |
| `noteToMidiNumber` (`:5-27`) | core `noteToMidiNumber()` — see *Behaviour changes* |
| `createMidiFile` (`:30-55`) | core `notesToMidiBytes()`, returning `Uint8Array` rather than `Blob` (`:52`) |
| `downloadMidi` (`:58-67`) | stays in the app — it builds an `<a>`, clicks it, revokes the object URL |
| `exportGlyphAsMidi` (`:70-73`) | stays in the app, rewritten over the two above |

```diff
-import { exportGlyphAsMidi } from "@/lib/midi-export"
+import { getGlyph, abcBodyToNotes, notesToMidiBytes, instrumentMidiProgram } from '@miadi/ava8-core'

-exportGlyphAsMidi(glyphNotes, currentGlyph, tempo)
+const bytes = await notesToMidiBytes(getGlyph(currentGlyph).notes, {
+  tempo,
+  program: instrumentMidiProgram(instrumentId),
+})
+downloadMidi(new Blob([bytes], { type: 'audio/midi' }), `ava8-${currentGlyph}-${tempo}bpm`)
```

`app/page.tsx:396` is the only call site. `Blob`, `URL.createObjectURL` and
`document.createElement` are browser concerns and stay on the app side of the boundary.
The prototype's MIDI file carried no program change; passing `program` is new capability,
not a required argument.

**`notesToMidiBytes` is `async` as of core `0.2.0`** — `await` it, or the `Blob` you
hand `downloadMidi` wraps a `Promise` and the downloaded file is unopenable. The call
site must therefore be an `async` handler, which `app/page.tsx:396` already is.

The glyph's `notes` array is one of the two places its melody is written; the other is
`abcNotation`, and they can disagree. `abcBodyToNotes(getGlyph(id).abcNotation)` gives
the same sequence transcribed from the notation, with the tune's real rhythm — pass that
instead of `notes` when the exported MIDI should match the score the reader is looking at.

### `lib/config.json` → core `ava8Config`

```diff
-import config from "@/lib/config.json"
+import { ava8Config as config } from '@miadi/ava8-core'
```

Values are unchanged — `defaults.tempo: 84`, `defaults.instrumentId: 'sine'`,
`audio.tempoLimits {40, 240}`, `ui.mobileBreakpoint: 768`, `fullscreen.overlayDuration: 1500`.
The aliased import means the five call sites (`app/page.tsx:25`,
`components/echo-composer.tsx:15`, `components/glyph-visualizer.tsx:8`,
`components/fullscreen-overlay.tsx:5`, `hooks/use-mobile.tsx:7`) need no other edit.

`config.audio.tempoRanges` had exactly one consumer, `formatTempo` in
`components/echo-composer.tsx:176-185`. Replace that function with core `tempoName(bpm)`
and read `tempoLimits` for the slider bounds — but see *Behaviour changes*, the boundary
moved.

### `lib/music-data.json` → shipped inside core

The file (4 glyphs, 5 instruments, 4 `glyphInstrumentSettings` entries) is copied verbatim
into `@miadi/ava8-core` as `src/data/music-data.json` and is the default cosmology.

```diff
-import musicData from "@/lib/music-data.json"
+import { defaultMusicData, loadMusicData, resetMusicData } from '@miadi/ava8-core'
```

Delete the app copy. If the app later wants its own cosmology, it calls `loadMusicData()`
once at startup rather than editing a JSON file inside a package.

### `lib/audio-context.ts` → `@miadi/ava8-abcjs`

```diff
-import { getAudioContext, initializeAudio, isIOSDevice } from "@/lib/audio-context"
+import { getAudioContext, unlockAudio, isIOSDevice } from '@miadi/ava8'
```

`initializeAudio()` (`:20-55`) is renamed `unlockAudio()`; `getAudioContext()` (`:7-18`)
and `isIOSDevice()` (`:57-62`) keep their names and signatures. Both call sites
(`app/page.tsx:80` inside the `[volume]` effect, `app/page.tsx:337` inside
`handlePlayClick`) change only the identifier. See *Behaviour changes* for what the
rename fixes.

### `lib/gesture-utils.ts` — one export moves, three stay

`getNextGlyph` (`:42-53`) hard-codes `["spiral", "puzzle", "feather", "crystal"]` at line
43, so it silently disagrees with `lib/music-data.ts`'s version the moment the cosmology
changes. Replace with core `nextGlyph(current, direction)`, which reads the loaded
cosmology and keeps the same swipe semantics (`'left'` advances, `'right'` goes back).

`getDistance` (`:4-8`), `getMidpoint` (`:11-16`) and `getSwipeDirection` (`:19-39`)
operate on `Touch` objects. They stay in the app.

---

## The two renderers collapse into one `<AbcScore>`

The prototype rendered ABC in two places with two different loading strategies, two
different option sets, and two different failure behaviours.

| | `abc-notation-renderer.tsx` | `music-notation.tsx` |
| --- | --- | --- |
| Prop | `notation` | `abc` |
| abcjs arrives via | `next/script` → jsdelivr `abcjs@6.2.2` (`:74-79`) | `import("abcjs")` inside the effect (`:15`) |
| Ready signal | `abcjsLoaded` state set by `onLoad` (`:21-26`) | none — the dynamic import's promise |
| Load failure | `onError` → error state → red `<div>` (`:29-33`, `:80`) | unhandled rejection, container stays empty |
| Render failure | `try/catch` → error state (`:65-69`) | no `try/catch` |
| `staffwidth` | `undefined` when responsive, else `740` (`:59`) | `500` always (`:28`) |
| `scale` | prop, default `1` (`:9`, `:58`) | `0.8` hard-coded (`:29`) |
| `clickListener` | empty function, enabling note highlighting (`:60`) | absent — no highlighting |
| Used by | `components/echo-composer.tsx:374` | `app/page.tsx:585` |

Both become:

```diff
-import AbcNotationRenderer from "@/components/abc-notation-renderer"
-import MusicNotation from "@/components/music-notation"
+import { AbcScore } from '@miadi/ava8/react'

-<AbcNotationRenderer notation={notation} />
+<AbcScore abc={notation} responsive scale={1} onError={setError} />

-<MusicNotation abc={abcNotations[currentGlyph]} />
+<AbcScore abc={getGlyph(currentGlyph).abcNotation} responsive scale={0.8} />
```

Delete both files.

**The loading-strategy difference disappears.** It stops being a per-component decision
baked into JSX and becomes an `AbcjsSource` chosen once:

```tsx
<Ava8Provider source={{ strategy: 'module' }}>   {/* or 'global' | 'cdn' | 'inject' */}
```

`{strategy:'module'}` is the default and is what `music-notation.tsx` did.
`{strategy:'cdn', url}` reproduces the `<Script>` path without `next/script`, so the
component is no longer a Next.js component. Concurrent loads share one in-flight promise,
which the prototype could not do — two mounted renderers meant two independent loads of
two different versions.

What the app gains at the same time: `onError` on every render path (the dynamic-import
side had none), `clickListener` defaulting to a no-op so note highlighting works
everywhere (only one of the two enabled it), and the container being cleared before each
draw (`abc-notation-renderer.tsx:41` did this, `music-notation.tsx:17-18` did too, but
neither cleared on unmount).

## `components/echo-composer.tsx` splits in two

The 403-line component is a form and a player wearing one name. The player half leaves.

**Leaves — replaced by `useAbcPlayer(abc, opts)`:**

| Prototype | Lines | Replacement |
| --- | --- | --- |
| `synthRef` | `:39` | held inside the hook |
| `isPlaying` state | `:30` | `UseAbcPlayerResult.isPlaying` |
| `stopAllAudio` | `:93-120` | `stop()` — the defensive teardown is preserved verbatim |
| unmount cleanup effect | `:86-90` | the hook's own teardown, which also runs on `abc` change |
| `togglePlay` | `:188-248` | `toggle()` |
| init → prime → start chain | `:204-236` | the hook's lifecycle, same order |
| end-of-playback `setTimeout` | `:229-235` | tracked and cleared — see *Behaviour changes* |
| `getInstrumentMidiProgram` | `:251-266` | core `instrumentMidiProgram()`, lifted verbatim |
| `formatTempo` | `:176-185` | core `tempoName()` — boundary corrected |

```diff
-const [isPlaying, setIsPlaying] = useState(false)
-const synthRef = useRef<any>(null)
-const stopAllAudio = () => { /* :93-120 */ }
-const togglePlay = () => { /* :188-248 */ }
-const getInstrumentMidiProgram = (id: string) => { /* :251-266 */ }
-const formatTempo = (bpm: number) => { /* :176-185 */ }
+import { useAbcPlayer } from '@miadi/ava8/react'
+import { tempoName } from '@miadi/ava8-core'
+
+const { toggle, isPlaying, error: playError } = useAbcPlayer(notation, { instrumentId, tempo })
```

The Play/Stop `<Button>` at `:351-368` keeps its markup and calls `toggle`.

**Stays — the form and the UI:** `useForm` and the `FormValues` shape (`:17-20`, `:41-52`),
the `T:` extraction effect (`:58-64`), `savedMelodies` fetching (`:67-83`), `onSubmit`
POST (`:123-154`), `handleLoadMelody` (`:157-161`), `sonner` toasts, `copyToClipboard`
(`:269-274`), `resetToDefault` (`:277-281`), and every radix/shadcn element — `Input`,
`Textarea`, `Slider`, `Button`, `InstrumentSelector`, `StatusIndicator`. None of that
belongs in a package.

`instrumentId` and `tempo` state stay in the component; they are form state that happens
to be passed to the hook.

## `app/api/melodies/route.ts` → adapter over `MelodyStore`

The prototype constructed one module-level Redis client from two env vars with an
empty-string fallback (`:5-8`):

```ts
const redis = new Redis({
  url: process.env.MELO_UPSTASH_REDIS_REST_URL || "",
  token: process.env.MELO_UPSTASH_REDIS_REST_TOKEN || "",
})
```

Without both variables every request reached the `catch` and returned **HTTP 500** —
`GET` at `:50-53`, `POST` at `:68-71`. The composer page could not be run at all, not even
read-only, without an Upstash account. `@upstash/redis@1.36.1` was a hard dependency of
the app for that reason.

The route becomes an adapter with no vendor in it:

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { fileStore, memoryStore, upstashStore, type MelodyStore } from '@miadi/ava8/server'

const url = process.env.MELO_UPSTASH_REDIS_REST_URL
const token = process.env.MELO_UPSTASH_REDIS_REST_TOKEN

const store: MelodyStore =
  url && token ? upstashStore({ url, token })
  : process.env.MELO_DATA_DIR ? fileStore(process.env.MELO_DATA_DIR)
  : memoryStore()

export async function GET() {
  return NextResponse.json(await store.list())
}

export async function POST(request: NextRequest) {
  const { name, abc } = await request.json()
  if (!name || !abc) {
    return NextResponse.json({ error: 'Name and ABC notation are required' }, { status: 400 })
  }
  await store.save({ name, abc })
  return NextResponse.json({ success: true, name })
}
```

`MELO_DATA_DIR` is a name the app picks for itself — the package defines no env var of its
own; `fileStore(dir)` takes a path argument and nothing else.

What carries over unchanged: the 400 on a missing `name` or `abc` (`:60-62`), the
`{ success: true, name }` response shape (`:67`), and the array-of-melodies GET body
(`:49`) — `components/echo-composer.tsx:67-83` and `:140-144` keep parsing exactly what
they parse today.

What changes: `seedInitialData` (`:14-30`) leaves the route. Seeding the glyph cosmology
on first `list()` is `memoryStore`/`fileStore` behaviour, so the route no longer imports
`lib/music-data.json` (`:11`) and no longer runs a `redis.keys("melody:*")` scan before
every read (`:35`, `:38`). Missing credentials now degrade to a working local store
instead of a 500.

## `types/abcjs.d.ts` → deleted

The 17-line ambient module declared `renderAbc` with `options?: any` returning `any`, and
a `synth.CreateSynth` class with `init(options: any)`. `@miadi/ava8-abcjs` ships its own
`.d.ts` for the surface it exposes, so the app declares nothing. Delete the file and, if
`types/` is now empty, drop it from `tsconfig.json` `include`.

The typed replacements are `RenderOptions`, `RenderResult`, `AbcjsSource`, `PlayerOptions`
and `Ava8Player` — none of which is `any`.

---

## What stays in the app

Nothing below is a candidate for absorption. It is either a UI-kit choice, a routing
concern, or the app's own identity.

| Stays | Why |
| --- | --- |
| `components/ui/*` — 50 shadcn/radix files | The packages ship no radix and no tailwind. Every package component takes `className`/`style` passthrough so this kit keeps owning the look. |
| `app/layout.tsx`, `app/page.tsx`, `app/composer/page.tsx`, `app/about/page.tsx` | Next.js App Router structure. |
| `app/docs/*` — 8 pages | Prose about *this* application: `abc-notation`, `glyph-visualizer`, `api`, `echo-composer`, `gestures`, `instruments`, `contributing`. |
| `components/glyph-visualizer.tsx` | The animated glyph canvas is the app's visual identity. It reads glyph data from core instead of `lib/music-data.ts`, and nothing else changes. |
| `components/instrument-selector.tsx` | A radix `Select` over `instruments`. The data comes from core; the widget stays. |
| `components/fullscreen-container.tsx`, `fullscreen-overlay.tsx`, `fullscreen-toggle.tsx` | Fullscreen API plus overlay UI. |
| `components/gesture-indicator.tsx`, `glyph-transition.tsx`, `status-indicator.tsx`, `theme-provider.tsx` | App chrome. |
| `hooks/use-swipe.tsx`, `hooks/use-mobile.tsx`, `hooks/use-toast.ts` | Touch, breakpoint and toast plumbing bound to this app's UI kit. |
| `lib/gesture-utils.ts` minus `getNextGlyph` | `Touch`-typed geometry. |
| `lib/utils.ts` | The `cn()` class-name merge — tailwind-specific. |
| The Web Audio oscillator engine, `app/page.tsx:135-232` | `makeDistortionCurve`, the ADSR envelope, the filter/distortion node graph. This is per-note synthesis, distinct from the abcjs soundfont playback the packages provide. It stays until the app chooses one of the two. |
| `styles/`, `tailwind.config.ts`, `postcss.config.mjs`, `components.json` | Styling configuration. |

One deletion inside a file that stays: `app/page.tsx:235-254` defines a local
`noteToFrequency` over a 12-entry lookup table. Core exports `noteToFrequency(note)` with
A4 = 440 over the full MIDI range. Same result for the notes the app uses, and it does not
return `NaN` for the rest.

## Behaviour changes to expect

Three prototype defects are closed on the way in. Each one changes observable behaviour.

### 1. `noteToMidiNumber` throws instead of returning `NaN`

`lib/midi-export.ts:5-27` looked a note up in a 12-entry sharps-only table and did
arithmetic on the result:

```ts
const noteName = note.slice(0, -1)          // :21
const octave = Number.parseInt(note.slice(-1))  // :22
const baseNote = notes[noteName]            // :23  — undefined for anything not in the table
return baseNote + (octave - 4) * 12         // :26  — undefined + number === NaN
```

`"Bb3"` gives `noteName === "Bb"`, which is absent from the table (`:6-19` lists only
naturals and sharps), so `baseNote` is `undefined` and the function returns `NaN`. No
throw, no warning. `createMidiFile:39-44` then wrote that `NaN` straight into
`pitch: [midiNote]`, and the `.mid` file was silently wrong.

The same shape sits in `app/page.tsx:235-254`: `notes[baseNote] * octaveMultiplier` where
`notes[baseNote]` is `undefined` for a flat, yielding `NaN` as an oscillator frequency.

Core `noteToMidiNumber` accepts `#`/`♯`, `b`/`♭`, `x`/`X` (double sharp), repeated
accidentals and negative octaves, and throws `InvalidNoteError` carrying the offending
value for anything it cannot parse or that resolves outside MIDI 0..127.

**What to expect:** a note name the prototype swallowed now surfaces as a thrown error at
the call site. The four shipped glyphs use only naturals in octaves 3-5, so nothing in the
default cosmology changes — but a user-supplied or `loadMusicData()` cosmology containing
`"Bb3"` moves from producing a corrupt MIDI file to producing a message. Wrap
`notesToMidiBytes` in a `try/catch` and route `InvalidNoteError.message` to the existing
`toast.error`.

### 2. The playback end-timer is cleared on stop

`components/echo-composer.tsx:229-235`, inside the `.then()` after `start()`:

```ts
if (visualObj && visualObj.endsAt) {
  const durationInSeconds = visualObj.endsAt
  setTimeout(() => {
    setIsPlaying(false)
  }, durationInSeconds * 1000)
}
```

The handle is discarded. `stopAllAudio` (`:93-120`) stops the synth, stops the
`midiBuffer`, calls `ABCJS.synth.stopAll`, and sets `isPlaying` false (`:119`) — it never
touches that timer, because it has no reference to it. The unmount cleanup (`:86-90`)
calls the same function, so it does not clear it either.

The visible failure is stop-then-play inside one tune's duration: press Stop at 3s into a
20s melody, press Play again, and at t=20s from the *first* start the orphaned callback
fires `setIsPlaying(false)`. The button flips to "Play" while audio is still sounding, and
a subsequent press takes the `else` branch of `togglePlay` (`:189`) and starts a second
overlapping synth. Every start adds another uncleared timer.

Core-side, `Ava8Player.stop()` and `destroy()` track and clear the end timer; `onEnded`
fires once per playback.

**What to expect:** `isPlaying` now tracks the current playback only. Rapid
stop/play cycling stops producing phantom state flips and overlapping audio. The
`useAbcPlayer` teardown also runs on `abc` change, not only on unmount — editing the
notation textarea while a melody plays stops it rather than leaving it running against
stale notes.

### 3. The iOS audio-unlock listeners no longer accumulate

`lib/audio-context.ts:20-55`. When the context is suspended, `initializeAudio` registers
three listeners and removes them from inside the async handler:

```ts
const resumeAudio = async () => {
  await context.resume()          // :36 — the handler yields here
  isAudioInitialized = true       // :37
  document.removeEventListener("touchstart", resumeAudio)  // :40
  document.removeEventListener("touchend", resumeAudio)    // :41
  document.removeEventListener("click", resumeAudio)       // :42
  resolve(true)                   // :44
}
document.addEventListener("touchstart", resumeAudio, { once: true })  // :47
document.addEventListener("touchend", resumeAudio, { once: true })    // :48
document.addEventListener("click", resumeAudio, { once: true })       // :49
```

Three ways this accumulates listeners:

- **Within one gesture.** A tap dispatches `touchstart`, `touchend`, then `click` in
  sequence. `touchstart` runs the handler, which suspends at the `await` on `:36` — the
  removals on `:40-42` have not executed yet. `touchend` and `click` are still registered
  and fire their own handler runs. `resolve` is called up to three times (only the first
  counts) and `context.resume()` is called three times.
- **On a rejection.** `resumeAudio` is `async` with no `try/catch`. If `context.resume()`
  rejects, execution never reaches `:40-42` or `:44`: the remaining listeners stay
  attached, the returned promise never settles, and the rejection surfaces as an unhandled
  one.
- **Per call, which is the leak that shows.** `isAudioInitialized` is set only at `:37`,
  after a successful resume. Every `initializeAudio()` call made while the context is
  still suspended adds three more listeners. The caller at `app/page.tsx:76-119` is an
  effect with `[volume]` in its dependency array (`:119`), so moving the volume slider
  before the first user gesture registers three more listeners per change — and each of
  them will run when that gesture finally arrives.

`unlockAudio()` in `@miadi/ava8-abcjs` resolves once and removes all three listeners
deterministically, whether the resume succeeds or fails, and shares one in-flight
unlock across concurrent calls.

**What to expect:** the first gesture resumes the context once, not once per queued
listener. `unlockAudio()` returns `Promise<boolean>` like `initializeAudio()` did, so
`app/page.tsx:80` and `app/page.tsx:337` need only the rename. A rejected resume now
settles the promise as `false` instead of hanging.

---

## Order of migration

1. **`@miadi/ava8-core` only.** Replace `lib/config.json`, `lib/music-data.json`,
   `lib/music-data.ts`, `lib/instruments.ts`, the `noteToMidiNumber`/`createMidiFile` half
   of `lib/midi-export.ts`, `getNextGlyph` from `lib/gesture-utils.ts`, and the two
   hard-coded copies in `app/page.tsx` (`:235-254`, `:291-303`). Nothing renders
   differently except the tempo label at the range boundaries. Runnable today.
2. **`@miadi/ava8-abcjs`.** Replace `lib/audio-context.ts`.
3. **`@miadi/ava8-react`.** Collapse the two renderers into `<AbcScore>`, split
   `echo-composer.tsx` over `useAbcPlayer`.
4. **`@miadi/ava8/server`.** Rewrite `app/api/melodies/route.ts` over `MelodyStore`, drop
   `@upstash/redis` from `dependencies`.
5. Delete `types/abcjs.d.ts`, `components/abc-notation-renderer.tsx`,
   `components/music-notation.tsx`, `lib/music-data.ts`, `lib/instruments.ts`,
   `lib/audio-context.ts`, `lib/config.json`, `lib/music-data.json`, and the two absorbed
   halves of `lib/midi-export.ts`.

Step 1 is independent of steps 2-4 and can ship on its own.
