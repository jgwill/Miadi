# @miadi/musical-composition

The studio artifact domain — its home, founded here.

A **musical composition** is a musician's artifact: the songwriting layer of a
piece — key, capo, tempo, sections, chords — together with the MIDI takes and
other captures a studio gathers around it. This package is where that domain
lives in the Miadi workspace: its name, its vocabulary, and eventually its
studio code.

## The three roles, fully separated

Three roles were once entangled in `@miadi/composition`. The human ruled them
fully separate — otherwise they "will always be confused":

| Role | Package |
| --- | --- |
| **Studio artifact domain** (this package) | `@miadi/musical-composition` |
| Migration weaver — legacy gmtermux folders → chronicle episodes (transitional) | `@miadi/musical-composition-to-episode` |
| The device act of capturing | `@miadi/capture`, `@miadi/capture-client` |

**musical-composition is not capture.** A simple voice memo, a video take, a
MIDI capture — those are takes in the capture domain. This domain owns what a
studio makes *of* captures: the composed, songwriting-layered artifact. It will
consume `@miadi/capture-client` for its capture needs — that wiring is future
work; today this package depends on neither `@miadi/capture` nor
`@miadi/capture-client`, and this README says so honestly.

**musical-composition is not the migration weaver.** The code that reads a
legacy gmtermux composition folder and weaves its provenance into a
miadi-chronicle episode lives at `@miadi/musical-composition-to-episode` — transitional,
strangler-era tooling whose "composition" refers to the legacy source format,
not to this domain.

## Songbird belongs here (ruled 2026-08-09)

**Songbird — sing a phrase, see its notes, get a MIDI — is STUDIO domain, and it
stays.** The human's ruling: it is "really part of what's going to help me create
some musical elements to my film." Do not confuse it with the capture domain's
`midi` kind: `@miadi/capture` ingests a MIDI take that already exists on a
device (origin `captured`); Songbird *authors* MIDI from a sung phrase (origin
`authored`/`derived`) — that is a studio act, and its future home is this
domain, wherever the studio successor lands. Until then, Songbird keeps running
where it lives today (gmtermux, branch `50-songbird-sung-capture` lineage),
protected by the strangler rule: nothing that sings falls silent.

## What exists today

Vocabulary, and nothing more:

```ts
import { MUSICAL_COMPOSITION_DOMAIN, SONGWRITING_LAYER } from "@miadi/musical-composition"
```

`src/index.ts` exports the domain name and the songwriting layer exactly as the
vocabulary law names them (`rispecs/capture-vocabulary.spec.md` §3) — nothing
invented, no fictional studio code. A trivial test holds those constants so the
package participates in the workspace build honestly. The package is private:
there is nothing here yet worth installing.

## What is coming — and who decides

The future studio app on the Android device — the successor to gmtermux's
Composition surface — relates to this domain: it is the place where a musician
works a piece, and this package is where its shared domain code will live. The
successor's shape — fresh repo or gmtermux refactored, its name, its runtime —
is **undecided and held by the human** (`rispecs/capture-vocabulary.spec.md`
§11.2). No agent fills that in.

## PROVENANCE — the confession that founded this domain

The paragraph below was written by the human at the top of this README's
ancestor, when the package was still `@miadi/composition` (committed at
`29673b6c`). It is kept verbatim, in this package, because this is where the
wound was named: the discovery that one word — "composition" — was carrying the
musical domain, the capture act, and the migration path all at once. Naming
that entanglement is what founded this domain home, so the founding document
keeps the founder's words.

> STATUS: some of the definitions bellow comes from spagetti-code that agents could not understood the difference between a musical-composition versus a simple need to shoot a voice memo.  I think the term 'composition' alone is not vocabulary enough to describe the musical artifacts versus some recording that are not of that domain alone.... Something that was not there when I started using gmtermux was a way to work within that episodic environment and its app and started using the 'composition.json' not for its original intended purpose and this here feels like a splash of the spagetti that is not yet resolved.  For sure, the recent `@miadi/recording` and `@miadi/recording-client` are meant to offer a more clear separation of the musical-composition domain versus the simple recording domain for which we shall be capable to work within what we call 'episodes' / miadi-chronicle in my case (I have no idea how other  member of the community will actually use such tools but surely, the need for something that is not a direct product created such as a musical peace, a film animation or other thing needs a numbered ways to organized ourselves which is what I created in `@miadi/episodic-memory-schema` that obviously, I'll want musical-composition to be capable to be part of it but not with the how the original created REAME by agent had actually understood it.  Maybe the `@miadi/episodic-memory-schema` will need adjustments simply because this spagetti might have been introduced long time ago when clearly, I started in such path `/workspace/repos/miadisabelle/gmtermux/compositions-nyro/ep122-chronicle-runtime-and-forgewright-interface` and others recording and classifying what is meant to be into `/srv/miadi/episodes/miadi-chronicle/2026-07-10-episode-122-chronicle-runtime-and-forgewright-interface` if there's one refactoring and adjustments of all that, it is that this folder `/workspace/repos/miadisabelle/gmtermux/compositions-nyro` that the Pixel Recorder was running on the same port as the 'Composition' 8768 is meant to run into another port using `@miadi/recording` and the gmtermux-composition and our own `@miadi/composition` is meant to be used for musical-composition and not for simple recording therefore, it will consume the `@miadi/recording-client` that will consume a simple recording services that you'll be capable to also trigger from the whole 'miadi-chronicle' various interface running on the 8031 (miadisabelle/forgewright which shows our chronicle, diagrams and this would be where you would actually do recordings (within the chronicle tab to actually add to an episode which supports what you'd create with your agent in their respective studio for which one of them is musical-composition.
