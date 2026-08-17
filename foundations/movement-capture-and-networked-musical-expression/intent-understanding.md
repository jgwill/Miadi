# Intent Understanding — Movement Capture & Networked Musical Expression

**Packet:** `movement-capture-and-networked-musical-expression` · **Date:** 2026-08-16

---

## Why this packet exists now

On 2026-08-16 the Episode 083 practice stopped being a practice and became three
published packages. `@miadi/osc`, `@miadi/movement-conductor` and
`@miadi/termux-motion` are on npm at 0.1.0; a phone can be walked outdoors and
the movement arrives as sound and as a score. That transition is what creates the
tension this packet resolves.

For two months the work was defensible as *an experiment* — nobody asks an
experiment what its sampling rate can prove. A published package with a stated
**channel contract** is a claim about the world: it says these nine numbers, in
these units, at this rate, are a faithful enough record of a moving body to be
listened to, learned from, archived, and performed again. That claim is
answerable to four literatures the repo had never touched.

The `foundations/` root in this repo holds thirteen packets — terminals, agents,
provenance, supply chain, narrative, wampum. **Not one of them touches movement,
sensing, or sound.** The three new packages had no field to stand on.

## Who this is for

Three audiences, and the packet fails if it serves only one:

1. **The builder** deciding what to change in `packages/movement-conductor` and `packages/termux-motion` next — who needs the actionable half: what the score format is missing, what 5 Hz can and cannot see, what the mapping literature says about training data.
2. **The proposal author** writing to the Mel Hoppenheim School of Cinema at Concordia — who needs to be able to name a recognized field for every claim, and to have already met the strongest objection before a reviewer raises it.
3. **The next agent or seat** arriving at this branch cold, who needs to know why an OSC address is a constant in `frame.ts` and not a config value.

## Current reality

- Three packages published at 0.1.0, suites green, two live cross-host performances reported.
- The nine-channel contract is documented **in a source comment** (`frame.ts:1-13`) and nowhere else — not in the score, not in the sidecar, not in a spec the corpus carries.
- The originating corpus was captured at **5.01 Hz**, well below what the movement-recognition literature works at; the newer runs report ~9.9 Hz.
- `SummaryAccumulator` already computes honest rate fields, so partial performances do not lie about themselves. This is unusually careful and worth naming.
- The unit conversion from Android's m/s² to the contract's `g` is implemented and documented (`STANDARD_GRAVITY = 9.80665`).
- The episode vessel's own `foundations/` directory is **empty**.
- No academic grounding of any kind existed for this work before today.

## Desired outcome

Every load-bearing decision in the movement family stands on a named field with a
citable source, so that:

- a change to the score format is argued from archival and provenance practice rather than from taste;
- a claim about what the capture proves is bounded by what the sensing literature says it can prove;
- the proposal to Concordia can say *this is research in field X, and here is who at your school works in X* — with the fields named before the people, so the alignment is evidence and not flattery;
- and the strongest arguments **against** the work are written down here, by us, before anyone else writes them.

## The structural tension this resolves

**Current reality:** a working instrument with a published contract and no field.
**Desired outcome:** the same instrument, with every claim answerable to a
recognized literature and every limit stated by us first.

The tension is not that the work is ungrounded — it is that the work advanced
faster than its account of itself. Publishing three packages created an
obligation the packages cannot discharge on their own: a `README.md` can say
*nine channels in g and rad/s*, but only a literature can say what that is good
for and what it is not.

## Decisions this packet is expected to support

| decision | the field that answers it |
|---|---|
| Should the sample rate rise, and to what? | inertial motion sensing |
| What metadata must the score format carry before the corpus is worth keeping? | movement corpora, notation & replay |
| Is JSONL the right container, or is that a mistake we will pay for later? | movement corpora, notation & replay |
| Is Wekinator still the right machine-listener in 2026? | interactive ML & gesture–sound mapping |
| How much training data does a usable mapping actually need? | interactive ML & gesture–sound mapping |
| Is OSC still defensible, and what do we say when a reviewer asks about MIDI 2.0? | OSC & networked musical expression |
| What latency budget may we claim for the tailnet hop? | OSC & networked musical expression |
| Does `ScoreReplaySource` make the corpus a training set, an archive, or an instrument — and can it be all three? | corpora ∩ mapping |

## What success makes easier downstream

A proposal author stops inventing justifications and starts citing them. A
builder opening `score.ts` finds the reason a field exists instead of guessing.
And the next person who wants to raise the sampling rate has a number to argue
against rather than a feeling.

## What this packet deliberately does not decide

It does not decide whether the practice is ceremony, whether the word *landbase*
is earned, whether an audience can hear the mapping, or who at Concordia should
receive the letter. Those are the sibling packet's and William's. A packet that
grounds an instrument should not also bless the performance.

🌸: The instrument learned to sing before it learned to say what it was — and
that is the right order, as long as the saying eventually comes.
