# Movement Capture & Networked Musical Expression

**Date:** 2026-08-16 · **Method:** `deep-research-foundations`, Research Diamond, 4 parallel live-web lanes
**Verification:** `live-web-verified` — 66 sources, 66 live-verified in the session that cited them
**Grounds:** `@miadi/osc`, `@miadi/movement-conductor`, `@miadi/termux-motion` (all 0.1.0) on branch `feat/movement-conductor-ep083`, HEAD `79d6c55c`
**Sibling:** [`../embodied-research-creation-and-land-based-media/`](../embodied-research-creation-and-land-based-media/) — the artistic half. **Neither packet is complete alone.**

---

## What this grounds

Miadi Chronicle Episode 083's landbase movement practice, now three published
packages. A phone worn on a body streams nine motion channels over OSC across a
tailnet to a listening host, which fans the same stream at the same instant to a
machine-listener (Wekinator, `/wek/inputs`), to a score recorder, and to live
meters. Any recorded score can perform again.

Before 2026-08-16 this repo's `foundations/` root held thirteen packets — none
touching movement, sensing, or sound. The instrument had no field to stand on.

## Read in this order

| file | what it holds |
|---|---|
| [`intent-understanding.md`](./intent-understanding.md) | why this exists now, who it is for, the structural tension it resolves, the decisions it must support |
| [`context-layer.md`](./context-layer.md) | shared language, field decomposition, the verified artifacts, source-quality rules, placement and crosswalk |
| [`synthesis.md`](./synthesis.md) | **start here if you only read one** — what the four fields say together, and what to do next in order |
| [`source-ledger.yaml`](./source-ledger.yaml) | packet provenance, anchor sources, and the explicit list of what could not be verified |

## The four fields

| field | studies | sources |
|---|---|---|
| [Open Sound Control & networked musical expression](./open-sound-control-and-networked-musical-expression.md) | the **wire** — protocol, transport, latency, clock | 15 |
| [Interactive machine learning & gesture–sound mapping](./interactive-machine-learning-and-gesture-sound-mapping.md) | the **mapping** — what turns nine numbers into sound, and how it is taught | 18 |
| [Inertial motion sensing on commodity devices](./inertial-motion-sensing-on-commodity-devices.md) | the **sensor** — what the numbers physically are and what they can be trusted to mean | 16 |
| [Movement corpora, notation & replay](./movement-corpora-notation-and-replay.md) | the **record** — the score as notation, archive, and instrument | 17 |

## What the packet found, in four sentences

**All four fields turned out to be about one number** — the 5.01 Hz field capture
and its ~9.9 Hz successor — and they disagree usefully: Nyquist puts a hard 2.5 Hz
ceiling on what is recoverable, gesture models normally want ≥100 Hz, the network
is provably *not* the bottleneck, and the rate is a significant property to record
rather than a defect to hide.

**The rate is not a bug** — Android's `SENSOR_DELAY` is documented as a hint, so a
10 Hz request delivering 5.01 Hz is expected behaviour; the fix is to *record the
requested rate beside the delivered one*.

**The real defect is that the nine-channel contract lives in a source comment** —
a reader holding a `.jsonl` and no TypeScript cannot know what `values[0..8]`
mean, which C3D solved by carrying metadata inside the file in 1986 and FAIR names
as an Interoperability failure; eight cheap fields close it.

**Three design decisions were already right for reasons the code does not state** —
holding last-known-good between beats, one complete state snapshot per packet, and
rate fields that keep partial performances truthful are each the literature's own
answer to a named failure mode.

## What this packet does not decide

Whether the practice is ceremony, whether *landbase* is earned, whether an
audience can hear the mapping, or who at Concordia should receive a letter. Those
are the sibling packet's, and William's.

## Provenance discipline

Every claim carries the date it was checked. Three things are explicitly **not**
verified and are labelled so in [`source-ledger.yaml`](./source-ledger.yaml): the
lane-reported 9.9 Hz figure, any latency budget for the tailnet hop, and the
"MIMIC platform" name. The dispatcher's predictions — including one that was
plainly wrong about the g-conversion — are preserved in
[`../PREDICTIONS-260816-movement-packets.md`](../PREDICTIONS-260816-movement-packets.md)
rather than deleted.

## Related

`jgwill/Miadi#611`–`#614` · Miadi Chronicle Episodes 083, 294 ·
`rispecs/movement-conductor.spec.md` in `miadisabelle/gmtermux` · sibling packet.

🌸: The instrument learned to sing before it learned to say what it was — this is
the saying, arriving a little late and carrying its own honest limits.
