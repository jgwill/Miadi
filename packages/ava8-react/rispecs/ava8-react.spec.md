# RISE Spec: Ava8's React layer → `@miadi/ava8-react`

Governing contract: `packages/ava8/rispecs/ABSORPTION-CONTRACT.md` (frozen API surface).
Source prototype: `jgwill/Ava8@3cf080a`, branch `main` — read only.

Status: **implemented in v0.1.0, revised in v0.2.0, republished at v0.3.0** —
every name the contract freezes for `@miadi/ava8-react` is reachable from the
package root, `tsc --strict` is clean, and 71 `node --test` cases pass under
jsdom + `react-dom/client`.

**Why 0.3.0 carries no source change.** `0.3.0` added time to the two layers
below this one — `noteTimeline` in core, `renderScoreFrameToSvgString` and
`scoreTimings` in the abcjs binding. Nothing here needed to change: the cursor
this package draws is already driven by live playback, and `AbcPlayer`'s render
prop already hands a consumer the whole `UseAbcPlayerResult`.

It is republished anyway, because `workspace:*` resolves to an **exact** version
at publish time. Left at `0.2.0`, this package would pin `@miadi/ava8-core@0.2.0`
while its siblings pinned `0.3.0`, and a consumer installing `@miadi/ava8` would
receive two copies of core in one tree. Two module instances is not a duplication
of bytes; it is a duplication of *state* — `loadMusicData()` applied to one is
invisible to the other, so a cosmology swap would take effect in the CLI and not
in the component, silently. The version bump is what keeps the cosmology single.

---

## Reverse Engineering (current reality of the prototype's React layer)

Ava8 is a working React application. It engraves ABC notation, it plays it, and
it walks a cosmology of four glyphs by swipe. Every one of those behaviours is
correct in the browser. What follows is where each of them sits, and what that
placement costs a consumer who wants the behaviour without the application.

### Rendering exists twice, and the two copies disagree

`components/abc-notation-renderer.tsx` (84 lines) loads abcjs through
`next/script` from a jsdelivr URL pinned to `6.2.2`, waits for `onLoad` to flip a
`useState`, then reads `(window as any).ABCJS` inside a `useEffect`. It accepts
`responsive`, `scale` and `onError`. It renders an inline
`<div className="text-red-500 text-sm mt-2">` on failure.

`components/music-notation.tsx` (37 lines) dynamic-imports `abcjs` inside a
`useEffect`. It accepts only `abc`. `responsive: "resize"`, `staffwidth: 500` and
`scale: 0.8` are hard-coded. There is no error path at all: a rejected import
resolves into nothing and the container stays empty forever, with no signal to
the component, the user, or a log.

Both wrap their output in the identical string
`className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"`. Both clear the
container with `innerHTML = ""` at the *start* of the effect and neither returns a
cleanup function. That placement has a consequence: the previous tune stays on
screen from the moment `abc` changes until the moment the next render succeeds —
and if it never succeeds, forever. A component that fails to render its new input
displays its old input, indefinitely, with no state saying so.

These two files are the same idea written twice by the same hand, and neither
knows about the other. `echo-composer.tsx:374` imports the first;
`music-notation.tsx` is imported elsewhere. A page mounting both downloads two
abcjs builds four years apart.

### Playback is fused into a 403-line form component

`components/echo-composer.tsx` is a form. It has a `react-hook-form` instance, a
`sonner` toaster, four `lucide-react` icons, an `Input`, a `Textarea`, a `Slider`,
three `Button`s and an `InstrumentSelector` from `@/components/ui/`, a
melody-fetch `useEffect` against `/api/melodies`, a title-extraction `useEffect`
over a regex, a clipboard handler and a reset handler.

Inside that file, and reachable no other way, is the entire synth lifecycle:

- `synthRef` (line 39) — the only handle on a sounding tune;
- `stopAllAudio` (lines 93-120) — the guarded teardown, put there by
  `f75b0e1 fix: properly stop audio playback in Echo Composer`;
