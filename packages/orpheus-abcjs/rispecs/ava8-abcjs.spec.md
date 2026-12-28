# RISE Spec: Ava8's abcjs knowledge → `@miadi/ava8-abcjs`

Governing contract: `packages/ava8/rispecs/ABSORPTION-CONTRACT.md` (frozen API surface).
Source prototype: `jgwill/Ava8@3cf080a`, branch `main` — read only.

Status: **implemented in v0.1.0, revised in v0.2.0** — every name the contract
freezes for `@miadi/ava8-abcjs` is reachable from the package root,
`tsc --strict` is clean, and 73 `node --test` cases pass. The v0.2.0 revision is
recorded at the end of this document: it closes the display defects the first
implementation shipped, none of which the contract had named.

---

## Reverse Engineering (current reality of the prototype's abcjs layer)

Ava8 knows how to engrave and play ABC notation. That knowledge is correct and it
works in the browser. What follows is where it sits, and what that placement
costs.

### The same feature, written twice, disagreeing

Two components render a score.

`components/abc-notation-renderer.tsx` (**variant A**, 84 lines) loads abcjs
through `next/script` from `https://cdn.jsdelivr.net/npm/abcjs@6.2.2/dist/abcjs-basic-min.js`,
waits for `onLoad` to flip a `useState`, then reads `(window as any).ABCJS` inside
a `useEffect`. It takes `responsive` and `scale` as props, sets all four paddings
to `0`, sets `staffwidth` to `740` when not responsive, and passes an empty
`clickListener` with the comment *"Add empty click listener to enable note
highlighting"*. Failures reach a caller through an `onError` prop and an inline
red message.

`components/music-notation.tsx` (**variant B**, 37 lines) dynamic-imports
`abcjs` inside a `useEffect`. It takes only `abc`. `responsive: "resize"` is
hard-coded, `staffwidth` is hard-coded to `500`, `scale` to `0.8`, and there is
no `clickListener` at all. There is no error path: if abcjs throws, the promise
rejects into nothing and the container stays empty.

Both clear the container with `innerHTML = ""`. Both wrap their output in the
same `className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"`. They are
the same idea, forked twice, and neither knows about the other.

### Three declarations of one dependency

- `package.json:41` — `"abcjs": "latest"`
- `pnpm-lock.yaml:1388` — `latest` resolved to `6.6.0`
- `components/abc-notation-renderer.tsx:75` — the CDN tag says `6.2.2`

A page that mounts both components downloads two abcjs builds, four years apart,
and runs whichever the call site reached for. Nothing in the codebase records
that this is happening.

### Playback lives inside a form component

`components/echo-composer.tsx` is a 403-line React form. Somewhere inside it, at
lines 187-248, is the entire synth lifecycle: read `window.ABCJS`, construct
`new abcjs.synth.CreateSynth()`, `renderAbc("*", notation)[0]` to get a
`visualObj`, then `init → prime → start` with a hard-coded FluidR3_GM soundfont
URL (line 215), a program number from a local `switch` (lines 251-266), and a qpm
from component state. It is reachable only by mounting the component, only in a
browser, only with `react-hook-form` and `sonner` present. Nothing else in the
repository — no CLI, no script, no test — can play a tune.

Two defects follow from that placement.

**The end timer is never held.** Lines 229-235:

```js
if (visualObj && visualObj.endsAt) {
  const durationInSeconds = visualObj.endsAt
  setTimeout(() => { setIsPlaying(false) }, durationInSeconds * 1000)
}
```

Stop a tune three seconds in and press play again: the first timer is still
alive. It fires at its original mark and flips `isPlaying` false while the second
run is audibly still playing. The transport button then shows "play" over a
sounding tune. Because the handle is discarded on the line it is created, no
amount of care at the call site can prevent this.

The same lines carry a second, quieter defect: `visualObj.endsAt` does not exist
in abcjs 6.6. Under the lockfile's own resolution the guard is always false and
the timer is never scheduled at all — `isPlaying` stays true forever. The two
abcjs versions in the app disagree even about whether this code runs.

**Teardown is guarded, and for good reason.** `stopAllAudio` (lines 93-120) calls
`synth.stop()`, `synth.midiBuffer.stop()` and `ABCJS.synth.stopAll()`, each
behind an existence check, across two `try`/`catch` blocks. Commit
`f75b0e1 fix: properly stop audio playback in Echo Composer` put it there. In
abcjs 6.6 neither `midiBuffer` nor `synth.stopAll` exists — the guards are the
only reason the function does not throw.

### The audio unlock leaks its listeners

`lib/audio-context.ts:20-55` registers three `{ once: true }` listeners —
`touchstart`, `touchend`, `click` — and removes them from *inside* an async
handler. Whichever event arrives first awaits `context.resume()`, then removes
all three and resolves. But `{ once: true }` already consumed the one that fired;
the removals that matter are for the two that did not. Because the removal
happens after an `await`, a second gesture landing in that window runs the
handler again. In practice the surviving listeners fire on the next unrelated
tap, resume an already-running context, and resolve a promise nobody holds.

