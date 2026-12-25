# `@miadi/jeremyai`

**The melodic resonator layer.** Publish a melody from ABC and keep its catalog,
lineage and consent, and drive the audio toolchain Miadi does not carry. ESM
only, **node only**.

In the Miadi stack, this package belongs to the studio, on top of the orpheus music packages. It
takes a melody written in ABC notation to audio and to an engraved score, and it records who
the melody came from, who taught whom, and what has been permitted.

## Where JeremyAI comes from

JeremyAI 🎶 is a musical agent from Chimera, a story universe about two creators who want
careers in interactive cinema and musical composition for film. It did not come from the main
story. It came from experimentation: the musical work of a contributor, Jerry, and his G.Music
Assembly, where JeremyAI's line is *"Let every cycle end with a musical glyph."* Miadi's glyph
map already carried it as the 🎵 **Melodic Resonator** (musical pattern recognition: rhythm,
harmony, sonic memory). This package gives that role a surface.

It is also unfinished on purpose. The musicians whose experiments shaped JeremyAI are its
first audience, and what they report is meant to decide what it becomes. Until they have been
heard, `publish()` and `reindex()` stay contracts.

## What it does NOT own, which is most of the pipeline

This is the part worth reading first, because the package was designed once
without it and had to be rebuilt.

| step | who does it |
|---|---|
| ABC → MIDI | **`@miadi/orpheus-abcjs`** — `abcToMidiBytes`, in-process. See the diff below for when it is the wrong choice |
| ABC → score | **`@miadi/orpheus-abcjs`** — `renderScoreToSvgString` |
| the melody record + storage | **`@miadi/orpheus` `./server`** — `Melody`, `MelodyStore`, `melodyFileName` |
| serving | **a deploy target.** Outside this package |

The ABC path runs headless in bare node: `runWithDom` reaches for JSDOM only when a
`ReferenceError` names a DOM global.

So `./render` names **two** capabilities, not four, and exports `IN_PROCESS` so no
future reader concludes Miadi has no ABC→MIDI. It does.

## What it DOES own, since 0.2.0

The seat `./render` declared, `AudioRenderer`, is filled.

| capability | binary | export |
|---|---|---|
| MIDI → audio | `fluidsynth` | `midiToAudio`, `BinaryAudioRenderer` |
| audio encode | `ffmpeg` | `encodeAudio`, `BinaryAudioRenderer` |
| engrave | `abcm2ps` → `rsvg-convert` → `convert` | `engrave` |
| ABC → MIDI, second provider | `abc2midi` | `abcToMidiFile` |

```js
import { BinaryAudioRenderer, findSoundfont } from "@miadi/jeremyai"

const renderer = new BinaryAudioRenderer({ soundfontPath: findSoundfont() })
await renderer.capabilities()          // probes; never spawns, never throws
const { renditions, report } = await renderer.render({
  midi, want: ["midi-to-audio", "audio-encode"],
})
```

**Every external binary is probed before use**, by walking `PATH` and asking for
the executable bit — no spawn, so a missing tool produces `MissingBinaryError`
naming the binary, what it is for, and how to install it, never an ENOENT stack
trace out of `node:child_process`.

## The diff that reopened ABC → MIDI

`./render` refused to re-admit an external `abc2midi` without *"a diff showing
abcjs drops directives"*. The diff: two real atelier pieces, rendered through `@miadi/ava8-abcjs@0.3.1` (abcjs 6.6.4, bare
node) and through `abc2midi` 4.88, both read back with `atelier_midi.py verify`,
which parses the rendered file rather than the generator's intent.

On `op-013-paranoia-percA.abc` — four voices, a drum kit, one inline tempo
change. Both renders agree on 457 notes, division 480, 230 channel-10 hits.

| | `abc2midi` | abcjs |
|---|---|---|
| tempo events | **2** — 66.00 at tick 0, 100.00 at tick 15360 | **1** — 66.00 only |
| channel-10 notes | 36 ×78 (kick), 42 ×152 (closed hat) | 60 ×78, 65 ×152 |
| program-change channels | 1, 2, 5 — each voice's own | 1 only — all four addressed to channel 1 |
| `%%MIDI control 7` | 4 emitted | 4 dropped, announced on stdout while the call returns |

`%%MIDI drummap` is gone, so a kick and a hi-hat arrive as a hi bongo and a high
timbale: not a quieter kit, a **different instrument**. The inline `[Q:]` is
gone, and because abcjs bakes the change into note durations the playback
seconds still agree (117.89 against 117.95) — the loss is inaudible and total to
anything that reads the tempo map. Second file, `boucle-de-minuit-8.abc`, same
loss: `%%MIDI drummap E 36` renders as 32 hits at 64.

