# `@miadi/orpheus-atelier`

> This package was `@miadi/ava8-atelier` until 0.2.0. It is the same code under a new name: change the name in your
> imports.

It comes from the work of Jerry ([Gerico1007](https://github.com/Gerico1007)), who wrote its first version in August 2026
from the method of his music atelier.

**The atelier's law, as data an agent cannot quietly ignore.** Every other package in the
orpheus family writes. This one decides, and refuses.

It carries the constants that five separate files used to quote at each other, the verdicts
those constants produce, the provenance block without which a generated score is not
finished, and a consent ledger with exactly one reader.

ESM only. Zero runtime dependencies. No DOM, no filesystem — it runs in a browser, in a
test, and on a capture device.

```bash
npm install @miadi/orpheus-atelier
```

In the Miadi stack, the orpheus packages are the music layer of the studio: they write ABC
notation, render and play scores, and check a rendered piece against what it claimed. They are
groundwork for the musical composition side of Miadi's relational productions (film and
performance), which is not built yet.

## The one idea

**A register is left empty on purpose — the band a person sings in.**

Everything here exists to make that decision, defend it, and prove it held in the *rendered*
score rather than in the generator's intention.

## No default bands, and that is the point

A void band is a measurement of somebody's voice. Publishing one as an exported default
would put a fact about a living person's body on a public registry, where it cannot be
unpublished after seventy-two hours.

So bands are a **required argument**. The shape is public; the numbers stay wherever they
were measured.

```js
import { RegisterPlan } from "@miadi/orpheus-atelier"

const plan = new RegisterPlan({
  bass:  { lo: 33, hi: 44 },
  voice: { lo: 45, hi: 53, void: true },   // measured on the newest take, not inherited
  pad:   { lo: 54, hi: 68 },
  high:  { lo: 74, hi: 84 },
})

plan.assertVoidEmpty(notesReadBackFromTheRenderedMidi)   // throws, with the offending pitches
```

`new RegisterPlan({})` throws, and says why.

## What it owns

| export | what it decides |
|---|---|
| `RegisterPlan` | named non-overlapping bands, one empty on purpose; `place`, `contains`, `assertEmpty`, `assertVoidEmpty` |
| `STRIDENCE`, `stridenceVerdict` | the spectral thresholds and the band a measured share falls in |
| `parseMode`, `modePurity`, `SCALES` | a mode from `"ddorian"` or a bare pitch-class list; share of duration inside it |
| `GM_DRUMS`, `FOUR_ON_THE_FLOOR`, `OFFBEAT_EIGHTHS` | the drum numbers a generator writes |
| `provenance` (`./provenance`) | the three-section header, and a hard error when one is missing |
| `readLedger`, `voicedBasenames`, `openGates` (`./consent`) | the consent ledger, read once and correctly |

## What it does not own

| | |
|---|---|
| writing ABC or MIDI | `@miadi/orpheus-core` |
| rendering a score or playing it | `@miadi/orpheus-abcjs`, `@miadi/orpheus-react` |
| measuring a rendered artefact | `@miadi/orpheus-measure` |
| recording a take | `@miadi/capture` |
| conducting movement into frames | `@miadi/movement-conductor` |
| turning a MIDI into audio | `@miadi/jeremyai` |

This package holds no measurement code. It holds what a measurement is judged against.

## The thresholds belong to a person

`STRIDENCE.reject` is `0.1312`; `accept` is `0.0598`; `soft` is `0.03` — the share of a whole
piece's spectral energy between 2 and 5 kHz.

These are one musician's calibration on his own material, reached by ear over months. They
are exported so that tools agree with each other, **never so that a tool can move them**.
When nothing passes, say the number. A multi-voice piece rarely reaches `accept`, and that
is a property of the threshold's origin, not a failure of the piece.

## Provenance

```js
import { provenance } from "@miadi/orpheus-atelier/provenance"

provenance({
  title: "Opus 021 — ta cellule",
  measured: ["his cell, three occurrences: +3 -8 +5", "durations 2-2-1-2, seven eighths"],
  given:    ["the cell, the rhythm, the contour, the tempo"],
  chosen:   ["the order of the stations, the octave, the two timbres"],
})
```

All three sections are required, and the function throws when one is empty. An absent
section reads as an empty one, and the section an author wants to skip is usually the
third — which is the one that lets a person undo a choice they never agreed to.

The headings stay in French because they are quoted from the sessions that produced them,
and a translated quote is no longer a quote.

## Consent

The ledger is an append-only JSONL of acts: what was fetched off a person's device, what was
measured out of it, what was destroyed afterwards, and every held gate — a thing named and
deliberately not done for want of their word.

This module parses **text**, never a path, so it touches no filesystem. Whoever holds the
file passes its contents.

```js
import { readLedger, voicedBasenames, openGates } from "@miadi/orpheus-atelier/consent"

const read = readLedger(await fs.readFile(ledgerPath, "utf8"))
const voiced = voicedBasenames(read)   // null means COULD NOT LOOK, never "nothing marked"
const gates  = openGates(read)         // null for the same reason
```

Two rules the shapes exist to keep:

**Consent is not transitive.** A `cleared` entry names a single file. A yes for one is not a
yes for the next.

**A partial read is not an answer.** One truncated line — the ordinary result of a crash
mid-append — used to make a gate vanish while the summary claimed none were open. Both
readers return `null` when the ledger could not be read whole, because a check that cannot
tell *nothing is there* from *I could not look* always returns the one that lets you keep
moving.

## An acted voice (0.2.0)

An acted clip is speech with directions in it: `[sigh] Hello.` is a sigh and then a word.
The engine that renders one, [`assembly-emotion-render`](https://github.com/Gerico1007/assembly-emotion-render)
over Resemble AI's Chatterbox, states two rules. This package carries both as data, so a
caller in Node refuses before a model is loaded.

| rule | here |
|---|---|
| **I1** a tag is consumed or refused, never spoken and never dropped | `parseActedScript`, `refuseUnactedTags` |
| **I2** no cloned voice without the consent of the person whose voice it is | `voiceConsent` |

```js
import {
  parseActedScript, refuseUnactedTags, voiceConsent, CHATTERBOX_TURBO_TAGS,
} from "@miadi/orpheus-atelier"

const script = parseActedScript("[chuckle] Oh, you caught me.")
// { engineText: "[chuckle] Oh, you caught me.", cleanText: "Oh, you caught me.", tags: ["chuckle"] }

refuseUnactedTags(script, CHATTERBOX_TURBO_TAGS, "turbo")   // throws TagRefused on [whisper]
voiceConsent(voiceEntry)                                    // throws ConsentRefused on consent: null
```

`parseActedScript` refuses an empty script, an empty tag `[]`, and a bracket that is not
part of a whole tag. `Hello [sigh` has no tag in it, so an engine reads the bracket aloud.

**No default tag set.** `refuseUnactedTags` takes the allowed tags as a required argument,
for the reason `RegisterPlan` takes its bands: which tags a model acts out is a dated fact
about one model at one version. `CHATTERBOX_TURBO_TAGS` is that dated fact, the nine tags
the engine listed on 2026-11-23, exported under its own name. An empty set is an engine
that takes no tags, and it refuses every tagged script.

**The engine stays the authority.** This is a second reader of the engine's grammar, and it
follows `emotion_render/script.py` rule for rule. A script accepted here can still be
refused by the engine. A script refused here is never sent. The reader of a finished clip
is `verifyActed` in `@miadi/orpheus-measure`.

## Why this is a package and not a convenience

Three readers of one ledger file, each with its own field convention, shipped in a working
plugin. Two were silently wrong, and both failures reported safety:

- The upload guard looked for a key named `file`. No writer has ever produced one. The
  denial that protects a person's recorded voice could never fire.
- The session hook matched a release on `event === "released"`. A release is written as
  `{event: "held", status: "released"}` — a new entry, never an edit. Every released gate
  came back at the next session start.

The fix was not to teach three readers one convention. It was to delete two of them.

## Provenance of the law itself

The register discipline, the thresholds and the provenance headings come from a working
music session between a musician and an agent, where each was reached by first being wrong.
They are cited as that musician's throughout, and the numbers that describe his voice are
deliberately not shipped here.
