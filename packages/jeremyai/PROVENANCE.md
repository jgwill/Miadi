# Provenance — JamAI melody as the transition form converging into `@miadi/jeremyai`

Written in the shape of `packages/plan-insight/PROVENANCE.md`, which records the
same kind of relationship for `/opt/binscripts`.

## 0. Where these facts come from — read this before citing anything below

**`Gerico1007/jamai-melody` has not been read.** There is no local clone; the repo
is Jerry's (verified 2026-08-08: `jgwill/jamai-melody` does not resolve;
`Gerico1007/jamai-melody` was last pushed 2026-07-08). Every claim in §1 is
recorded **as `jgwill/miadi-orchestration-kit#39` records it**, and `#39` is the
source, not the repository.

This distinction is load-bearing: the parity checklist in
`rispecs/jamai-melody-to-jeremyai.spec.md` §4 depends on knowing which claims were
measured and which were inherited. An earlier draft of this file quoted the
transition form's README while also asserting that no file in it had been read.
Both could not be true.

## 1. What the transition form is, as `#39` records it

A **transition form** — the proving ground for behavior this package absorbs — not
a competing implementation.

| part | what it is |
|---|---|
| generator | `bin/jamai-publish-melody` |
| artifacts | `$JAMAI_MELODY_DIR` holding `.abc`, `.mid`, `.mp3`, `.svg`, `melodies.json`, `index.html` |
| serving | any static web server pointed at the artifacts folder |

External tools: `abc2midi`, `fluidsynth`, `lame`, `ffmpeg`, `abcm2ps`.
Env: `JAMAI_MELODY_DIR`, `JAMAI_SOUNDFONT`, `JAMAI_PUBLIC_BASE`.

## 2. The ownership boundary

| concern | authority during transition |
|---|---|
| ABC → MIDI, ABC → score | **`@miadi/ava8-abcjs@0.3.1`**, published, in-process, headless |
| MIDI → audio, audio encode | **the transition form.** `./render` names the seam; it renders nothing |
| the melody record | **`@miadi/ava8@0.3.1`'s `Melody`.** `CatalogEntry` extends it |
| artifacts on disk | the artifact folder, `MIADI_JEREMYAI_DIR` (legacy `JAMAI_MELODY_DIR`) |
| lineage, consent, the publish verb | **this package** |
| serving | outside all of it |

## 3. The convergence rule, inherited — and its bar, corrected

**Nothing gets deleted before parity is proven.** `#39` asks explicitly that
`@miadi/plan-insight`'s rule be carried here.

An earlier draft set the bar at a *byte-equal* artifact folder. **That bar is
unreachable** — LAME writes an encoder tag, MP3 frames carry non-deterministic
padding, and an SMF from `abc2midi` will not match one from
`abcjs.synth.getMidiFile` structurally. A bar nobody can clear is a bar that gets
quietly dropped, taking the convergence rule with it. The checkable replacement is
`rispecs/jamai-melody-to-jeremyai.spec.md` §4.

## 4. The lineage this package owes, and cannot yet cite

`#39` asks: *"What EchoThreads / JeremyAI lineage should be cited directly in the
resulting specs?"* That lineage is **not gathered**. Known sources, all OPEN, found
by search 2026-08-08:

- `jgwill/EchoThreads#148` — *Jeremy / Recursive Tale Arc*, where the two names
  meet; a Chordal Personality Engine, an EchoChord Harmonizer blending
  `Jerry.KeyTemplates` with an EmotionalFold monitor
- `jgwill/CeSaReT#126` — *The Recursive Tale - A Meta-Narrative* (2025-02-08)
- `jgwill/CeSaReT#237` — *A Meta-Narrative Mystery*, codename SIGMA-RECURSION
- `jgwill/CeSaReT#67` — *Jeremy Unified Story Narrative* (2024-11-16)
- `jgwill/CeSaReT#177`, `#178`, `#179` — *Project Chimera*, Jeremy's and Jordan's
  perspectives, and *Jeremy's Guidance System for Jerry*
- `jgwill/CeSaReT#353` — *The Echo Node & The Fractured Rhythm*, which is about
  rhythm and may date the melodic faculty to a line

**Project Chimera is the container; The Recursive Tale is its first narrative.**
Gathering is `jgwill/miadi-orchestration-kit#40`, assigned to @jgwill and
@avadisabelle, held as `chart_1786183579780`.

**Until that lands, this package cites its origin as pending rather than asserting
one.**

## 5. What has NOT been done

*(Revised 2026-08-17. Two lines here were true on 2026-08-08 and are not any
more; §6 is about exactly this — a self-designated open question left open after
the answer arrives is how a stale line becomes a source a successor trusts.)*

- nothing published — `private: true`
- `Resonator` still has no implementation. `publish()` and `reindex()` are
  contract only
- ~~no adapter written~~ — **`AudioRenderer` is implemented** at 0.2.0 as
  `BinaryAudioRenderer`, over `fluidsynth` and `ffmpeg`, with `abcm2ps` →
  `rsvg-convert` → `convert` for engraving and `abc2midi` as ABC → MIDI's
  second provider
- no file in `Gerico1007/jamai-melody` read, moved, copied or modified
- no artefact type declared
- ~~parity untested~~ — **§4 test 3 has run**, on two real atelier pieces. The
  MIDI note-event stream is NOT equal: abcjs drops `%%MIDI drummap`, the inline
  `[Q:]` tempo change and `%%MIDI control`, and addresses every program change
  to channel 1. The other five parity items remain **untested**: same basenames,
  `melodies.json` key order, audio duration within 50 ms, SVG title and bar
  count, catalog rebuild from the folder alone
- the transition form itself is still **unread**, so nothing in §1 has been
  re-verified against the repository

## 6. The premise this package lost, and what replaced it

An earlier draft shipped a second package, `@miadi/abc-render`, asserting that all
rendering crossed a process boundary. Its own `PROVENANCE.md` named the risk in
advance — *"The premise this package could lose"* — and pointed at `ava8-core` and
`ava8-abcjs` by path.

The premise lost. Half the seam already shipped, published, at `0.3.1`. The package
was dissolved into `./render` here rather than deleted, narrowed from four
capabilities to two, and `IN_PROCESS` now records where Miadi already renders.

Keeping the self-designated open question **open after the answer arrived** is how
a stale line becomes a source a successor trusts. This section is that line being
closed.

🌸: A melody arriving in a new house should be able to say who taught it — §4 is
the empty chair kept at the table until that name is recovered.
