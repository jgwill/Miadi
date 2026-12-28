# `@miadi/orpheus` examples

Three consumers, one per shape the package is meant to be taken in. They exist to
prove the absorption did what it claimed: that the Ava8 symphony can be consumed
without a Next.js app, and without the four Chaosophia glyphs.

Build the package first — every example runs against `dist/`:

```bash
cd packages/orpheus
npm run build
```

| Example | Shape | Needs |
| --- | --- | --- |
| [`node/compose.mjs`](./node/compose.mjs) | a script | node 20.19+ |
| [`vanilla/index.html`](./vanilla/index.html) + [`vanilla/app.js`](./vanilla/app.js) | a page with no framework and no build step | any static server, serving the directory above `node_modules` + network for the abcjs CDN |
| [`react/App.tsx`](./react/App.tsx) | a React component | any React 18/19 app |

---

## `node/compose.mjs` — a composition that is not Chaosophia

```bash
node example/node/compose.mjs            # writes example/node/out/
node example/node/compose.mjs /tmp/out   # or wherever you like
```

This is the load-bearing example. It defines **The Harbour Cycle** — three
invented glyphs (`lantern`, `tideline`, `kestrel`), their own ABC tunes, two
invented instruments — hands it to `loadMusicData()`, and from that line on every
accessor in `@miadi/orpheus` reads the new cosmology. Each glyph's `notes` array is
*derived* from its ABC by `abcBodyToNotes()` rather than typed out beside it, so
the two representations of one melody cannot drift apart. It then

1. builds a symphony with `buildSymphony()` (no glyph list: every glyph it can see),
2. writes `harbour-cycle.abc` from `symphonyToAbc()`,
3. writes `harbour-cycle.mid` from `await notesToMidiBytes()` over every movement's
   notes — **transcribed from the same ABC the score is engraved from**, with
   `abcBodyToNotes()`, so the melody is written once instead of twice,
4. engraves the opening movement to `harbour-cycle.svg` with `renderScoreToSvgString()`
   — the abcjs layer, headless, under node,
5. **verifies what landed on disk** and exits non-zero if the MIDI does not begin
   with `MThd` or the SVG does not begin with `<svg>`.

`npm test` runs this file as a test. If the library were still hard-wired to the
Ava8 glyphs, step 1 would compose spiral/puzzle/feather/crystal and the assertion
on `glyphIds()` would fail.

## `vanilla/index.html` — a plain page

No framework, no bundler, no build step. Two files: `index.html` resolves the
packages and installs the import map, `app.js` is the example.

Six bare specifiers have to be resolved, because the browser resolves them
itself: the umbrella, its four siblings — `@miadi/orpheus` re-exports them — and
core's one runtime dependency. **abcjs is not among them**: the page calls
`setDefaultAbcjsSource({ strategy: 'cdn' })`, so the package fetches its own
pinned build (`abcjs@6.6.4`) at the moment it is needed.

**Why the map is written at load time.** Where the sibling packages sit under
`node_modules` is the installer's decision, and an import map has one target per
specifier and no fallbacks:

| Installer | `@miadi/orpheus-core` lands at |
| --- | --- |
| npm, yarn | `node_modules/@miadi/orpheus-core/dist/index.js` |
| pnpm | `node_modules/@miadi/orpheus/node_modules/@miadi/orpheus-core/dist/index.js` |

`@miadi/ava8@0.2.0` shipped a written-out map holding the pnpm paths — correct in
this monorepo, which is where it was verified, and a 404 for everyone who
installed it with npm. So `index.html` now carries its candidates as JSON:

```json
{
  "@miadi/orpheus":       ["../../dist/index.js"],
  "@miadi/orpheus-core":  ["../../../orpheus-core/dist/index.js",
                        "../../node_modules/@miadi/orpheus-core/dist/index.js"],
  "@miadi/orpheus-abcjs": ["../../../orpheus-abcjs/dist/index.js",
                        "../../node_modules/@miadi/orpheus-abcjs/dist/index.js"],
  "@miadi/orpheus-atelier": ["../../../orpheus-atelier/dist/index.js",
                        "../../node_modules/@miadi/orpheus-atelier/dist/index.js"],
  "@miadi/orpheus-measure": ["../../../orpheus-measure/dist/index.js",
                        "../../node_modules/@miadi/orpheus-measure/dist/index.js"],
  "midi-writer-js":    ["../../../../midi-writer-js/build/index.browser.js",
                        "../../node_modules/midi-writer-js/build/index.browser.js",
                        "../../node_modules/@miadi/orpheus-core/node_modules/midi-writer-js/build/index.browser.js",
                        "https://cdn.jsdelivr.net/npm/midi-writer-js@3.2.1/+esm"]
}
```

