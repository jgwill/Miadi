# RISE Spec: JamAI melody rising into Miadi as the JeremyAI melodic layer

**Governing contract:** `jgwill/miadi-orchestration-kit#39`. This spec answers its
Phase R (reverse-engineer) and Phase S (specify) deliverables. Phase E is the
package this file ships inside; Phase I's naming question is deliberately left to
`miadisabelle/gmtermux#46`.

**Provenance discipline:** everything in §1 is recorded *as `#39` records it*. The
`Gerico1007/jamai-melody` source has **not** been read — there is no local clone.
Claims sourced from the repository itself are marked `[unverified]` and must be
re-stated once someone reads it.

---

## Desired state

A person hands Miadi a melody in ABC and receives back a rendered set — score,
MIDI, audio — together with a record that says where the melody came from, who
made it, and what has been permitted. The catalog is rebuildable from the folder
alone. The existing JamAI workflow keeps working the whole time.

---

## 1. The transition form, as `#39` records it

| part | what it is |
|---|---|
| generator | `bin/jamai-publish-melody` `[unverified]` |
| artifacts | `$JAMAI_MELODY_DIR` holding `.abc`, `.mid`, `.mp3`, `.svg`, `melodies.json`, `index.html` |
| serving | any static web server pointed at the artifacts folder |

External tools it invokes: `abc2midi`, `fluidsynth`, `lame`, `ffmpeg`, `abcm2ps`.
Env contract: `JAMAI_MELODY_DIR`, `JAMAI_SOUNDFONT`, `JAMAI_PUBLIC_BASE`.

Its own framing, quoted by `#39`: the repo is *the machine*, the publish folder is
*the container of record*, and `melodies.json` is the critical memory object.

**The beloved qualities worth preserving**, named so a migration can be judged
against them rather than against taste: a one-command publish; static
deployability; notation-first presentation; and **recoverability of the whole
catalog from the artifact folder alone**.

---

## 2. What Miadi already carries — measured, not inherited

Verified 2026-08-08 against the tree and the registry:

| step | published implementation |
|---|---|
| ABC → MIDI | `@miadi/ava8-abcjs@0.3.1` — `abcToMidiBytes(abc, opts): Promise<Uint8Array>` |
| ABC → score | `@miadi/ava8-abcjs@0.3.1` — `renderScoreToSvgString` |
| melody record + storage | `@miadi/ava8@0.3.1` `./server` — `Melody`, `MelodyStore` (memory / file / upstash), `melodyFileName`, `playerPage` |
| MIDI → audio | **nothing** — genuine seam |
| audio encode | **nothing** — genuine seam |

Headless is real: `ava8-abcjs/src/env.ts`'s `runWithDom` runs bare first and only
retries under JSDOM when a `ReferenceError` names a DOM global.

**So the three-way split in `#39` was drawn without ava8 in view.** Half the
generator is not external to Miadi at all.

---

## 3. The ownership boundary this package specifies

| concern | authority |
|---|---|
| ABC → MIDI, ABC → score | **`@miadi/ava8-abcjs`.** This package does not re-implement it |
| MIDI → audio, audio encode | **the seam** — `AudioRenderer`, `MIADI_JEREMYAI_RENDER_BIN`, satisfied by the transition form first |
| the melody record | **`@miadi/ava8`'s `Melody`.** `CatalogEntry` extends it |
| lineage, consent, renditions, the publish verb | **this package.** They exist nowhere in ava8 |
| artifacts on disk | the artifact folder — `MIADI_JEREMYAI_DIR`, legacy `JAMAI_MELODY_DIR` |
| serving | **outside all of it.** A deploy target |

**Two container-of-record shapes exist and this spec does not silently pick one.**
`@miadi/ava8`'s `fileStore` writes one JSON per melody via `melodyFileName()`;
the transition form keeps a single `melodies.json`. Which survives is a migration
decision, held here rather than settled.

---

## 4. The parity checklist — replacing "byte-equal", which is unreachable

Byte-equality cannot be met: LAME writes an encoder tag, MP3 frames carry
non-deterministic padding, and an SMF from `abc2midi` will not match one from
`abcjs.synth.getMidiFile` structurally. A bar nobody can clear gets dropped, and
takes the convergence rule with it. So parity is:

1. the same file basenames appear in the artifact folder
2. `melodies.json` has the same keys, in the same order, for the same melody
3. the MIDI **note-event stream** is equal after header normalisation
4. audio duration agrees within **50 ms**
5. the SVG renders the same tune title and the same bar count
6. the catalog rebuilds from the folder alone, and the rebuild equals the original

**Test 3 is also the test that decides §2's narrowing.** If `abc2midi` emits
`%%MIDI` directives, gchord accompaniment or per-voice program changes that
`abcjs` drops, then ABC → MIDI returns to the seam as an **alternative
implementation** — an edge with a second provider — never as an absence.

### Test 3 ran on 2026-08-17. The stream is NOT equal.

Subjects: `op-013-paranoia-percA.abc` and `boucle-de-minuit-8.abc`, rendered
through `@miadi/ava8-abcjs@0.3.1` (abcjs 6.6.4) and `abc2midi` 4.88, both read
back with `atelier_midi.py verify`.

| | `abc2midi` | abcjs |
|---|---|---|
| tempo events | 2 (66.00 @ 0, 100.00 @ 15360) | 1 (66.00 @ 0) |
| channel-10 notes | 36 ×78, 42 ×152 | 60 ×78, 65 ×152 |
| program-change channels | 1, 2, 5 | 1 only |
| `%%MIDI control 7` | 4 emitted | 4 dropped |

Note counts agree (457), division agrees (480), written dynamics are **not**
dropped, and `%%MIDI channel 10` **is** honoured. So the narrowing holds as
stated: ABC → MIDI is an edge with two providers — `ABC_TO_MIDI_PROVIDERS` in
`./render`, with the measurement itself as `IN_PROCESS_LOSS` — and never an
absence. Tests 1, 2, 4, 5 and 6 remain **untested**.

---

## 5. Non-goals

- no rendering of ABC in this package
- no serving
- nothing deleted before §4 passes
- **no ruling on whether `Melody` is an artefact kind or a label** — that is
  `miadisabelle/gmtermux#46`

---

## 6. Migration checkpoints

1. The seam gets an adapter over the transition form; §4 runs; results recorded.
2. `CatalogEntry` is reconciled with `MelodyStore` — reuse or an explicit mapper.
3. The container-of-record question in §3 is decided.
4. The lineage in `PROVENANCE.md` §4 stops being pending
   (`jgwill/miadi-orchestration-kit#40`).
5. Only then does anything in the transition form stop being authoritative.

---

## 7. The strongest argument against this spec

It specifies a convergence for a capability the platform has largely shipped.
`@miadi/ava8` already renders, stores, and serves a player page; if the goal is a
person publishing a melody today, the shortest path is an ava8 CLI subcommand and
no new package at all. The counter is §3's middle rows: lineage and consent exist
nowhere in ava8, ava8's own charter stops where the audio toolchain begins, and
`packages/ava8/rispecs/ABSORPTION-CONTRACT.md` freezes its surface for a
*different* absorption with a different consent-holder. Folding Jerry's provenance
into that contract entangles two absorptions that should stay separable.

🌸: The spec's whole job is to say which half of the house was already built, so
the new wing meets it at a door instead of a wall.
