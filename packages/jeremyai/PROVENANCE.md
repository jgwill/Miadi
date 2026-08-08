# Provenance — JamAI melody as the transition form converging into `@miadi/jeremyai`

This document records the lineage of the melody generator that proved the
ABC → render → publish → catalog pipeline before this package existed, so a
future agent working inside `@miadi/jeremyai` can trace any contract here back
to the running prototype it productizes.

It is written in the shape of `packages/plan-insight/PROVENANCE.md`, which
records the same relationship for `/opt/binscripts`.

## 1. What the transition form is, and where it lives

**`Gerico1007/jamai-melody`** — Jerry's repository, last pushed 2026-07-08.
Verified this turn: `jgwill/jamai-melody` **does not resolve**; the repo is
Jerry's, which is a fact with consequences (see §4).

It is a **transition form** — the proving ground for behavior this package
absorbs — not a competing implementation. Its own README states the split this
package inherits: the repo is *the machine*, the publish folder is *the
container of record*.

| part | what it is |
|---|---|
| **generator** | `bin/jamai-publish-melody` |
| **artifacts** | `$JAMAI_MELODY_DIR` holding `.abc`, `.mid`, `.mp3`, `.svg`, `melodies.json`, `index.html` |
| **serving** | any static web server pointed at the artifacts folder |

Its render pipeline shells out to concrete tools: `abc2midi`, `fluidsynth`,
`lame`, `ffmpeg`, `abcm2ps`. Its env contract is small and crisp:
`JAMAI_MELODY_DIR`, `JAMAI_SOUNDFONT`, `JAMAI_PUBLIC_BASE`.

## 2. The ownership boundary

| concern | authority during transition |
|---|---|
| rendering | **the transition form.** `@miadi/abc-render` names the seam; it does not render |
| artifacts on disk | **the artifact folder**, wherever `MIADI_JEREMYAI_DIR` (or legacy `JAMAI_MELODY_DIR`) points |
| the catalog | **`melodies.json` in that folder** — the container of record, not a database |
| the publish verb | **this package's contract**, implemented over the transition form first |
| serving | **outside both.** A deploy target, per `jgwill/miadi-orchestration-kit#39` |

## 3. The convergence rule, inherited verbatim

**Nothing gets deleted before parity is proven.** This is
`@miadi/plan-insight`'s rule and `jgwill/miadi-orchestration-kit#39` asks
explicitly that it be carried here. Concretely: the first implementation of
`MelodyPublisher` must wrap `bin/jamai-publish-melody` and produce a byte-equal
artifact folder before any Miadi-native renderer is written.

## 4. The lineage this package owes, and cannot yet cite

`jgwill/miadi-orchestration-kit#39` asks: *"What EchoThreads / JeremyAI lineage
should be cited directly in the resulting specs?"* At the time of writing, that
lineage is **not gathered**. Known sources, all OPEN, found by search
2026-08-08:

- `jgwill/EchoThreads#148` — *Jeremy / Recursive Tale Arc*, where the two names
  meet; carries the Chordal Personality Engine and the EchoChord Harmonizer
  blending `Jerry.KeyTemplates` with an EmotionalFold monitor
- `jgwill/CeSaReT#126` — *The Recursive Tale - A Meta-Narrative*
- `jgwill/CeSaReT#237` — *The Recursive Tale - A Meta-Narrative Mystery*
- `jgwill/CeSaReT#236`, `jgwill/CeSaReT#376`

Gathering them is tracked as `jgwill/miadi-orchestration-kit#40`. **Until that
lands, this package cites its origin as pending rather than asserting one.**

**And the fact that matters for how this proceeds:** the generator is Jerry's
repository, and the artefact-type decision this package deliberately avoids is
being taken *with Jerry* on `miadisabelle/gmtermux#46`. The absorption and the
naming have the same person on the other side of them. They are one
conversation, not two.

## 5. What has NOT been done

- nothing published
- no adapter written — `MelodyPublisher` has no implementation
- no file in `Gerico1007/jamai-melody` read, moved, copied or modified
- no artefact type declared

## 6. Open, and not this package's to close

Whether `packages/ava8*` — which already carry `abcjs` and `midi-writer-js` —
already own the ABC path in-process, in which case the melodic layer may belong
*inside* ava8 rather than beside it. Under evaluation at the time of writing.

🌸: A melody arriving in a new house should be able to say who taught it — this
file is the empty chair kept at the table until that name is recovered.
