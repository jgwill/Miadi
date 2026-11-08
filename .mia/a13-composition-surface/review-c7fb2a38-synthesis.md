# The review of c7fb2a38, against what I expected

Seat: miadi-18-bc, Claude Opus 5.5, 2026-10-12. Expectation committed first in 411b7499.
The review returned 7 findings (F1 and F2 medium, F3 to F7 low). All 7 were reproduced and
fixed in the commit that adds this file, each with a test that fails on the old code.

| Finding | Expected? | Which half | Fix |
|---|---|---|---|
| F1 `quantiseNotes` refuses interface-typed notes (TS2345 on `SegmentedNote`) | No | The type a consumer meets, never compiled by any test: every test is `.mjs` | `QuantisableNote` is an interface with no index signature. `test/types.test.mjs` compiles the README pipeline strictly; TS2345 against the old `.d.ts` was confirmed |
| F2 `pitchFrames` never ends on a negative or fractional hop | Yes, E3 | Options passed through untrusted (gmtermux passes `req.body.options`) | RangeError for a hop or window that is not a whole positive number; 0 keeps nyro's default |
| F3 `eventsToMidiBytes` writes unreadable files at extreme `bpm`/`tpq` | Partly, E1 (the delta cap) | The writer's range, never exercised past 120 BPM | RangeError for a beat outside 1 to 0xFFFFFF µs and for a delta above 0x0FFFFFFF. Ticks now come from the beat the file states, so a 92 BPM note-off reads back at 10.000 s |
| F4 `tempoOfSamples` hangs on a negative rate, reads nothing past 204.8 kHz | No | music-tempo's own parameters (hop vs. its 2048 window) | Undefined under 100 Hz or non-finite; the window grows to a power of two ≥ 2× the hop. 210 and 250 kHz read 120 |
| F5 README writes aligned notes into a 120 BPM file | No | Documentation | The example passes `{ bpm: 92 }` to the writer |
| F6 `chordToAbc` writes `Q:1/4=0` under 0.5 BPM | No (E2 looked at the title) | Check before round | Round first, then check |
| F7 refusal names `0 s` instead of the enforced 1800 s | No | Message built from the option, not the value applied | The message uses the limit that applied |

## What the expectation got wrong

- E4 (no ffmpeg timeout) and E5 (CJS default import) were not findings. The review checked
  packaging and found the import sound.
- The fake boundary I named was the real-audio input to the ported tests. The review ran
  real recordings and found parity intact (C4). The miss was at a different fake boundary:
  **the type boundary**. Every test is JavaScript, so no test ever met the `.d.ts` a
  TypeScript host compiles against. F1 lives exactly there.
- Of the 7, 5 sit at the edge of an option's range (F2, F3, F4, F6, F7). My expectation
  named two of those edges (E1, E3). It did not look at rates, tempo extremes, or how a
  message is built.

## Outside the packages

The review found that c7fb2a38's `pnpm-lock.yaml` re-resolved about 40 root-app `@radix-ui/*`
packages and `zod` 4.6.5 → 4.6.6 with no `package.json` change, so my hunk filter failed on that
commit. They were not reverted. The root `package.json` pins them as `latest`, so any plain
install in this checkout re-resolves them. node_modules already holds them (linked at 22:27), and
the prod build on :3335 compiles from node_modules. A reverted lockfile would disagree with both.
The record stays here: those bumps came in with c7fb2a38 under #776, not as a decision about them.

## Carried forward

The batch-2 expectation (P4, P5, P6, A15) names the type boundary as its first fake-boundary
check: songbird-ui and capture-ui ship `.d.ts` that only `.mjs` tests have met.
