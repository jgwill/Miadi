# `@miadi/jeremyai`

**The melodic resonator layer.** Publish a melody from ABC and keep its catalog,
lineage and consent. ESM only. **Not published — `private: true`.**

`JeremyAI` is not a new name. `data/GlyphMap.json` already carries it as the 🎵
**Melodic Resonator**, domain *Musical Pattern Recognition*, resonance *"Rhythm,
harmony, sonic memory"*. This package gives that symbol a surface.

## What it does NOT own, which is most of the pipeline

This is the part worth reading first, because the package was designed once
without it and had to be rebuilt.

| step | who does it |
|---|---|
| ABC → MIDI | **`@miadi/ava8-abcjs@0.3.1`** — `abcToMidiBytes` |
| ABC → score | **`@miadi/ava8-abcjs@0.3.1`** — `renderScoreToSvgString` |
| the melody record + storage | **`@miadi/ava8@0.3.1` `./server`** — `Melody`, `MelodyStore`, `melodyFileName` |
| MIDI → audio, audio encode | **the seam** — `./render`, satisfied by an external binary |
| serving | **a deploy target.** Outside this package |

Verified 2026-08-08: all four `@miadi/ava8*` are published at `0.3.1`, and the ABC
path runs headless in bare node — `runWithDom` reaches for JSDOM only when a
`ReferenceError` names a DOM global.

So `./render` names **two** capabilities, not four, and exports `IN_PROCESS` so no
future reader concludes Miadi has no ABC→MIDI. It does.

## Why this name and not `@miadi/melody`

`jgwill/miadi-orchestration-kit#39` poses the target package as a fork —
`@miadi/melody` or `@miadi/jeremyai`. Both look like naming choices. Only one is.

On `miadisabelle/gmtermux#46`, JamAI's position is that Melody, Composition,
Episode and Chronicle are **one artefact sampled at four durations**, and that
`type` should stay a *label*, not a branch in the logic. `@miadi/melody` would put
an artefact type into a package name while the platform is still deciding whether
that type exists. `jeremyai` names a **resonator role** Miadi already ships.

**And the correction that matters more than the choice:** the vocabulary was never
virgin. `@miadi/ava8@0.3.1` already publishes `Melody`, `MelodyStore`,
`MelodyStoreKind`, `normalizeMelody`, `melodyFileName` and `InvalidMelodyError`.
So the real risk was never staking a contested word — it was **forking a published
spelling**. `CatalogEntry extends Melody`, reusing ava8's record rather than
minting a second one, so whichever way `#46` lands there is one name to move.

**`gmtermux#46` is open. William and Jerry rule it — not this package.**

## What it owns

| concern | why here |
|---|---|
| the **publish contract** | one verb, so a melody enters Miadi the same way every time |
| the **catalog** | `#39` names `melodies.json` *the critical memory object*; the catalog must stay rebuildable from the artifact folder alone |
| **lineage** | `#39` asks that EchoThreads / JeremyAI mentorship survive the absorption. `Lineage.mentors` makes credit a record, not a paragraph |
| **consent** | `ConsentDecision` is shaped — `by`, `scope`, `granted`, `at` — because an under-typed consent record is worse than an absent one. An empty array is a true statement: *nothing has been permitted yet* |

## Reindex is separable on purpose

`publish()` and `reindex()` are two verbs. The transition form's most valuable
property is that the catalog rebuilds from the artifact folder alone. An absorption
that fuses publishing and indexing loses that quietly, and nobody notices until a
folder needs rebuilding.

## Two container-of-record shapes exist

`@miadi/ava8`'s `fileStore` writes **one JSON per melody** via `melodyFileName()`;
the transition form keeps a **single `melodies.json`**. This package names both and
settles neither — `rispecs/jamai-melody-to-jeremyai.spec.md` §3 holds it as a
migration decision. Silence was the one option not available.

## Relationship to the two cited precedents

What is borrowed from `@miadi/plan-insight` is its **provenance discipline** — the
external tool is a transition form, named in a `PROVENANCE.md`, and nothing gets
deleted before parity is proven. Not its shape: `plan-insight` is twelve source
files, eight tests, a `bin` and two real dependencies.

What is borrowed from `@miadi/voice` is one sentence — *re-home the behavior, do
not vendor the standalone app*. Not its structure: `voice` ships its engine inside
`files` and has no build step.

## Non-goals

- does not render ABC — `@miadi/ava8-abcjs` does
- does not serve
- does not replace the transition form before parity
- **does not decide whether `Melody` is an artefact kind or a label**

## Status

**Stub.** Types and contract only, no implementation, `private: true` so `npm
publish` fails hard. Removing that one line is the "when told".

```
npm test    # 7 contract tests, green
```

## The strongest argument against this package

It specifies a convergence for a capability Miadi has largely shipped. `@miadi/ava8`
already renders, stores and serves a player page; if the goal is publishing a melody
today, the shortest path is an ava8 subcommand and no new package. The counter is
the middle rows above — lineage and consent exist nowhere in ava8, ava8's charter
stops where the audio toolchain begins, and its `ABSORPTION-CONTRACT.md` freezes its
surface for a *different* absorption with a different consent-holder.