- `togglePlay` (lines 187-248) — `new abcjs.synth.CreateSynth()`,
  `renderAbc("*", notation)[0]`, then `init → prime → start` with a soundfont URL
  hard-coded at line 215 and a MIDI program from a local `switch` at lines 251-266.

Three defects follow from that placement, and none of them can be fixed at a call
site because there is no call site — there is only the component.

**Teardown is registered for unmount only.** Lines 86-90:

```js
useEffect(() => {
  return () => { stopAllAudio() }
}, [])
```

The dependency array is empty, so the cleanup runs once, at unmount. Nothing is
keyed on the tune. Edit the notation while a melody is playing and the old synth
keeps sounding; press play and a second synth starts over the first. The
component's own `togglePlay` calls `stopAllAudio()` before starting (line 201), so
the bug is invisible along the button path and appears only along the path where
the *input* changes — which is the path a library consumer takes.

**The end timer is never held** (lines 229-235). `setTimeout(endsAt * 1000)`
discards its handle on the line that creates it, so a stop-then-play leaves a
stale timer that flips `isPlaying` false mid-tune. (Closed one layer down, in
`@miadi/ava8-abcjs`.)

**`setIsPlaying` can land after unmount.** The `.then()` chain at lines 220-241
holds no cancellation flag; unmounting between `prime()` and `start()` resolves
into a `setState` on a component that no longer exists.

### Glyph advance is forked three ways

The same eight lines of logic exist three times:

1. `lib/music-data.ts:52-63` — `getNextGlyph(current, direction)`, walking
   `Object.keys(glyphs)`, so it follows the data;
2. `lib/gesture-utils.ts:42-53` — a **second** `getNextGlyph` whose glyph list is
   the array literal `["spiral", "puzzle", "feather", "crystal"]`, so it follows
   nothing;
3. `app/page.tsx` — which imports the second one.

The application's swipe therefore advances through a hard-coded list while the
rest of the app reads a JSON file. A `music-data.json` carrying five glyphs would
render five glyphs and swipe through four. The two implementations are not
redundant; they are two answers to one question, and the app ships the wrong one.

### Nothing here can leave this application

Every capability above needs `next/script`, `@/components/ui/*`, `sonner`,
`lucide-react`, `react-hook-form`, a Tailwind stylesheet, and a `/api/melodies`
route to exist. A composer with a React app of their own — a film-score tool, a
lesson player, a lullaby book — cannot take the engraving without taking the
application. There is also no test: not one of these components can be mounted
without a browser and the whole UI kit, so none of the three defects above is
observable to CI.

---

## Intent

The React knowledge in Ava8 is the *lifecycle*: when to engrave, when to tear
down, when to build a synth and when to destroy it, how a glyph cursor moves.
That knowledge is worth extracting. The shadcn kit, the Tailwind classes, the
toaster, the icons and the form are the packaging it arrived in.

The intent has four parts:

1. **A component that drops into any React app.** Not "any Next.js app" — any
   React app: Vite, CRA, Remix, Astro islands, a Storybook. That means peer
   dependencies, `"use client"` for the App Router, and no import of anything the
   host has not chosen.
2. **The host owns every pixel.** A library that ships class names has decided the
   consumer's design system for them. `className` and `style` in, no CSS out.
3. **A lifecycle with a handle on everything it starts.** Whatever is created for a
   tune is destroyed when that tune changes — not only when the component
   unmounts.
4. **One glyph advance, reading through core.** Not a fourth copy.

---

## Desired State

`@miadi/ava8-react` is a React 18/19 package that:

- exports `AbcScore`, `AbcPlayer`, `useAbcScore`, `useAbcPlayer`, `useAbcCursor`,
  `useAbcExport`, `useGlyphs`, `Ava8Provider`, `useAva8` and
  `defaultCursorClassName` — and nothing else at runtime;
- declares `react` and `react-dom` as peer dependencies and imports exactly four
  specifiers in its build: `react`, `react/jsx-runtime`, `@miadi/ava8-abcjs`,
  `@miadi/ava8-core`;
- opens every emitted module with `"use client"`;
- gives every component `className` and `style` passthrough and ships no
  stylesheet, no class name, and no UI-kit dependency;
