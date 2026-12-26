# package `@miadi/orpheus-abcjs`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Renamed from `@miadi/ava8-abcjs` on 2026-12-25 (jgwill/Miadi#1420). Consumers' code and stylesheets hold the
  `Ava8…` exports, the `ava8-cursor` class and the `data-ava8-*` attributes, so those keep their names.
- `abcToMidi` and `%%MIDI gchordoff` in the head of a tune: jgwill/Miadi#1432. The browser player (`src/player.ts`)
  hands the drawn tune to abcjs itself, so a `gchordoff` in the head is still ignored there.
- Source prototype: `jgwill/Ava8@3cf080a` (private). The family's contracts ship no longer:
  `packages/orpheus/rispecs/ABSORPTION-CONTRACT.md` (the four-package API surface and testing
  bar), `ava8-umbrella.spec.md`, `MIGRATION-from-Ava8-app.md`.
- Guillaume, 2026-09-25: the orpheus packages have not yet delivered anything concrete toward the
  musical composition platform (the symphonic part of relational production). A contributor
  and audience, Jerry (GitHub Gerico1007, the G.Music Assembly: Nyro, Aureon, JamAI, Synth), has
  worked in this universe; his input is pending. `@miadi/jeremyai` builds on every orpheus
  package. See `packages/jeremyai/AGENTS.md` for the Chimera canon and the related issues.
