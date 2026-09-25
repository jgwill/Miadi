# @miadi/musical-composition

The studio's musical composition domain: its name and vocabulary.

In the Miadi stack, this package belongs to the studio. A **musical composition** is a musician's artifact: the songwriting layer of a
piece — key, capo, tempo, sections, chords — together with the MIDI takes and
other captures a studio gathers around it. This package is where that domain
lives in the Miadi workspace: its name, its vocabulary, and eventually its
studio code.

## The three roles, fully separated

Three roles were once entangled in one package. They are now separate so they are not
confused:

| Role | Package |
| --- | --- |
| **Studio artifact domain** (this package) | `@miadi/musical-composition` |
| Migration weaver — legacy composition folders → chronicle episodes (transitional) | `@miadi/musical-composition-to-episode` |
| The device act of capturing | `@miadi/capture`, `@miadi/capture-client` |

**musical-composition is not capture.** A simple voice memo, a video take, a
MIDI capture — those are takes in the capture domain. This domain owns what a
studio makes *of* captures: the composed, songwriting-layered artifact. It will
consume `@miadi/capture-client` for its capture needs — that wiring is future
work; today this package depends on neither `@miadi/capture` nor
`@miadi/capture-client`, and this README says so honestly.

**musical-composition is not the migration weaver.** The code that reads a
legacy composition folder and weaves its provenance into a chronicle episode lives at
`@miadi/musical-composition-to-episode`, transitional tooling whose "composition" refers to
the legacy source format, not to this domain.

## Songbird belongs here

**Songbird — sing a phrase, see its notes, get a MIDI — belongs to this domain.** It helps
create musical elements for film. Do not confuse it with the capture domain's `midi` kind:
`@miadi/capture` ingests a MIDI take that already exists on a device (origin `captured`);
Songbird *authors* MIDI from a sung phrase (origin `authored`/`derived`), which is a studio
act. It runs elsewhere today, and will move here with the studio code.

## What exists today

Vocabulary, and nothing more:

```ts
import { MUSICAL_COMPOSITION_DOMAIN, SONGWRITING_LAYER } from "@miadi/musical-composition"
```

`src/index.ts` exports the domain name and the songwriting layer, nothing more: no studio code
yet. Beyond that vocabulary there is nothing here worth installing.

## What is coming

A studio app, where a musician works a piece, will relate to this domain, and this package is
where its shared domain code will live. That app's shape is not decided.