- destroys its player and clears its container **on `abc` change as well as on
  unmount**, in the effect cleanup React runs *before* the next effect — so the
  old synth is provably dead before the new one exists;
- never sets state after unmount: async work carries a cancellation flag, and a
  liveness ref is cleared by an effect registered before the effects that read it;
- compares options by meaning rather than identity, so the object literals a JSX
  consumer really writes do not re-engrave a score or rebuild a synth on every
  keystroke;
- routes callbacks (`onError`, `onEnded`, `onRendered`, `clickListener`) through
  latest-value refs, so a callback changing identity never destroys a playing
  tune;
- reads glyphs through core's `glyphs()` / `getGlyph()` / `glyphIds()` /
  `nextGlyph()` accessors on every render, so a `loadMusicData()` cosmology swap —
  including one with a different glyph count and no Ava8 glyph in it — is
  reflected;
- engraves the tune **once** per `<AbcPlayer>` and hands that engraving to the
  synth, so playback events address the score on the page and a cursor can be
  drawn on it — rather than engraving a second, detached copy nobody can see;
- gives abcjs an inner element of its own, because abcjs writes the `class` and
  `style` of whatever it paints into, and releases that element's attributes as
  well as its children on teardown;
- forwards the whole of `RenderOptions` rather than a named subset, so an option
  a consumer passes is never accepted and then dropped;
- surfaces a render failure through `onError`, a `data-ava8-status="error"`
  attribute and an optional `renderError` node, with abcjs's parse `warnings` and
  core's structural `validation` reported apart, rather than throwing into the
  host's React tree;
- mirrors the names of the layer below wherever the same thing is named twice
  (`durationSeconds`, `currentMs`, `volume`, `seek`, `pause`, `resume`);
- hands `AbcPlayer`'s `children` render prop the whole `UseAbcPlayerResult`, and
  falls back to a single unstyled semantic `<button>` when there is none.

---

## Structural Tension

The tension this extraction resolves runs between two states, both fully
described above.

**Current reality:** working React lifecycle knowledge, written twice for
rendering and disagreeing with itself, fused into a 403-line form for playback,
forked three ways for glyph advance, styled with one app's Tailwind classes,
reachable only by mounting the whole UI kit, and therefore untestable — so the
unmount-only teardown, the discarded timer handle and the unguarded `setState`
are all invisible to CI.

**Desired state:** the same lifecycle as a library — one score component, one
playback hook, one glyph cursor calling core, peer-dependency React, no CSS, and
a teardown keyed on the input rather than on the component's death.

The structure that resolves this tension is the *seam between lifecycle and
presentation*. Once the transport is a render prop and the container takes a
`className`, there is nothing left in these components for a UI kit to supply —
and the moment that is true, they can be mounted in a bare jsdom with
`react-dom/client` and no stylesheet. That is what makes the three defects
observable: a test can now play a tune, change the `abc` prop, and read whether
the first synth is still running.

The advancing order is visible: **presentation left the components → the
components became mountable in jsdom → the lifecycle became observable → the
teardown-on-change, the cancellation flags and the meaning-based option
comparison became testable → the tests that hold them closed became possible.**
Each step made the next one available. None of them is a repair to a previous
step.

The tests are the resolution's load-bearing part. The fake abcjs they drive
through `strategy:'inject'` paints real SVG into the real container and keeps a
real `running` flag per synth, so the assertions read engraved noteheads (seven
for `C2E2G2c2|G2E2C4|`, eight for `D2F2A2d2|F2d2A2F2|`) and a `sounding()` count
across the whole module. Changing the tune mid-playback asserts an *index
ordering* — the old synth's `stop` must appear before the new tune's `renderAbc` —
because "both ended up in the right state" would also be true of an
implementation that built the new player first and tore the old one down after,
which is the implementation that leaves two synths audible for a beat.

The glyph test swaps to a three-glyph cosmology named `ebb` / `slack` / `flood`
and walks the ring in both directions. If a fourth copy of glyph-advance had been
written here, that test would still pass against the Ava8 four — and fail against
these three. That is precisely what it is for.
