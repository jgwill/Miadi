# RISE Spec: the Ava8 application → `@miadi/ava8`

Governing contract: [`ABSORPTION-CONTRACT.md`](./ABSORPTION-CONTRACT.md) (frozen API surface).
Source prototype: `jgwill/Ava8@3cf080a`, branch `main`, plus the CLI exploration on
`origin/codex/explore-creating-distributable-package-with-cli-2025-06-21-22-18-57` — read only.

Status: **implemented in v0.1.0** — umbrella exports, `./react` and `./server`
subpaths, the `ava8` binary, the standalone server and three example consumers,
under `node --test`.

Sibling specs: [`../../ava8-core/rispecs/ava8-core.spec.md`](../../ava8-core/rispecs/ava8-core.spec.md),
[`../../ava8-abcjs/rispecs/ava8-abcjs.spec.md`](../../ava8-abcjs/rispecs/ava8-abcjs.spec.md).
This one covers what the other three do not: **distribution**. How the symphony
reaches somebody who does not have the repository.

---

## Reverse Engineering — current reality of the prototype's distribution

The three specs beside this one describe knowledge that was fused to the wrong
substrate. This one describes something else: knowledge that had no way out of
the building.

**There is exactly one way to hear a tune, and it is a Next.js application.**
The prototype is `jgwill/Ava8`, a Next.js 15 app. Its four glyph melodies are
real, its ABC transcriptions are real, its MIDI export works. None of it is
reachable without `git clone`, `pnpm install` over ~50 UI dependencies, and
`next dev`. A person who wants to engrave one ABC string as an SVG installs
radix, tailwind, and the whole App Router to get it.

**The exploratory CLI made the coupling explicit rather than resolving it.**
`bin/chaosophia.js` on the exploration branch offers `start`, `build`, `prepare`,
`init`. `start` (`:20-38`) checks for `.next` in the user's working directory and,
finding none, runs `npx next build` there before `npx next start`. The CLI is a
wrapper around the application, so it inherits the application's requirements: a
consumer's cwd must be able to build a Next.js app before it can play a note. Two
of its four verbs are `next` with extra steps. What survives the absorption is
`init`/`prepare` — copying `music-data.json` so a consumer can bring their own
cosmology — and that verb was already reaching past the app toward a library.

**Saving a melody requires a Redis account.** `app/api/melodies/route.ts` builds an
Upstash client at module load:

```ts
const redis = new Redis({
  url: process.env.MELO_UPSTASH_REDIS_REST_URL || "",
  token: process.env.MELO_UPSTASH_REDIS_REST_TOKEN || "",
})
```

The `|| ""` is the whole story. With no credentials the client still constructs —
nothing fails at boot, nothing warns. Every later call fails instead, and both
handlers convert whatever went wrong into one response:

```ts
} catch (error) {
  console.error("Error fetching melodies:", error)
  return NextResponse.json({ error: "Failed to fetch melodies" }, { status: 500 })
}
```

A missing credential, a malformed melody and a network outage are indistinguishable
to the caller: all three are `500 Failed to fetch melodies`. The one case the code
does distinguish is a melody with no name or no ABC, which correctly returns 400 —
and that discrimination is thrown away the moment storage is involved. Meanwhile
`seedInitialData()` holds something genuinely valuable: the glyph cosmology
becomes the starting melody library, `melody:<glyph name>` → `{name, abc}`, seeded
only when the store is empty. That behaviour deserves to outlive the vendor it was
written against.

**Nothing in the repository proves the library is a library.** Every consumer of
the ABC knowledge is a React component inside the same app, reading the same four
glyphs from the same JSON. There is no artefact anywhere that demonstrates an
unrelated project taking this and composing something else, so the claim "this is
reusable" is untested — and, in the state described by the three sibling specs, it
was also untrue.

## Desired state

One installable package, and four ways to reach the symphony that do not involve
cloning anything:

1. **`import '@miadi/ava8'`** — the whole music model and the abcjs binding in one
   specifier, browser-safe, with React and node behind their own subpaths so a
   node script never installs React and a browser bundle never sees `node:http`.
