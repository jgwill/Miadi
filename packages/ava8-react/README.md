# @miadi/ava8-react

React components and hooks for ABC notation — engraving, playback, and a glyph
cursor — with **no CSS and no UI-kit dependency**.

`<AbcScore>` renders a tune. `<AbcPlayer>` renders it and plays it. `useAbcScore`,
`useAbcPlayer` and `useGlyphs` are the same capabilities without any markup at
all, for when you want to build the component yourself.

Everything musical lives one and two layers down:
[`@miadi/ava8-abcjs`](../ava8-abcjs) owns the abcjs binding (one renderer, one
playback lifecycle, a pluggable loader), and [`@miadi/ava8-core`](../ava8-core)
owns the ABC text model, notes↔MIDI, the instrument registry and the swappable
glyph cosmology. This package restates none of them — it is the React lifecycle
around them.

## Install

```bash
pnpm add @miadi/ava8-react
```

### `react` and `react-dom` are peer dependencies

```json
"peerDependencies": {
  "react": ">=18",
  "react-dom": ">=18"
}
```

They are **not** dependencies and never will be: two copies of React in one tree
is a broken hooks dispatcher, and the version is the host app's decision. Install
React yourself; this package uses the one you already have. It is tested against
React 19 and uses no API newer than React 18.

`@miadi/ava8-abcjs` and `@miadi/ava8-core` come along as ordinary dependencies —
you do not install `abcjs` yourself.

## This package ships no CSS and no UI kit

There is no `styles.css` in the published files, no `import './x.css'` anywhere
in the build, and no class name is ever written by this package. The build
imports exactly four things: `react`, `react/jsx-runtime`, `@miadi/ava8-abcjs`
and `@miadi/ava8-core` — a test asserts that list, so it cannot drift.

Concretely, this package will never pull in `next/*`, `@radix-ui/*`, `tailwindcss`,
`lucide-react`, `sonner`, `react-hook-form`, or anything from a `components/ui/`
folder. The prototype's renderers both hard-coded
`className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"`, which is one
Tailwind app's opinion compiled into a library. Here every component takes
`className` and `style`, and that is the whole styling story.

Two data attributes are the only thing on the DOM you did not put there — they
exist so a host stylesheet can target state without a class-name contract:

| attribute | on | values |
| --- | --- | --- |
| `data-ava8-score` | the score container | always present, empty |
| `data-ava8-status` | the score container | `pending` \| `ready` \| `error` |
| `data-ava8-player` | the player wrapper | always present, empty |
| `data-ava8-playing` | the player wrapper | empty while sounding, absent otherwise |

## Every module is a client module

Every emitted file opens with `"use client"`, so a Next.js App Router consumer
imports these components from a Server Component with no wrapper of their own.
Nothing here touches `window` or `document` at module scope, so an SSR pass that
imports the package does not throw — it simply renders the empty container and
engraves after hydration.

## `<AbcScore>`

```tsx
import { AbcScore } from '@miadi/ava8-react'

<AbcScore
  abc={"X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|"}
  className="my-score"
  responsive
  scale={1}
  onRendered={(result) => console.log(result.svg)}
  onError={(message) => setBanner(message)}
/>
```

`AbcScoreProps` extends `RenderOptions` from `@miadi/ava8-abcjs`
(`responsive`, `scale`, `staffWidth`, `addClasses`, `padding`, `clickListener`,
`source`) and adds `abc`, `className`, `style`, `onError`, `onRendered`.

- **A failed engraving never throws into your tree.** It sets
  `data-ava8-status="error"` and calls `onError` with the message.
- **Changing `abc` tears the previous engraving down first**, so a slow or failing
  re-render can never leave the old tune on screen.
- Option objects are compared by *meaning*, not identity: `padding={{ top: 0 }}`
  written inline is a new object every render and does **not** cause a re-engrave.
- The container's children belong to abcjs. Never render React children into it.

## `<AbcPlayer>`

With no `children`, you get one unstyled, semantic `<button>` — no class names,
no icon library:

```tsx
import { AbcPlayer } from '@miadi/ava8-react'

<AbcPlayer abc={tune} instrumentId="triangle" tempo={96} autoPlay={false} />
```

With `children`, it is a render prop over the whole player state, so the transport
is yours:

```tsx
<AbcPlayer abc={tune} instrumentId="sine" tempo={84} showScore>
  {({ isPlaying, toggle, ready, duration, error }) => (
    <MyTransport
      label={isPlaying ? 'Stop' : 'Play'}
      onPress={toggle}
      disabled={!ready}
      seconds={duration}
      error={error}
    />
  )}
</AbcPlayer>
```