### Nothing runs outside a browser

Every path above needs `window` at module scope or inside an effect. There is no
way to obtain an SVG from ABC text in node, no way to obtain MIDI bytes from ABC
text at all (`lib/midi-export.ts` starts from a note array and returns a `Blob`),
and no way to test any of it without mounting React.

---

## Intent

The abcjs knowledge is the asset. Next.js, React, the shadcn kit and the
Chaosophia cosmology are the packaging it arrived in. A composer working on any
piece — a film score, a lullaby, a symphony that has never heard of glyphs —
should be able to take the engraving and the playback without inheriting a
Next.js application.

That intent has three parts:

1. **Loading is a decision the consumer makes**, not a fact compiled into a
   component. A bundled app, a CMS page that already has abcjs, a plain
   `<script type="module">` file, and a test each want a different answer, and all
   four answers are legitimate.
2. **One renderer.** Two implementations of the same feature is not redundancy,
   it is two truths. Where they disagree, one wins and the reason is written
   down.
3. **What runs in a browser should also run in node**, so the `ava8 render` and
   `ava8 midi` verbs exist, so the behaviour is testable without a browser, and
   so a score can be engraved by a build step.

---

## Desired State

`@miadi/ava8-abcjs` is a browser + node package that:

- exposes `loadAbcjs(source?)` over four strategies — `module`, `global`, `cdn`,
  `inject` — with one shared in-flight promise per source and a typed
  `AbcjsLoadError` carrying the strategy that failed. A rejection is evicted, so
  the process can retry.
- exposes exactly one renderer, `renderScore(el, abc, opts)`, whose defaults are
  variant A's, plus `renderScoreToSvgString(abc, opts)` for the headless path.
- exposes `createPlayer(abc, opts)` returning a player whose `play`/`stop`/
  `destroy`/`setTempo`/`isPlaying`/`durationSeconds` describe a lifecycle that
  cannot be left half-torn-down, and `stopAllAudio()` for the global panic
  button.
- exposes `abcToMidiBytes(abc, opts)` returning `Uint8Array`, so node and the
  browser receive the same value.