A classic script probes them with `fetch` in order, writes an import map naming
whatever answered, and only then loads `app.js` — which is why `app.js` is a
separate file: an import map has to be installed before any module script loads.

`midi-writer-js` is resolved for the "Download MIDI" button alone. `notesToMidiBytes`
reaches it through a dynamic `import()`, so nothing touches that specifier until you
press it, and engraving and playback need it not at all — leave it unmapped and only
the export fails, with `MidiWriterUnavailableError` naming the specifier and the CDN
line that satisfies it. Before `@miadi/ava8-core@0.2.0` that import was *static*, and
this page could not run at all — the browser rejected the whole module graph with
`The requested module 'midi-writer-js' does not provide an export named 'default'`
before a line of the page's own code executed.

The page shows what the packages can actually do: a **playback cursor** that
follows the tune across the engraved score, a seek bar, a volume slider, and
pause/resume. The cursor works only because the page hands `createPlayer` the
`visualObj` that `renderScore` returned — without it abcjs parses the ABC a second
time into a detached target, and the timing events address nodes that are not on
the page.

**Serve, over http, the directory that contains `node_modules`**, and open the
page underneath it. The candidates are resolved by the browser against the page's
URL, so serving a directory further down puts the sibling packages above the
server root, where nothing can reach them.

```bash
# an installed copy
npx http-server . -p 8081       # or: python3 -m http.server 8081
# then open http://127.0.0.1:8081/node_modules/@miadi/orpheus/example/vanilla/index.html

# in this monorepo, from packages/ or from packages/orpheus — both resolve
cd packages/orpheus && python3 -m http.server 8081
# then open http://127.0.0.1:8081/example/vanilla/index.html
```

Anything that serves static files works, as long as it follows symlinks —
`node_modules/@miadi/*` are pnpm workspace links.

Two browser requirements, both met by any current Chrome, Firefox or Safari:
import maps, and JSON import attributes (core loads its cosmology with
`import … with { type: 'json' }`).

**When it cannot load the package it says so, and says why.** A path that 404s is
reported as a 404, with every path tried; a `file://` origin is reported as
`file://` — and only when the page really was opened that way, which browsers
block for both ES modules and `fetch`. In either case the page still engraves the
tune from the CDN abcjs build so the screen is not blank, and labels it, twice and
in red, as **not** `@miadi/orpheus`. `document.body.dataset.ava8` is `package` when
every note came through the package and `cdn-fallback` when none did.

`orpheus serve` is the other way to see a score in a browser with nothing installed:

```bash
node dist/bin.js serve --port 8480
# http://127.0.0.1:8480/?abc=X%3A1%0AK%3AC%0ACDEF%7CGABc%7C
```

That page is served by the package itself (`playerPage()` from
`@miadi/orpheus/server`) and needs no import map at all.

## `react/App.tsx` — a component

```tsx
import { AbcPlayer, Ava8Provider, useGlyphs } from '@miadi/orpheus/react'
```

Drop the file into any React 18/19 app — Vite, CRA, or a Next.js App Router route;
the component modules ship `"use client"`, so no wrapper is needed. `react` and
`react-dom` are **peer** dependencies, which is what keeps them out of a node-only
install of `@miadi/orpheus`.

It shows both levels of control at once: `<AbcPlayer>` draws the score, and its
render-prop child receives the whole `UseAbcPlayerResult` — `play`, `stop`,
`toggle`, `pause`, `resume`, `seek`, `setVolume`, `isPlaying`, `isPaused`,
`durationSeconds`, `currentMs`, `volume`, `ready`, `error` — so the transport UI
stays the application's. `useGlyphs()` walks the cosmology — whichever cosmology
`<Ava8Provider musicData={…}>` installed.

**0.2.0 renamed `duration` to `durationSeconds`**, matching
`Ava8Player.durationSeconds` one layer down. The playback cursor is on by default:
`highlightClassName` names the class the sounding notes carry, and since the
package ships no CSS, the one rule at the top of `App.tsx` is what makes it
visible.

This example is illustrative: it is not compiled by `npm run build` (the package's
`tsconfig.build.json` compiles `src` only) and it is not part of `npm test`, which
runs in node without a React renderer. It *is* checked, though — a test reads every
name the render prop destructures and fails if `@miadi/orpheus-react`'s built
`UseAbcPlayerResult` does not declare it, which is what would have caught
`duration` surviving the rename.
