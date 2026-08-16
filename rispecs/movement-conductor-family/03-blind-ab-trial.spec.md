# 03 — The blind A/B, shipped as a trial

> Status: **proposed** · Size: **L** (new package) — but see *the cheaper first move* · Breaking: **no**
> Master: [`SPEC.md`](./SPEC.md) §3.4 · Grounds: `foundations/embodied-research-creation-and-land-based-media/visual-music-sonification-and-sound-from-movement.md` and that packet's `synthesis.md`

---

## Desired outcome

**The project's own falsification condition returns a result instead of remaining
a sentence.**

The condition, in the project's words: *"If the song could have been written
without the story, the central claim has not been tested."*

## Current reality

`ScoreReplaySource` (`src/replay.ts`) implements the same `MovementSource`
interface as a live capture. **Both experimental conditions are therefore already
the same sink chain with a different source.** The instrument to run this exists
today, at `3cca3868`, with no new code.

What does not exist: anything that blinds which source is active, randomizes trial
order, seals the condition log, or reveals after the vote.

## The structural tension

Two literatures say the same thing from opposite ends, and neither has been
answered:

- **Emerson & Egermann (2018)** — audiences rate acausal-seeming gesture–sound mappings *measurably worse*.
- **Fyans & Gurevich** — spectators often cannot distinguish skill from error in digital-instrument performance.

Together: the "waving at the machine" problem, doubled by sonification's own
**mapping-arbitrariness critique** — a parameter mapping carries no inherent
meaning.

And from philosophy, Erin Manning's objection: nine channels reduce movement to
measurable displacement, which is exactly what *preacceleration* was built to
contest.

**These are one objection from two ends** — that the system's stated meaning
exceeds its demonstrated meaning. An argument cannot settle it. A result can.

## The experiment

Modelled directly on Emerson & Egermann's design:

> Perform the same trained mapping twice for an audience blind to condition.
> **Condition A** — driven by the body and context that actually trained the
> mapping: *the story*.
> **Condition B** — driven by an unrelated body wearing the same sensors,
> replaying arbitrary motion through the identical trained mapping.
> Task: forced-choice or causal-rating — which performance *belongs* to the story?
> **If viewers cannot answer above chance, the song could have been written
> without the story, and the central claim fails.**

## The cheaper first move — do this before building anything

**Run it once, manually.** `ScoreReplaySource` + `Conductor` + `WekinatorSink`,
run twice with different sources, an operator who does not know the order, and a
piece of paper. That is the whole experiment for N=1.

Everything below is infrastructure for *repeatable* trials. Building it before the
first single run has ever happened is automation ahead of evidence — and that is
the strongest argument against this entire spec.

## Action steps, if repeatability is wanted

A new `@miadi/movement-trial`, or a module inside the conductor:

1. **A source-switcher** that selects condition A or B by sealed randomization, so the operator does not know which is playing.
2. **A `TrialLog` sink** recording condition, timestamp, and responses — written sealed, revealed only after the vote is entered.
3. **Reveal-after-vote** as an explicit verb, so the un-blinding is an event with a record rather than a person peeking.
4. **A trial manifest** naming the trained mapping, both source scores, and the audience protocol — so a second run is comparable to the first.

## The argument against

**The synthesis itself says the instrument already exists.** Building blinding,
logging and reveal infrastructure before a single manual run has happened is
building the second thing first. If the manual run yields a clear result, the
infrastructure may never be needed; if it yields an ambiguous one, the manual run
will have taught what the infrastructure should actually measure.

Secondary: an "unrelated body" is a second real performer, which makes
[`02-consent-as-structure`](./02-consent-as-structure.spec.md) a live dependency
rather than a theoretical one — the trial cannot ethically run at scale before
consent is a structure.

## Why it still earns a place

It is **the only proposal in this family that produces new evidence rather than
new infrastructure.** Every other spec makes the system more honest about what it
already does. This one finds out whether the central claim is true.

And it is the strongest possible ending for the Season 4 segment specified in
Episode 294: a toolset disproving — or confirming — its own claim, on camera. The
film-plan's scene 8 currently asks the question and gives no answer. **Running
this first would let it carry a result.**

## Decision

Held, in two parts. **The manual single run needs no decision and no code** — it
needs an afternoon, a trained mapping, and someone willing to not know which
source is playing. The package is a separate question that should not be answered
until the manual run has happened.

🌸: Everything else here makes the instrument more honest. This one asks it the
question it was built to be asked — and the bravest possible answer is the one
nobody has heard yet.