2. **`npx ava8 <verb>`** — glyphs, render, tunebook, frames, midi, export, symphony,
   serve, init, info. A file argument of `-` reads stdin, no `-o` writes stdout, validation
   failures exit non-zero with the reason on stderr. Every verb answers from the
   packages; none of them spawns a build in the caller's working directory.
3. **`ava8 serve`** — a standalone symphony server on plain node `http`, answering
   on the first request, with storage chosen from what is actually configured:
   Upstash when both credentials are present, files when a directory is given,
   memory otherwise. Seeded from the cosmology exactly as `seedInitialData()` did.
4. **`example/`** — three consumers, one per shape, that run: a node script that
   composes a cosmology which is *not* Chaosophia, a framework-free browser page,
   and a React component.

Storage becomes an interface with three implementations, none of them required.
`upstashStore` keeps the prototype's key layout and becomes an *optional*
dependency, imported lazily, failing with `MissingUpstashError` naming the
specifier rather than with a 500 naming nothing.

## The structural tension the packaging resolves

Current reality: the knowledge exists, works, and is reachable only by rebuilding
the application that happens to contain it. Desired state: the knowledge is
reachable by `npm install`, by one command, or by opening one HTML file.

The tension between those two resolves along one seam — **the distance between
having the knowledge and using it** — and every part of this package is one move
along it:

| Current reality | Advancing move | Desired state |
| --- | --- | --- |
| `git clone` + `pnpm install` + `next dev` to hear a tune | umbrella package, two subpaths | `pnpm add @miadi/ava8` |
| `chaosophia start` runs `next build` in your cwd | `createAva8Server` on node `http` | `ava8 serve` answers immediately |
| melody storage 500s without Upstash credentials | `MelodyStore` + a three-rung selection ladder | storage is configuration, and none of it is required |
| every consumer is a component in the same app | `example/node`, `example/vanilla`, `example/react` | three consumers that run outside the app |
| "reusable" asserted, never demonstrated | `loadMusicData()` driven by an invented cosmology in `example/node/compose.mjs` | reusability is a test that fails if it stops being true |

Each row keeps its own tension alive after the move: the tests assert the *new*
state, so a regression toward the old one fails the suite rather than passing
quietly. `example/node/compose.mjs` builds The Harbour Cycle — three glyphs the
Ava8 cosmology has never heard of — and exits non-zero if the MIDI it wrote is not
a real `MThd` file or if a Chaosophia glyph reappears in the output. The
path-traversal test asserts a melody named `../../secrets.txt` lands inside the data
directory. The module-graph test walks the eager imports of `.` and fails if
`react`, `jsdom` or `node:http` ever appear there.

## Exportation — what shipped

### Exports

| Subpath | Holds | Eager dependencies |
| --- | --- | --- |
| `.` | all of `@miadi/ava8-core` + all of `@miadi/ava8-abcjs`, plus `@miadi/ava8-atelier` as `atelier` and `@miadi/ava8-measure` as `measure` (0.4.0) | `midi-writer-js` only |
| `./react` | all of `@miadi/ava8-react` | `react` (optional peer) |
| `./server` | `createAva8Server`, `MelodyStore` and its three implementations, `playerPage` | `node:http`, `node:fs`, `node:crypto` |

`.` is four re-export lines. Core and abcjs go in whole — their names do not
collide, so nothing is renamed and nothing is hidden, which is what makes "take
only the layer you need" honest.

The two 0.4.0 siblings go in **as namespaces**, and that is forced rather than
chosen. `@miadi/ava8-core` and `@miadi/ava8-atelier` both export `GM_DRUMS`,
`DRUM_CHANNEL`, `BandsOverlap` and `WindowTooNarrow`, and the two `DRUM_CHANNEL`
values **disagree by design** — core's is `10`, what a musician writes as
`%%MIDI channel 10`; the atelier's is `9`, the nibble a parser reads. A name
carried by two `export *` clauses is ambiguous, and an ambiguous star export is
*silently* unreachable at runtime, so flattening would have turned "which
channel are the drums on" into a coin toss with no error message — the exact
class of defect the atelier's own docstring records as found by porting rather
than by any test. A test in this package asserts the collision set, so a future
change to either vocabulary is reported rather than absorbed.