`AbcPlayerProps` extends `AbcScoreProps` and adds `instrumentId`, `tempo`,
`soundFontUrl`, `autoPlay`, `showScore`, `onEnded`, `children`.
`className`/`style` dress the wrapper; the nested score is an implementation
detail of the component.

## `useAbcPlayer`

The playback half of the prototype's `EchoComposer`, with none of its form:

```tsx
import { useAbcPlayer } from '@miadi/ava8-react'

function Transport({ abc }: { abc: string }) {
  const { play, stop, toggle, isPlaying, duration, ready, error } =
    useAbcPlayer(abc, { instrumentId: 'triangle', tempo: 96, onEnded: () => log('done') })

  return (
    <button onClick={toggle} disabled={!ready}>
      {isPlaying ? `Stop (${duration}s)` : 'Play'}{error}
    </button>
  )
}
```

- **The player is destroyed on `abc` change, not only on unmount.** Change the tune
  while it is sounding and the old synth is stopped and destroyed *before* the new
  one is built.
- `play()` pressed before the soundfont finishes loading is remembered, not
  dropped.
- No state is set after unmount: an internal liveness flag is cleared by an effect
  that is registered first, so it is already false by the time the player's own
  cleanup runs.
- Callback props (`onEnded`, `onError`) never take part in a dependency array — a
  callback changing identity must not destroy a playing tune.

## `useAbcScore`

For when you own the container:

```tsx
import { useRef } from 'react'
import { useAbcScore } from '@miadi/ava8-react'

function Score({ abc }: { abc: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { ready, error, result } = useAbcScore(ref, abc, { responsive: true })
  return <figure ref={ref} aria-busy={!ready} data-error={error ?? undefined} />
}
```

## `useGlyphs`

One glyph cursor, reading through `@miadi/ava8-core`'s accessors:

```tsx
import { useGlyphs, AbcPlayer } from '@miadi/ava8-react'

function Journey() {
  const { glyph, glyphId, ids, next, prev, setGlyph } = useGlyphs()
  return (
    <>
      <h2>{glyph.emoji} {glyph.name}</h2>
      <AbcPlayer abc={glyph.abcNotation} />
      <button onClick={prev}>◀</button>
      <button onClick={next}>▶</button>
      {ids.map((id) => <button key={id} onClick={() => setGlyph(id)}>{id}</button>)}
    </>
  )
}
```

`next()` advances and wraps; `prev()` retreats and wraps. The direction words come
from the prototype's swipe semantics: `next()` is core's `nextGlyph(id, 'left')`,
a right-to-left swipe.

The ids are re-read from core on every render, so a `loadMusicData()` cosmology
swap is reflected on the next render — including a swap to a cosmology with a
different number of glyphs and no Ava8 glyph in it. If the current glyph is not in
the new cosmology, the cursor resolves to its first glyph. `ids` keeps its
identity while the cosmology does not change, so it is safe in a dependency array.

A cosmology with no glyphs at all has no honest `Ava8Glyph` to return, so core's
`UnknownGlyphError` surfaces.

## `Ava8Provider` / `useAva8`

One seat for the three decisions the prototype hard-coded in three different
files:

```tsx
import { Ava8Provider } from '@miadi/ava8-react'
import myCosmology from './my-cosmology.json'

<Ava8Provider
  source={{ strategy: 'cdn' }}
  soundFontUrl="https://my.cdn/soundfonts/"
  musicData={myCosmology}
>
  <App />
</Ava8Provider>
```

- `source` — where abcjs comes from, for every descendant that does not name its
  own. A prop always beats the provider.
- `soundFontUrl` — the default soundfont for descendant players.
- `musicData` — swaps the glyph cosmology by calling core's `loadMusicData()`
  **during render**, before children render, so a child's first `useGlyphs()` pass
  already sees the new cosmology instead of flashing the built-in one. On unmount
  the shipped cosmology is restored via `resetMusicData()`.

`useAva8()` returns `{ source?, soundFontUrl? }`, and outside a provider it
returns an empty object rather than throwing.

## Testing without a network

Every hook and component accepts an abcjs `source`. `strategy: 'inject'` hands the
library your own abcjs, which is how this package's own 33 tests run under jsdom
with no network and no real synth:

```js
const fake = { renderAbc: (el, abc, params) => [/* visualObj */], synth: { CreateSynth } }
render(<AbcScore abc={tune} source={{ strategy: 'inject', abcjs: fake }} />)
```

---

## Absorbed from

Prototype: **`jgwill/Ava8@3cf080a`** (branch `main`), read only. Nothing in that
repository was modified.

