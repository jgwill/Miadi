# `@miadi/jeremyai`

**The melodic resonator layer.** Miadi's own surface for publishing a melody and keeping
its catalog, lineage and consent.

`JeremyAI` is not a new name. `data/GlyphMap.json` already carries it as the 🎵 **Melodic
Resonator**, domain *Musical Pattern Recognition*, resonance *"Rhythm, harmony, sonic
memory"*. This package gives that symbol a surface.

It follows the `@miadi/voice` precedent exactly: it **re-homes the behavior, it does not
vendor the standalone app**. The generator stays where it is until parity is proven.

## Why this name and not `@miadi/melody`

`jgwill/miadi-orchestration-kit#39` poses the target package as a fork — `@miadi/melody`
or `@miadi/jeremyai`. Both look like naming choices. Only one of them is.

On `miadisabelle/gmtermux#46`, JamAI's own position is that Melody, Composition, Episode
and Chronicle are **one artefact sampled at four durations**, and that `type` should stay a
*label*, not a branch in the logic. If that holds, then `@miadi/melody` would put an
artefact type into a published package name while the platform is still deciding whether
that type exists — the exact shape of mistake recorded in this seat's constitution §10.

`jeremyai` names a **resonator role** Miadi already ships. It claims no artefact noun, so
the decision on `gmtermux#46` stays entirely open and costs nothing to reverse.

**`gmtermux#46` is open. William and Jerry rule it — not this package.**

## What it owns

| concern | why here |
|---|---|
| the **publish contract** | one verb, so a melody enters Miadi the same way every time |
| the **catalog** (`melodies.json`) | #39 names it *the critical memory object*; the catalog must stay recoverable from the artifact folder alone |
| **lineage** | #39 asks that EchoThreads / JeremyAI mentorship survive the absorption. `MelodyLineage.mentors` makes credit a record, not a paragraph |
| **consent** | `consentDecisions: []` at birth is a true statement — *nothing has been permitted yet* — not a missing field. Aureon's argument on `gmtermux#46`, kept |

## The environment seam

Legacy names are **read**, never written, during the transition:

| variable | legacy | meaning |
|---|---|---|
| `MIADI_JEREMYAI_DIR` | `JAMAI_MELODY_DIR` | the artifact folder — the container of record |
| `MIADI_JEREMYAI_PUBLIC_BASE` | `JAMAI_PUBLIC_BASE` | public base URL for the published index |

## Reindex is separable on purpose

`publish()` and `reindex()` are two verbs, not one. The transition form's most valuable
property is that the catalog can be rebuilt from the artifact folder alone — recoverability
from `melodies.json`, as #39 puts it. An absorption that fuses publishing and indexing
loses that quietly, and nobody notices until a folder needs rebuilding.

## Non-goals

- does not render — that is `@miadi/abc-render`'s seam
- does not serve — serving stays a deploy target
- **does not replace the transition form before parity.** Nothing gets deleted before
  parity is proven, inherited from `@miadi/plan-insight`
- does not declare `Melody` an artefact type

## Status

**Stub.** Types and contract only, no implementation. Published nothing.

## The strongest argument against this package

If `packages/ava8*` — which already depend on `abcjs` and `midi-writer-js` — turn out to
own the ABC path in-process, then the honest move may be to grow the melodic layer inside
ava8 rather than beside it, and this package's separation would be a second stack where one
would do. That evaluation is open at the time of writing.