**What did NOT happen, because a claim that overshoots is worth less than one
that holds:** written dynamics are *not* dropped — `!p!` and `!f!` produce a
velocity spread in both. `%%MIDI channel 10` *is* honoured. Only the four losses
above are measured; everything else stays unmeasured rather than asserted.

So ABC → MIDI is now **an edge with two providers**, `ABC_TO_MIDI_PROVIDERS`,
each carrying what it holds, what it drops, and when to prefer it. It is still
not in `CAPABILITY_EDGES` and `IN_PROCESS` is unchanged — Miadi has ABC → MIDI.
The honest statement is *two implementations, one of which loses these four
things*, never *a capability the host may lack*.

## Four rules, enforced in code

Learned rendering eleven pieces through the atelier's shell pipeline. Each one has a test
that fails if the enforcement is removed.

1. **An exit code is not a verdict.** `abc2midi` exits 0 while printing its
   errors — reproduced here on 4.88 with an unclosed chord: exit 0, `Error in
   line-char 7-10`, and 122 bytes of plausible MIDI on disk. `runStep` reads
   what the tool printed and fails on it. Known-harmless lines are allowlisted
   by name, never by loosening the scan.
2. **Nothing is piped.** A pipeline's exit status is the last command's, so a
   failure in the middle disappears and a filter truncates the evidence.
   `runLogged` spawns with `stdio` pointed at an open file descriptor — not
   `"pipe"` — and reads the log back.
3. **A measurement that fails after the artefact exists is not a failure.**
   `identify -format '%w %h'` prints no trailing newline; under `set -e` that
   killed a run *after* the PNG had already been written. `parseDimensions` is
   newline-agnostic and an unreadable measurement downgrades to
   `measured: false` instead of throwing.
4. **A failed step retracts its own output.** The fourth, found in the shell
   script rather than handed down: on the error-in-stdout path it deletes the
   `.mid` before exiting. A poisoned artefact left on disk is consumed happily
   by the next step, so every failure path here deletes what it wrote.

And the one all four serve: **a file of zero bytes written by a tool that
reported success is a failure**, and every step stats its artefact to prove
otherwise.

## Where the soundfont list came from

`@miadi/orpheus-atelier` does **not** carry one; its surface is register plans, spectral verdicts, modes, the GM drum map, provenance
and the consent ledger. `SOUNDFONT_SEARCH` here is transcribed from the
atelier's shell pipeline, which was its only home. It is a documented fallback
search, not a silent assumption: `MIADI_SOUNDFONT` wins, `JAMAI_SOUNDFONT` and
`ATELIER_SOUNDFONT` are read for compatibility and never written, and when
nothing is found the refusal prints every path it tried, in order.

## Not browser-safe, on purpose

The default entry point reaches `node:child_process` and `node:fs`, because the
seat it fills **is** the process boundary. `@miadi/orpheus-core` stays pure and is
tested for it; this is the opposite half and says so. The declaration alone —
types, capability edges, the measured diff — imports with no node builtin at all
through the `./render` subpath, and a test asserts that.

## What it owns

| concern | why here |
|---|---|
| the **publish contract** | one verb, so a melody enters Miadi the same way every time |
| the **catalog** | `melodies.json` is the critical memory object; the catalog must stay rebuildable from the artifact folder alone |
| **lineage** | mentorship between musicians and agents must survive. `Lineage.mentors` makes credit a record, not a paragraph |
| **consent** | `ConsentDecision` is shaped — `by`, `scope`, `granted`, `at` — because an under-typed consent record is worse than an absent one. An empty array is a true statement: *nothing has been permitted yet* |

## Reindex is separable on purpose

`publish()` and `reindex()` are two verbs. The earlier publishing tool's most valuable
property is that the catalog rebuilds from the artifact folder alone. An absorption
that fuses publishing and indexing loses that quietly, and nobody notices until a
folder needs rebuilding.

## Two container-of-record shapes exist

`@miadi/orpheus`'s `fileStore` writes **one JSON per melody** via `melodyFileName()`;
the earlier publishing tool keeps a **single `melodies.json`**. This package names both and
settles neither; that is a migration decision still to be made.

## Non-goals

- does not render ABC in-process — `@miadi/orpheus-abcjs` does, and `abc2midi` is
  reached only as its second provider, for ABC that carries `%%MIDI` directives
- does not serve
- does not replace the earlier publishing tool before parity
- **does not decide whether `Melody` is an artefact kind or a label**

## Status

**The render seat is filled; `Resonator` is still a contract.** `publish()` and `reindex()`
have no implementation, and the catalog, lineage and consent half is unchanged from 0.1.0.
The package is not published to npm: it carries the name of a contributor's musical agent,
and publishing it is his word to give.
