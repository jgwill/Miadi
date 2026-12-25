# package `@miadi/orpheus-react`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Renamed from `@miadi/ava8-react` on 2026-12-25 (jgwill/Miadi#1420). Consumers' code and stylesheets hold the
  `Ava8…` exports, the `ava8-cursor` class and the `data-ava8-*` attributes, so those keep their names.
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

Prototype: **`jgwill/Ava8@3cf080a`** (branch `main`), read only. Nothing in that
repository was modified.

| This package | Came from | What changed |
| --- | --- | --- |
| `AbcScore` | `components/abc-notation-renderer.tsx` (84 lines, variant A) and `components/music-notation.tsx` (37 lines, variant B) | Two components that rendered the same thing and disagreed became one. Variant A's `next/script` CDN load and variant B's `import("abcjs")` became the `source` prop over `@miadi/orpheus-abcjs`'s loader. |
| `AbcScore` teardown | `abc-notation-renderer.tsx:36-70`, `music-notation.tsx:12-34` | Both cleared the container at the *start* of the next render (`innerHTML = ""` inside the effect) and neither had a cleanup function. Teardown now happens in the effect cleanup — on `abc` change as well as unmount — and through `releaseScoreContainer`, because clearing children leaves abcjs's `class` and `style` behind. |
| `AbcScore` error path | `abc-notation-renderer.tsx:29-33, 65-69, 80` | Variant A's `onError` prop survives; its inline `<div className="text-red-500">` does not — `renderError` is the seat for it, and the message arrives with core's validation verdict beside it. Variant B had no error path at all: a rejected import left the container silently empty. |
| container styling | `abc-notation-renderer.tsx:81`, `music-notation.tsx:36` | `className="w-full overflow-x-auto bg-black/30 p-2 rounded-lg"` was hard-coded in both. Now `className`/`style` passthrough on an element React keeps, and the package ships no CSS. |
| `useAbcPlayer` | `components/echo-composer.tsx:29-56` (synth ref + state), `86-120` (`stopAllAudio` + unmount cleanup), `187-248` (`togglePlay`) | The playback half of a 403-line form. The form half — `react-hook-form`, `sonner` toasts, `lucide-react` icons, `@/components/ui/*`, the melody-fetch `useEffect` and the tempo slider — stayed in the app, where it belongs. |
| player teardown on tune change | `echo-composer.tsx:86-90` | The prototype's cleanup was `useEffect(() => () => stopAllAudio(), [])` — **unmount only**. Changing the tune mid-playback left the old synth sounding. Now the player is destroyed in the effect cleanup keyed on the tune. |
| the defensive stop sequence | `echo-composer.tsx:93-120` | Preserved verbatim in `@miadi/orpheus-abcjs` (`synth.stop`, `synth.midiBuffer.stop`, `ABCJS.synth.stopAll`, each in its own `try`/`catch`) — it is the residue of `f75b0e1 fix: properly stop audio playback in Echo Composer`. |
| the end timer | `echo-composer.tsx:229-235` | `setTimeout(endsAt * 1000)` whose handle was discarded on the line that created it. Fixed one layer down: the timer is held and cleared in `stop()`/`destroy()`. |
| `AbcPlayer` transport | `echo-composer.tsx:351-368` | A `@/components/ui/button` with two `lucide-react` icons and a `bg-red-600 hover:bg-red-700` conditional became a render prop, falling back to one bare `<button>`. |
| the master volume | `app/page.tsx:86-88` | A `GainNode` and a mute toggle that did not survive the first absorption pass. Reached here through `volume` / `setVolume`, applied to a playing tune. |
| instrument → MIDI program | `echo-composer.tsx:251-266` | Lifted to `@miadi/orpheus-core`'s `instrumentMidiProgram` — it was data trapped inside a React component. Reached here through `PlayerOptions.instrumentId`. |
| soundfont URL | `echo-composer.tsx:215` | Hard-coded inside a click handler. Now `Ava8Provider`'s `soundFontUrl`, `AbcPlayer`'s prop, or the default in `@miadi/orpheus-abcjs`. |
| `useGlyphs` | `lib/music-data.ts:52-63` (`getNextGlyph`), `lib/gesture-utils.ts:42-53` (a **second** `getNextGlyph` with `["spiral","puzzle","feather","crystal"]` hard-coded), and `app/page.tsx` importing the hard-coded one | Three forks of one idea, one of which a `music-data.json` swap could not reach. This hook adds no fourth copy: it calls core's `nextGlyph()`. |
| swipe semantics | `hooks/use-swipe.tsx`, `lib/gesture-utils.ts:19-39` | Gesture detection stays in the app — it is input handling, not music. `useGlyphs` keeps the vocabulary it fed: `next()` is a right-to-left swipe. |
| `useAbcCursor` | nothing — new | The prototype had no cursor. Neither did 0.1.0 of this package, and it could not have had one: the score and the player engraved the tune separately. |
| `useAbcExport` | nothing — new | The prototype could not get a score back out of the page. |
| `Ava8Provider` | nothing — new | The prototype had no seat for these decisions: the loader was hard-coded in two components, the soundfont in a click handler, and the cosmology in a module-level import. |

### Deviations from the frozen contract

All additive, all documented at their definition:

1. `useAbcScore(ref, …)` takes `RefObject<HTMLElement | null>` where the contract
   writes `RefObject<HTMLElement>`. Under `@types/react` 19, `RefObject<T>` is
   `{ current: T }`, so the bare form would reject the
   `useRef<HTMLDivElement>(null)` every consumer actually writes.
2. `AbcPlayerProps` adds an optional `soundFontUrl`. Without it, changing the
   soundfont for a single player would mean wrapping it in its own
   `Ava8Provider`.
3. `UseAbcPlayerOptions` adds `enabled`. Without it `<AbcPlayer>` cannot wait for
   its own engraving, and the cursor's whole mechanism — reusing the visible
   tune — has nothing to reuse.
4. `UseAbcScoreOptions` adds `reflowOnResize`.

### Tests

```bash
npm test    # builds, then runs node --test over test/*.test.mjs
```

71 cases under jsdom + `react-dom/client` + `act`, driving a fake abcjs through
`strategy:'inject'`. The fake paints real SVG, keeps real synth state, holds a
real gain node and mutates its container exactly the way abcjs does — so the
assertions are about engraved DOM, about which node carries the cursor, about
whether anything is still sounding and about what level it is sounding at. Never
about whether a function was called.
