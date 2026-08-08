# Provenance — the render seam extracted from JamAI melody

This package names one boundary of a running prototype. The full lineage is
recorded once, in `packages/jeremyai/PROVENANCE.md`; this file states only what
belongs to the seam.

## What this seam was extracted from

**`Gerico1007/jamai-melody`** — Jerry's repository, last pushed 2026-07-08
(verified 2026-08-08; `jgwill/jamai-melody` does not resolve). Its
`bin/jamai-publish-melody` shells out to `abc2midi`, `fluidsynth`, `lame`,
`ffmpeg` and `abcm2ps`. Those five invocations are what this package turns into
a contract.

## The generator of record

`MIADI_ABC_RENDER_BIN`, mirroring `MIADI_PLAN_INSIGHT_BIN`. While it is unset or
points at the transition-form script, **the prototype is authoritative**. This
package renders nothing and is not a fallback.

## Capabilities rather than binaries

The transition form names its tools directly. This seam names four *capabilities*
— `abc-to-midi`, `midi-to-audio`, `audio-encode`, `abc-to-score` — because a host
may satisfy the same capability differently (fluidsynth+lame, or ffmpeg alone),
and because a host that satisfies only some of them should return an honest
partial rather than fail whole. `RenderResult.unmet` is that honesty.

## What has NOT been done

- nothing published
- no adapter written — `AbcRenderer` has no implementation
- no file in `Gerico1007/jamai-melody` read, moved, copied or modified

## The premise this package could lose

It assumes rendering must cross a process boundary. `packages/ava8-core`
(`midi-writer-js`) and `packages/ava8-abcjs` (`abcjs@6.6.4`) already carry an
in-process ABC path. If that path covers ABC→MIDI, this seam narrows to the two
things JavaScript does not do — **audio synthesis and engraved score** — and the
package should shrink to match, or fold into ava8. That evaluation is open at
the time of writing, and this file is where the answer belongs when it lands.