- takes the tempo of the MIDI file and of the player from the parsed tune, the number that times the
  cursor, and writes it in quarter notes (jgwill/Miadi#1432).
- exposes `abcReadingWarnings(abc)`: what abcjs could not read, in plain text, one list for each tune.
- exposes `abcToMidi(abc, opts)`: the same bytes with the number of notes added for the names of the
  chords, the `%%MIDI` instructions abcjs did not handle, and its remarks, which never reach standard
  output (jgwill/Miadi#1432).
- exposes `getAudioContext()`, `unlockAudio()`, `isIOSDevice()` with the listener
  leak closed.
- pins **one** abcjs version and builds the default CDN URL from it, so the two
  loading strategies can never disagree again.
- touches no DOM global at module scope: `import('@miadi/ava8-abcjs')` in bare
  node, with no jsdom installed, succeeds.
- keeps `jsdom` optional — a `devDependency` and an optional peer — so a browser
  consumer never installs it.

Every musical concern that does not need abcjs is delegated to
`@miadi/ava8-core`: `instrumentMidiProgram`, `clampTempo`, `parseAbcHeaders`,
`validateAbc`. This package restates none of them.

---

## Structural Tension

The tension this extraction resolves runs between two states that are both fully
described above.

**Current reality:** working abcjs knowledge, fused to Next.js, forked into two
disagreeing copies, pinned to two different versions of its own dependency,
reachable only by mounting React in a browser, carrying a timer that outlives the
run that created it and three event listeners that outlive the gesture that
consumed them.

**Desired state:** the same knowledge as a library — one renderer, one version,
four declared loading strategies, a lifecycle with a handle on everything it
starts, and an import that is safe in node.

The structure that resolves this tension is the seam itself. Making the loader a
parameter is what lets one renderer serve both call sites, because the only real
difference between variant A and variant B was *how abcjs arrived*. Once loading
is data, the two copies have nothing left to disagree about except defaults, and
defaults are a single documented decision. Once the renderer no longer reaches
for `window` at module scope, node becomes a supported runtime, and node is where
the timer bug and the listener leak became *testable* — a browser can only show
you the symptom, `mock.timers` can show you the cause.

The advancing pattern is visible in the order: **loading became data → the two
renderers collapsed into one → the DOM reach became guarded → node became a
runtime → the two latent bugs became observable → the tests that hold them closed
became possible.** Each step made the next one available. None of them is a
repair to a previous step.

The tests are the resolution's load-bearing part. Asserting engraved markup
(staff, clef, key signature, 7 note heads, 7 stems, 2 bar lines, and no fewer than
twenty `<path>` elements carrying real drawing commands) rather than a non-empty
string; asserting one `<script>` for two
concurrent loads; asserting `new CreateSynth → init → prime → start` with the
resolved `program`, `qpm` and `soundFontUrl`; advancing fake timers past the
stopped run's mark and finding `isPlaying` still true. A specification that
cannot fail is a wish. These fail if the structure regresses.

---

## Exportation

Consumed by `@miadi/ava8-react` (components and hooks) and `@miadi/ava8`
(umbrella, CLI `render` and `midi` verbs, standalone server). Depends on
`@miadi/ava8-core` for everything that is music rather than abcjs.

Additive to the frozen contract, each documented in the README: `abcToMidiBlob`,
`abcjsPinnedVersion`, `defaultAbcjsCdnUrl`, `abcjsRenderParams`,
`resetAbcjsCache`, `getDefaultAbcjsSource`, `defaultSoundFontUrl`, and the error
classes `Ava8AbcjsError` / `AbcjsLoadError` / `MissingDomError`.

The prototype's third copy of glyph-advance logic (`lib/gesture-utils.ts:42-53`,
which hard-codes the four glyph ids and disagrees with `lib/music-data.ts:52-63`
the moment a cosmology is swapped) belongs to `@miadi/ava8-react`. It is named
here only so the pattern is not repeated: this package hard-codes no cosmology,
and reads every glyph through `@miadi/ava8-core`.

---

## Revision v0.2.0 — adequate displaying of ABC

v0.1.0 resolved *where the abcjs knowledge lives*. It did not examine *what the
knowledge draws*. Four reviews of the shipped package converged on the same
place: the display. Every finding below was verified by execution before it was
acted on.

### Current reality the revision met

| What | Where | Measured |
| --- | --- | --- |
| All four paddings forced to `0` | `abcjsRenderParams` | ink bounds `740×439`, L`0` R`0` B`0`; `R:air` shaved to `air`, composer line on the right edge, last staff cut off. Raw abcjs: `770×469`, L`15` R`15` T`30` B`15` |
| `padding` all-or-nothing | `padding.top ?? 0` per side | `padding: { top: 15 }` forced the other three to `0` |
| `svg.outerHTML` | `renderScoreToSvgString` | emits `xmlns:xlink`, **no** `xmlns` — rejected by `<img src>`, Inkscape, every XML parser |
| the string form inherited `responsive` | same | `position:absolute`, no dimensions; a host div collapsed to **4px** |
| the cursor unreachable | `createPlayer` -> `renderAbc('*')` | the player's `visualObj` and the visible score's are different objects; timing `elements` are detached |
| no volume anywhere | — | the prototype had a master `GainNode` and a mute toggle; core still carries `defaults.volume: 71` |
| multi-tune truncation | `visualObjs[0]`, `parsed[0]` | a real 2-tune file: **1 svg, `warnings === []`** — and `symphonyToAbc` emits multi-tune ABC by design |
| six knobs over abcjs's ~40 | closed object literal, no `...rest` | `format`, `tablature`, `wrap`, `selectionColor` unreachable; `scale` silently dead under `responsive` |
| errors indistinguishable from empty | `collectWarnings` flattening | `renderScore(el, '')` and a keyless tune both returned an svg and no signal |
| container mutation not undone | `el.innerHTML = ''` | `padding-bottom: 15.29%` and `abcjs-container` survive teardown |

### The structure that resolves it

The tension is not "add options". It is that **the caller and abcjs were separated
by a wall this package built** — a closed parameter literal, a private re-parse,
a serialiser that dropped a namespace — and every finding above is that wall seen
from a different side. The resolving structure is the same in each case: hand the
caller the thing itself.

- Padding: send no key rather than a wrong one, so abcjs's own default is what
  applies. Absence is a decision the caller can make; `0` was one this package
  made for them.
- `abcjsParams`, applied last: the wall gets a door that cannot be outgrown,
  because it is not an enumeration.
- `visualObj` as a `PlayerOptions` field: the score the reader sees and the score
  the cursor addresses become one object. Verified end to end —
  `elements[0][0].isConnected === true` and `svg.contains(node)` for all seven
  notes of the spiral glyph.
- `warnings` and `validation` side by side: two channels that were never the same
  channel stop being flattened into one.
- `renderTunebook`: abcjs already accepted an array of targets. The capability was
  never missing; only the call was.
- `MasterGain`: abcjs offers no volume API, so the level lives at the one edge
  abcjs leaves exposed — `directSource[n] -> destination` — which is precisely
  where the prototype's master gain lived.

The advancing order: **the display was measured → each measurement named one
closed decision → the decision became the caller's → the tests hold the new
decision open.** No step repairs a previous one.

### What each fix is held closed by

Every capability is asserted by an observable outcome, never "a function was
called": measured svg widths (`770` default, `740` at `padding: 0`, `795` at
`padding: { left: 40 }`), a re-parsed XML document's `namespaceURI`, one staff
line becoming seven under `wrap`, two svgs and two titles from a two-tune ABC,
`class`/`style` restored byte for byte, the ordered audio-graph log
`createGain → disconnect → connect → disconnect → connect → gain.connect`, and a
`setTargetAtTime(0.25, 12.5, 0.01)` argument triple.
