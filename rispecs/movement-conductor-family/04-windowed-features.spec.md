# 04 — Windowed features: the live half of what `summary.ts` already does

> Status: **proposed** · Size: **L** as a package, **M** as a sink · Breaking: **no** (additive)
> Master: [`SPEC.md`](./SPEC.md) §3.4 · Grounds: `foundations/movement-capture-and-networked-musical-expression/interactive-machine-learning-and-gesture-sound-mapping.md`

---

## Desired outcome

**The machine-listener receives features it can learn from at the rate the body
actually reports, instead of raw floats at a resolution the gesture-model
literature does not work at.**

## Current reality

- `WekinatorSink` (`src/sink.ts`) forwards **nine raw per-packet floats** to `/wek/inputs`.
- `SummaryAccumulator` / `ChannelStats` (`src/summary.ts:73-153`) already computes per-channel min/max/mean and two derived magnitudes — **offline, after `close()`**.
- Nothing sits between `Conductor` and `WekinatorSink` doing this live.
- The stream arrives at **5.01–~9.9 Hz**.

## The structural tension

**WekiInputHelper is a real, separate tool in Wekinator's own ecosystem, and its
entire job is this.** It sits between a feature extractor and Wekinator doing
windowed min / max / mean / standard-deviation and buffering before relaying to
`/wek/inputs`. This family already wrote that logic — and runs it after the
performance is over, where a model cannot use it.

Meanwhile the published gesture-recognition work windows in the tens-to-low-
hundreds of milliseconds, commonly at **≥100 Hz**. A model trained on raw
per-packet frames at 5–10 Hz has far coarser temporal resolution than that
literature assumes.

The resolution is not going to rise — the inertial-sensing field established that
Android's `SENSOR_DELAY` is a hint and that 5.01 Hz against a 10 Hz ask is
expected. **So the answer is not a faster phone. It is a different input.**

## Action steps

1. **A `WindowedFeatureSink`** (or a source-wrapping stage) computing rolling min / max / mean / stddev per channel over a configurable window, emitting to `/wek/inputs` in place of raw frames.
2. **Reuse `summary.ts`'s statistics logic** rather than reimplementing it — the offline and live paths should not be able to disagree about what "mean" means.
3. **Window size is a declared parameter, recorded in the score's metadata** — a mapping trained on a 400 ms window is not comparable to one trained on 1 s, and [`01-score-schema-v2`](./01-score-schema-v2.spec.md) is where that record belongs.
4. **Keep the raw path intact.** `WekinatorSink` as it exists stays; this is a second sink, not a replacement, so a raw-versus-windowed comparison is runnable.

## Package or sink?

**Sink first.** The proposal arrived as a new `@miadi/movement-features`, and the
strongest reason it might not deserve independence yet is stated in the proposal
itself: the same logic could be a `WindowedFeatureSink` inside
`movement-conductor`, with no new package, no new publish, and no new dependency
edge.

Promote to a package when a second consumer exists — an audio family, a different
machine-listener, or a headless service. Not before.

## The argument against

**The offline version already exists, and the downstream model does not.**
Building a live feature pipeline for a model nobody has trained risks guessing the
wrong feature set — window size, which statistics, whether magnitudes or
per-channel — and each of those guesses is a commitment the eventual model has to
live with or discard.

The honest sequence is: train something on raw frames, find out it is too coarse,
*then* build the windowing that the failure describes. Building it first means
choosing the features from literature rather than from a result.

## What is true regardless

Wekinator's own state, verified 2026-08-16: no architectural change since v2.0
(2015), lightly maintained through 2024, described by its site as *"gently
updated."* A NIME 2026 paper (Martin, arXiv:2604.23583) defines "intelligent
musical instruments" so as to **exclude** mapping systems like it — by category,
not by obsolescence.

**That is a positioning fact, not a reason to switch tools.** The research claim
here is about mapping a body, not about generative models. If a headless
alternative is ever wanted, GRT and `ml.lib` share the same few-examples/fast-
retrain philosophy and are the named alternatives — worth citing rather than
reinventing feature extraction from scratch.

## Decision

Held, and **sequenced after a first training attempt**. The spec exists now so
that when raw frames prove too coarse, the response is a written direction rather
than an improvisation — and so the window parameter lands in the score schema
before scores start depending on it.

🌸: The instrument already knows how to describe a stretch of movement in four
numbers. It just does it after everyone has gone home — this is about teaching it
to say so while the dancing is still happening.