- In the Chimera story era, Ava8 appears as the glyph orchestrator
  (`roleset:project-chimera`, `ava8-glyph_orchestrator`) and as a horizon platform ("JamAI
  platform / Ava8 (~2027)", jgwill/dotagents#16).

## Moved from the README

### Absorbed from

Source prototype: **`jgwill/Ava8@3cf080a`** (branch `main`). The prototype is read
only — nothing here writes back to it.

| Here | Absorbed from | Change on the way in |
| --- | --- | --- |
| `src/loader.ts` `'cdn'` | `components/abc-notation-renderer.tsx:24-33,74-79` — `next/script` + `handleScriptLoad`/`handleScriptError` | `next/script` replaced with a plain `<script>` injection; concurrent callers deduped; the URL now carries the pinned version instead of 6.2.2 |
| `src/loader.ts` `'module'` | `components/music-notation.tsx:15` — `import("abcjs").then(...)` | the same import, cached and shared, with the CommonJS `default` interop the prototype never needed inside webpack |
| `src/loader.ts` `'global'`, `'inject'` | *(new)* | what makes the reconciliation testable and SSR-safe |
| `src/render.ts` `renderScore` | `components/abc-notation-renderer.tsx:36-70` **and** `components/music-notation.tsx:12-34` | the two renderers merged; variant A's defaults win (see above); `innerHTML = ""` clearing preserved from both |
| `src/render.ts` `renderScoreToSvgString` | *(new)* | the headless path the prototype had no way to reach |
| `src/render.ts` warnings | `components/abc-notation-renderer.tsx:64-69` | variant A surfaced errors through `onError`, variant B swallowed them; now both abcjs parse warnings and core `validateAbc` findings are returned |
| `src/player.ts` lifecycle | `components/echo-composer.tsx:187-248` `togglePlay` | lifted out of a React component and off `useState`; **end timer tracked and cleared** (see below); `stop()` during `init`/`prime` no longer starts a stale synth |
| `src/player.ts` `stop()` | `components/echo-composer.tsx:93-120` `stopAllAudio` | preserved deliberately; split from two `try` blocks into three, one per call |
| `src/player.ts` `defaultSoundFontUrl` | `components/echo-composer.tsx:215` | the same FluidR3_GM URL, now an overridable option |
| `src/player.ts` program / tempo | `components/echo-composer.tsx:216-217` | `getInstrumentMidiProgram` moved to `@miadi/orpheus-core` in the previous layer; this package calls `instrumentMidiProgram` and `clampTempo` rather than restating them |
| `src/midi.ts` | *(new)* | `abcjs.synth.getMidiFile`, normalised to `Uint8Array`; the prototype could only export MIDI from a note array, never from ABC |
| `src/audio.ts` | `lib/audio-context.ts:1-62` | `getAudioContext` and `isIOSDevice` unchanged; `initializeAudio` became `unlockAudio` with the listener leak closed (see below) |
| `src/types.ts` | `types/abcjs.d.ts:1-17` | the same members, with `any` replaced by types `strict` can check, and the `midiBuffer` shape kept because the teardown still guards for it |

### Two bugs closed while porting

**The stale end timer.** `echo-composer.tsx:229-235` scheduled

```js
setTimeout(() => { setIsPlaying(false) }, durationInSeconds * 1000)
```

and never held the handle. Stop a tune three seconds in, start it again, and the
first run's timer was still alive — it fired at its original ten-second mark and
flipped `isPlaying` false in the middle of the second run. Here the handle is
tracked and cleared in both `stop()` and `destroy()`.

The port also found that the value the prototype timed from,
`visualObj.endsAt`, **does not exist in abcjs 6.6** — the timer would have been
scheduled from `undefined`. Duration now comes from abcjs 6's real API,
`setTiming(bpm, 0)` then `getTotalTime()`, refined by `synth.duration` after
`init()`, with `endsAt` kept as a fallback for older builds reached over the CDN.

**The leaked gesture listeners.** `lib/audio-context.ts:47-49` registered three
`{ once: true }` listeners and removed them from *inside* an async handler.
Whichever gesture arrived first resolved the promise and removed only itself —
the other two survived and fired on some later, unrelated tap. `unlockAudio()`
now latches on the first gesture and removes all three synchronously, before
awaiting `resume()`.

### Deliberately preserved

`stop()` calls `synth.stop`, `synth.midiBuffer.stop` and `ABCJS.synth.stopAll`,
each inside its own `try`/`catch`. In abcjs 6.6 the last two do not even exist —
`CreateSynth` has no `midiBuffer` and the `synth` namespace has no `stopAll`.
That is not a reason to delete them. This is the residue of
`f75b0e1 fix: properly stop audio playback in Echo Composer`, a bug that was
real, and the guards are what let one abcjs build's missing method not stop the
others from being called. A test asserts that a throwing `synth.stop` still
leaves `midiBuffer.stop` and `stopAll` to run.

### Build and test

```bash
npm run build   # ../../node_modules/.bin/tsc -p tsconfig.build.json, strict, zero errors
npm test        # build, then node --test test/*.test.mjs
```

83 tests, asserting engraved SVG markup, measured widths, ordered call logs,
argument values, audio-graph topology, MIDI bytes and timer state:

- `renderScoreToSvgString` on every glyph in the shipped cosmology, checking
  staff, clef, key signature, note heads, stems, bar lines and `<path>` geometry
  — not merely that a string came back
- the exported string parsed back as XML, checking `documentElement.namespaceURI`
- padding: `770` wide by default, `740` with `padding: 0`, `795` with
  `padding: { left: 40 }` — one side named leaves the other three alone
- `wrap` turning one 1305px staff line into seven that fit in 430px
- two tunes in, two svgs out, `Tune One` in the first and not in the second
- the container's `class` and `style` restored byte for byte after `cleanup()`
- the loader injecting exactly one `<script>` for two concurrent calls, and
  retrying after a rejection
- the player lifecycle driven against an injected fake, asserting
  `new CreateSynth → init → prime → start` with the resolved `program`, `qpm` and
  `soundFontUrl`
- volume: every buffer source disconnected from the speakers and reconnected to
  a gain node, in that order, with the gain reaching `destination` last
- the cursor built against the tune the reader can see — driven through real
  abcjs, asserting `elements[0][0].isConnected` and `svg.contains(node)` for all
  seven notes
- seven frames across one tune, each lighting a *different* engraved `<g>` — the
  `data-index` and the notehead's drawn x coordinate advancing left to right,
  never a class merely present somewhere in the markup
- `atMs: 2666` lit and `atMs: 2667` dark, on the boundary abcjs's own `end` event
  puts there, and `noteIndex: n` byte-for-byte identical to the `atMs` inside it
- the stale-timer regression: play, stop at 3s, replay, advance past the first
  run's 10s mark, and `isPlaying` is still true
- pause for an hour, resume, and the tune still has exactly its remaining six
  seconds
- `unlockAudio` removing all three listeners, and a later gesture resuming
  nothing
- every instrument id reaching the MIDI bytes as a real `0xC0` program change

One test walks the built output and fails if a DOM global is dereferenced outside
`src/env.ts`, or if `jsdom` or `abcjs` ever becomes a static import.