Admitting them costs the root export nothing it was protecting: both are
zero-dependency, DOM-free and free of `node:*`, so the eager graph of `.` still
reaches for no React, no jsdom and no filesystem. That graph is walked by a test
whose allowed list is exhaustive.

### Melody storage

`memoryStore` (a `Map`), `fileStore` (one JSON file per melody) and `upstashStore`
(the prototype's `melody:<name>` keys). `fileStore` never lets a melody name become
a path: the file name is a slug of `[a-z0-9-]` plus a truncated SHA-256 of the
original name, so `../../secrets.txt` becomes `secrets-txt-<digest>.json` inside the
directory, two names that slug alike still get two files, and the real name lives
inside the JSON rather than in the file name.

`upstashStore` throws immediately on an empty `url` or `token` — the prototype's
`|| ""` discovered that one request later — and imports its client lazily, so
`import('@miadi/ava8')` and `createAva8Server()` both work with `@upstash/redis`
absent.

### The CLI

`serve` supersedes `start`: same intent, no Next.js build in the caller's cwd.
`init` keeps parity with `init`/`prepare`, writing the built-in cosmology as
`music-data.json`, now creating the target directory and refusing to overwrite
without `--force`. `--music-data` / `MUSIC_DATA_PATH` reaches **every** verb, where
the prototype set it for `next start` alone. `build` and `prepare` are gone:
`build` was `npx next build`, and `prepare` is `init` with an argument.

### Deviations from the frozen contract

All additive; none removes or renames anything the contract froze.

| Deviation | Reason |
| --- | --- |
| the binary is `dist/bin.js`, not `bin/ava8.js` | the manifest's `bin.ava8` field, written before this work started, points at the compiled output; the CLI is TypeScript like the rest of the package |
| `upstashStore` accepts `module` and `client` | the absent-dependency path has to be exercisable on a machine that *has* `@upstash/redis` installed, and an injected client tests the key layout without a network |
| `createAva8Server` accepts `store`, `storeKind`, `env`, `seed`, `logger`, `host` | the ladder is testable without mutating `process.env`, and `host` defaults to `127.0.0.1` rather than every interface |
| `melodyFileName`, `normalizeMelody`, `resolveMelodyStore`, `glyphSeedMelodies`, `seedIfEmpty`, `playerPage` are exported | they are the security boundary, the validation rule, the selection ladder and the seeding behaviour; each is asserted directly by a test |
| CLI flags `--json`, `--instrument`, `--host`, `--force`, `--music-data` | machine-readable output, and the cosmology swap the prototype CLI reached for |
| `ava8 tunebook`, and `render --all-tunes` (0.2.0) | `symphonyToAbc` emits multi-tune ABC as its normal output, and the renderer paints one tune per target element. Without this verb the composition layer's own output was silently truncated |
| `ava8 frames`, with `--fps`, `--from`, `--to`, `--cursor-class` (0.3.0) | `renderScoreFrameToSvgString` answers "this score at this millisecond" and answers it one frame at a time; a sequence is a directory, and a directory of numbered standalone SVGs is a shape this CLI already had. The contract froze `tunebook`'s split across space and said nothing about time, so the verb is additive — and without it the abcjs layer's new capability is reachable only by writing the loop, which is the "knowledge that cannot leave the building" this package exists to end |
| CLI engraving flags `--scale`, `--staff-width`, `--responsive`, `--padding`, `--print`, `--no-standalone`, `--tune-index`, `--selection-color` (0.2.0) | `SvgExportOptions` exists; before this every one of these parsed into a map no verb read |
| an unknown flag exits 2 rather than being ignored (0.2.0) | an ignored flag is worse than a rejected one — the user believes it took effect and the output never contradicts them |
| `ava8 measure` and `ava8 verify`, with the claim flags `--empty`, `--mode`, `--min-purity`, `--tempo`, `--tempo-tolerance`, `--kick`, `--seconds`, `--tolerance`, `--source`, `--multiset`, `--notes`, `--json` (0.4.0) | `@miadi/ava8-measure` answers "what is in these bytes" and `verify(bytes, claim, parseMode)` answers "does it hold". Both are library calls; the distance between them and a person is a file read, a content sniff, an argument grammar and an **exit code**. Writing that is the same "install the package and then write the part that makes it usable" condition `serve`, `tunebook` and `frames` each closed |
| `verify` exits `1` for a failed claim and `2` for a command line that claimed nothing (0.4.0) | "this file does not do what you said" and "you did not say anything" are opposite situations. `Verdict.ok` is `true` for an empty claim — correctly, since no finding failed — so a CLI that forwarded `ok` as its exit code would hand a build script a green run that checked nothing |
| `--empty` has no default value, and its absence is announced on stderr (0.4.0) | a void band is a measurement of a living person's voice. `RegisterPlan` refuses a default band one layer down for that reason; a CLI default would publish the same number on a public registry, where it cannot be withdrawn after seventy-two hours. Silence about an unchecked band would read as a pass, so the absence is stated in every run that lacks the flag |
| `example/vanilla/index.html` writes its import map at load time, from probed candidates, and loads `example/vanilla/app.js` | an import map has one target per specifier and no fallbacks, but npm and yarn hoist `node_modules` where pnpm nests it — a written-out map is correct under one installer and 404s under the other. The map must therefore be built after the layout is known, and a module script cannot be in the document before it |
| `example/vanilla/index.html` falls back to a CDN engraving, loudly labelled | when a package path cannot be reached the page names the specifier and every path it tried, and when the page really is on `file://` it says that instead. It still draws a staff so the screen is not blank, marked in the banner and above the score as **not** `@miadi/ava8` — 0.2.0 blamed `file://` for every failure and labelled nothing, so a broken install looked like a working package |

### 0.3.0 — the score in motion

`ava8 frames <file.abc|-> -o <dir> [--fps n] [--from ms] [--to ms]
[--cursor-class c] [--tempo bpm]` writes one standalone SVG per frame, the note
sounding at that frame's moment carrying the cursor class.

**Why the verb is here and not one layer down.** `@miadi/ava8-abcjs` gained the
capability — `renderScoreFrameToSvgString` and `scoreTimings` are its work,
because a frame needs the `visualObj` and the engraved elements, and that layer
is the only one that owns both. What it gained is a function that answers about
**one** moment. A person who wants to watch a score play has a tune, not a
moment, and the distance between those two is a loop, a directory, a padding
rule, a frame count derived from the tune's own length and a decision about what
happens before the first note. Writing that loop is exactly the "install the
package and then write the part that makes it usable" condition this package was
created to close — the same condition `serve` closed for `next start` and
`tunebook` closed for multi-tune ABC. A capability that can only be reached by
writing the loop yourself has not left the building.

The symmetry with `tunebook` is what says the verb was already implied rather
than invented for a film: `tunebook` splits one ABC file across space, `frames`
splits it across time, and both write a numbered directory of standalone SVGs
under the same `-o <dir>` contract, the same `mkdir -p`, the same
padding-to-the-digit-width-of-the-count rule and the same engraving flags. Where
they part, they part for a reason that is stated: `tunebook` lists its written
paths on stdout, and `frames` does not, because a tunebook is the handful of
tunes a person wrote and a frame run is `fps × duration` of them — 2700 lines is
not a summary, and the zero-padded names already carry the ordering that
`frame-%03d` and a shell glob need.

Two constraints hold the verb to its layer. The frame count is asked of the tune
— `scoreTimings`' last entry, the same arithmetic the cursor lands on — so a
default run ends where the score ends rather than where this CLI guessed. And
each frame's moment is computed from its own index, never by adding an interval
to the previous one: `1000 / 30` is not representable, and 2700 accumulations of
that rounding put the cursor on the wrong note near the end of a long tune.

**Nothing here encodes video.** No rasteriser, no `ffmpeg`, no headless browser.
`frames` writes SVG exactly as `render` and `tunebook` do, and the frame sequence
is the archival master precisely because it is still vector. Encoding belongs to
whoever is making the film.

### 0.4.0 — reading back

`ava8 measure <file|->` prints what a rendered artefact contains.
`ava8 verify <file|-> [claims]` holds one to claims and **exits non-zero when a
claim fails**. Every other verb in this CLI turns an intention into a file;
these two go the other way, and they exist because a generator's header states
an intention while at least three tools sit between that intention and the bytes
on disk.

**Dispatch is on content, never on the extension.** `MThd` is Standard MIDI,
`RIFF`/`WAVE` is a wave file, one JSON object per line carrying `t` and `values`
is a movement capture. A `.mid` holding a WAV is an ordinary product of a
three-tool pipeline, so the header decides and the disagreement is reported on
stderr — where a name-based dispatch would have produced a decoder error far
from the cause. Only the first line of a candidate capture is examined: a take
runs to tens of thousands of lines, and deciding what a file *is* must not cost
more than measuring it.

**The exit code is the product.** A verifier that always exits 0 is a decoration
a build script will run forever without ever reporting anything, so the three
codes are the interface: `0` every claim held and there was at least one, `1` a
claim failed, `2` the command line was wrong or claimed nothing.

**Two refusals are load-bearing**, and both are the CLI form of a refusal the
lower packages already make.

`--empty LO-HI` has no default. A void band is a register left empty on purpose
so a person can sing through it, which makes it a measurement of that person's
body; `RegisterPlan` takes its bands as a required argument for exactly this
reason, and a CLI default would publish the number where it cannot be withdrawn
after seventy-two hours. Without the flag no band is checked **and the run says
so on stderr**, because silence about an unchecked band reads as a pass. A test
reads the compiled verb back and fails on a numeric band edge appearing in it —
the tripwire made mechanical rather than remembered.

`ava8 verify` with no claim flags prints `nothing was claimed, so nothing was
checked — this is not a pass` and exits `2`. That sentence is
`@miadi/ava8-measure`'s own; the CLI does not restate it, it prints it.

`--json` emits the verdict and **nothing else** on stdout. Every notice — the
extension disagreement, the unchecked band, the nothing-claimed refusal — goes
to stderr, so a caller's `JSON.parse` sees one document in every case, including
both failure paths. `read` is summarised rather than serialised whole: the
parsed file carries every note it holds, and a verdict on a four-minute piece
would be megabytes of note events wrapped around the eight lines a caller came
for. Counts, track names, and the tempo and meter maps survive, because those
are what a claim is ever written against.

### The proof

`npm test` runs 121 `node --test` assertions: every CLI verb as a spawned child
process with real exit codes and real bytes on stdout and disk, the server over
real HTTP on an ephemeral port, the storage layer against a real filesystem,
`example/node/compose.mjs` as a consumer, and the vanilla example's candidate
paths resolved against a **planted** hoisted `node_modules` as well as a nested
one — the assertion that was missing while the shipped page only ever worked
under pnpm. `frames` is asserted the same way and one step further: the twenty
frames of a tune at 4 fps are read back off disk, re-parsed for their SVG
namespace, and the highlighted note's engraved x position is required to walk all
seven notes rightwards across the sequence. A frame run whose cursor never moved
would satisfy "the class is present" and is what that assertion refuses. The
0.4.0 verbs are asserted the same way: every one of the seven claim kinds driven
to a failure of its own and required to exit `1`, an empty claim required to
exit `2`, `--json` re-parsed whole on all three exit paths, MIDI/WAV/JSONL bytes
each written under a **lying** extension and required to be read as what they
are, and the compiled verb scanned for a band literal. The browser pass is the one thing tests cannot claim, and it was
driven in a real Chromium against `example/vanilla/index.html` — served from a
synthetic npm-hoisted install tree, from `packages/`, and from `packages/ava8`,
each resolving a different map — and against `ava8 serve`'s `GET /`:

- seven noteheads for the spiral tune, twenty-four for a six-bar probe, the
  melody list arriving from `/api/melodies`;
- `notesToMidiBytes` returning 96 bytes beginning `MThd` **in the browser** —
  the dynamic `import('midi-writer-js')` that 0.1.0 could not perform at all;
- the cursor class landing on the sounding notes, the seek bar advancing 0 → 125
  → 250 → 375 → 500 across a 4.4s tune, pause holding the playhead and resume
  releasing it, a seek to 80% moving the readout to `0:09 / 0:12`, and stop
  clearing the highlight and disabling the transport.
