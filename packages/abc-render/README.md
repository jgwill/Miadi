# `@miadi/abc-render`

**The render seam for ABC notation.** One boundary, named: the contract between Miadi
and the external toolchain that turns ABC source into a score, a MIDI file and audio.

This package **renders nothing**. It is types and a contract, in the shape
`@miadi/plan-insight` uses for `/opt/binscripts` — the external tool stays the generator
of record until parity is proven, and this package makes the seam explicit so both sides
can be held to one shape.

## Why it exists

`jgwill/miadi-orchestration-kit#39` asks how the JamAI melody capability rises into Miadi.
Its own reading of the transition form is a three-way split:

| part | what it is | where it lands |
|---|---|---|
| **generator** | `bin/jamai-publish-melody`, shelling to `abc2midi` / `fluidsynth` / `lame` / `ffmpeg` / `abcm2ps` | **this package's seam** |
| **artifacts** | `.abc` `.mid` `.mp3` `.svg`, `melodies.json`, `index.html` | `@miadi/jeremyai` |
| **serving** | any static web server pointed at the artifacts folder | stays a deploy target |

Keeping the generator behind an interface is what lets the artifact layer be written now,
against a contract, without moving anyone's rendering code.

## The environment seam

Mirroring `MIADI_PLAN_INSIGHT_BIN`:

| variable | meaning |
|---|---|
| `MIADI_ABC_RENDER_BIN` | the generator of record. Unset, or pointing at the transition-form script, means the prototype is authoritative. |
| `MIADI_SOUNDFONT` | soundfont for `midi-to-audio`. |
| `JAMAI_SOUNDFONT` | read for compatibility with the transition form. |

## Capabilities, not binaries

A host is *probed*, not assumed. `capabilities()` returns which of `abc-to-midi`,
`midi-to-audio`, `audio-encode`, `abc-to-score` it can actually satisfy, and a
`RenderResult` reports `unmet` rather than failing whole — an honest partial render is a
truthful result, not an error.

## Non-goals

- writes no files
- does not own the published catalog (`melodies.json` belongs to `@miadi/jeremyai`)
- does not serve anything
- **does not define an artefact type.** Whether `Melody` is a kind or a label is an open
  decision on `miadisabelle/gmtermux#46`. This package does not vote, and its name claims
  a *notation format*, not an artefact noun.

## Status

**Stub.** Contract only, no adapter yet. The first adapter should wrap the transition form
so parity is measurable before anything is rewritten.