| This package | Came from | What changed |
| --- | --- | --- |
| `AbcScore` | `components/abc-notation-renderer.tsx` (84 lines, variant A) and `components/music-notation.tsx` (37 lines, variant B) | Two components that rendered the same thing and disagreed became one. Variant A's `next/script` CDN load and variant B's `import("abcjs")` became the `source` prop over `@miadi/ava8-abcjs`'s loader. |
| `AbcScore` teardown | `abc-notation-renderer.tsx:36-70`, `music-notation.tsx:12-34` | Both cleared the container at the *start* of the next render (`innerHTML = ""` inside the effect) and neither had a cleanup function. Teardown now happens in the effect cleanup — on `abc` change as well as unmount. |
| `AbcScore` error path | `abc-notation-renderer.tsx:29-33, 65-69, 80` | Variant A's `onError` prop survives; its inline `<div className="text-red-500">` does not. Variant B had no error path at all — a rejected import left the container silently empty. |
| container styling | `abc-notation-renderer.tsx:81`, `music-notation.tsx:36` | `className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"` was hard-coded in both. Now `className`/`style` passthrough, and the package ships no CSS. |
| `useAbcPlayer` | `components/echo-composer.tsx:29-56` (synth ref + state), `86-120` (`stopAllAudio` + unmount cleanup), `187-248` (`togglePlay`) | The playback half of a 403-line form. The form half — `react-hook-form`, `sonner` toasts, `lucide-react` icons, `@/components/ui/*`, the melody-fetch `useEffect` and the tempo slider — stayed in the app, where it belongs. |
| player teardown on tune change | `echo-composer.tsx:86-90` | The prototype's cleanup was `useEffect(() => () => stopAllAudio(), [])` — **unmount only**. Changing the tune mid-playback left the old synth sounding. Now the player is destroyed in the effect cleanup keyed on the tune. |
| the defensive stop sequence | `echo-composer.tsx:93-120` | Preserved verbatim in `@miadi/ava8-abcjs` (`synth.stop`, `synth.midiBuffer.stop`, `ABCJS.synth.stopAll`, each in its own `try`/`catch`) — it is the residue of `f75b0e1 fix: properly stop audio playback in Echo Composer`. |
| the end timer | `echo-composer.tsx:229-235` | `setTimeout(endsAt * 1000)` whose handle was discarded on the line that created it. Fixed one layer down: the timer is held and cleared in `stop()`/`destroy()`. |
| `AbcPlayer` transport | `echo-composer.tsx:351-368` | A `@/components/ui/button` with two `lucide-react` icons and a `bg-red-600 hover:bg-red-700` conditional became a render prop, falling back to one bare `<button>`. |
| instrument → MIDI program | `echo-composer.tsx:251-266` | Lifted to `@miadi/ava8-core`'s `instrumentMidiProgram` — it was data trapped inside a React component. Reached here through `PlayerOptions.instrumentId`. |
| soundfont URL | `echo-composer.tsx:215` | Hard-coded inside a click handler. Now `Ava8Provider`'s `soundFontUrl`, `AbcPlayer`'s prop, or the default in `@miadi/ava8-abcjs`. |
| `useGlyphs` | `lib/music-data.ts:52-63` (`getNextGlyph`), `lib/gesture-utils.ts:42-53` (a **second** `getNextGlyph` with `["spiral","puzzle","feather","crystal"]` hard-coded), and `app/page.tsx` importing the hard-coded one | Three forks of one idea, one of which a `music-data.json` swap could not reach. This hook adds no fourth copy: it calls core's `nextGlyph()`. |
| swipe semantics | `hooks/use-swipe.tsx`, `lib/gesture-utils.ts:19-39` | Gesture detection stays in the app — it is input handling, not music. `useGlyphs` keeps the vocabulary it fed: `next()` is a right-to-left swipe. |
| `Ava8Provider` | nothing — new | The prototype had no seat for these decisions: the loader was hard-coded in two components, the soundfont in a click handler, and the cosmology in a module-level import. |

### Deviations from the frozen contract

Two, both additive, both documented at their definition:

1. `useAbcScore(ref, …)` takes `RefObject<HTMLElement | null>` where the contract
   writes `RefObject<HTMLElement>`. Under `@types/react` 19, `RefObject<T>` is
   `{ current: T }`, so the bare form would reject the
   `useRef<HTMLDivElement>(null)` every consumer actually writes.
2. `AbcPlayerProps` adds an optional `soundFontUrl`. Without it, changing the
   soundfont for a single player would mean wrapping it in its own
   `Ava8Provider`.

## Tests

```bash
npm test    # builds, then runs node --test over test/*.test.mjs
```

33 cases under jsdom + `react-dom/client` + `act`, driving a fake abcjs through
`strategy:'inject'`. The fake paints real SVG and keeps real synth state, so the
assertions are about engraved DOM and about whether anything is still sounding —
never about whether a function was called.
