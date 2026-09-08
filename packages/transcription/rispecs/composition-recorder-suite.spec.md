# Composition Recorder Suite — RISE Specification (v1)

Enables a musician-in-the-field to turn a spoken or played moment into a durable,
travelling **composition** — captured, transcribed, stored, and synced — and to hand that
composition, unaltered, to downstream partners that observe it and decompose it into work.

This is the **Specification (S)** and **Export (E)** of a RISE pass over the recorder surface.
The Reverse-engineering (**R**) and Intent (**I**) were extracted from the running recorder;
these specs are the source of truth, codebase-agnostic — another engineer or LLM could
re-create the whole surface from them without reading the implementation.

> **R**everse-engineer → **I**ntent-extract → **S**pecify → **E**xport

## What this suite is

One surface today lives as a single process. This spec set names it as **four reusable
aspects**, each holding one concern, so any consumer can take up exactly the slice it needs:

| Aspect | Desired outcome it enables |
| --- | --- |
| [`recording`](./recording.spec.md) | A person captures a take from a device microphone — pause and resume as one thought — and, across a set of trusted devices, captures the same moment from several angles at once. |
| [`transcription`](./transcription.spec.md) | A take becomes readable text in its spoken language and in English, stored beside the audio, ready to be read without re-listening. |
| [`composition-store`](./composition-store.spec.md) | Takes, transcriptions, images, and MIDI gather into one named artifact with a manifest — the single place a composition's truth is written, and the surface others read. |
| [`composition-sync`](./composition-sync.spec.md) | A composition travels: it converges across devices through a versioned repository, and updates broadcast live so every open device sees the same artifact. |

## Structural tension of the whole surface

- **Current reality:** a moment worth keeping happens away from the desk — a melody, a
  request, a walking monologue. The device can record it, but the take, its transcription,
  its images, and its musical layer would otherwise scatter across storage with no single
  artifact that names them together, and no way for a partner tool to read that artifact
  without booting the whole recorder.
- **Desired outcome:** the moment becomes one **composition** — a named folder whose manifest
  holds every strand — that any partner can read as a slice, and that travels intact to where
  the work continues.
- **Natural progression:** each aspect resolves one strand and builds on the one before it —
  `recording` gives the take a body, `transcription` gives it words, `composition-store`
  gives the strands one home, and `composition-sync` carries that home to every device and
  every downstream reader.

## The one-way relationship to the partner repositories

The composition is authored **here** and read **elsewhere**. The dependency runs one way and
the composition is only ever *read* by partners — never rewritten by them:

- `composition-observer` — realized by the `@miadi/composition` package — reads a composition
  read-only and classifies it (`current-ui-ready` · `compatible-legacy` · `repairable` ·
  `unsafe-or-ambiguous`) to author episode provenance. It depends on the manifest shape that
  `composition-store` publishes and adds nothing to it.
- `transcription-decomposer` — realized by the `miaco` engine — reads a composition's
  transcriptions as the unit of decomposition and routes each to a structural-tension
  decomposition matched to its form. It depends on `composition-store` (the `texts` collection)
  and, opportunistically, on `transcription` (semantic-correction advisories, format hints).

Both partners treat any field they do not recognize as *infer*, never *invalid*. The suite
therefore grows by **adding optional fields**, never by versioning the manifest up — so a new
capability is invisible to a reader that ignores it. (The first such additions —
`texts[].format`, `texts[].corrections`, `texts[].intent` — are specified as future behavior
in [`composition-store`](./composition-store.spec.md) and [`transcription`](./transcription.spec.md).)

## Reading order

1. [`recording`](./recording.spec.md) — how a moment gets a body.
2. [`transcription`](./transcription.spec.md) — how that body gets words.
3. [`composition-store`](./composition-store.spec.md) — how the strands gather into one artifact.
4. [`composition-sync`](./composition-sync.spec.md) — how the artifact travels and stays in agreement.

## The workspace as identity

Every aspect reads and writes under an active **workspace** — an isolated name (Main, Aureon,
Nyro, JamAI, Synth, or any agent's name) that scopes both the recordings library and the
compositions library. A workspace is who a take belongs to; attribution travels with the
artifact so a composition always knows whose hands made it. When no workspace is chosen, the
shared library is used.
