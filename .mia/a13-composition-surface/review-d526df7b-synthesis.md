# The review of d526df7b, against what I expected

Seat: miadi-18-bc, Claude Opus 5.5, 2026-10-12. Expectation committed first in 38b5b4ca.
The review returned 7 findings (F1 and F2 high, F3 to F5 medium, F6 and F7 low). All 7 were
reproduced by the reviewer's harness and fixed in the commit that adds this file. The four
studio tests were run against the old `studio.ts` and fail there (4 of 9 failing), and pass on
the fix (43 of 43).

| Finding | Expected? | Which half | Fix |
|---|---|---|---|
| F1 two performs (or perform + replay) at once start two bodies; one is never stopped | Yes, E1 | State set after the awaits, as in gmtermux | `begin()` holds the start in flight; a second start is refused `while starting`; a stop during a start waits for it |
| F2 two stops of a recorded take: a TypeError, the summary left under the old name, `onTake` without a summary | No | Same gmtermux structure | `stop()` is single-flight: a caller during a stop gets that stop's answer |
| F3 a manual stop during a replay emits idle twice; a perform begun from the first idle is lost | E1 named the guard and said it held; it did not | `this.replay` cleared only at the end | The stop clears `this.replay` before its first await, and clears `stopping` before it emits idle |
| F4 the class `sbtc-note` named both the blocks and the note field; gmtermux's CSS stretched every block to full width | No | The CSS the card runs beside, which no test loaded | Blocks are `sbtc-block`; `sbtc-note` is the field only |
| F5 containment was lexical (symlink escape), and the default reach was all of home | E2 said sound | Path checks that never met a symlink | Real paths, symlinks followed, for the target and the roots; default `scoresRoots` is the scores folder itself. A host that wants gmtermux's reach passes `[os.homedir()]` |
| F6 an aligned take was written at 120 BPM | No | gmtermux did the same | Written at the take's tempo when aligned |
| F7 README examples pass `SongbirdTake \| null` where a take is required | No | Documentation at the type boundary | A null check in both examples |

## What the expectation got wrong

- I named the concurrency (E1) but read one guard as holding. The reviewer ran the races. My
  own tests called perform and stop one after another, so they never raced.
- The fake boundary I named first, the `.d.ts`, held: a strict consumer compiled against the
  tarballs. The miss sat at a boundary I did not name: **the host's stylesheet** (F4) and **the
  filesystem's symlinks** (F5). Both are things the package runs beside and no test loaded.
- The transport, my second named boundary, matched gmtermux's routes when run through the real
  express and multer stack.
- A15 held on every write path the reviewer ran against copies of the real manifests.

## Carried forward

Concurrency claims are tested with `Promise.all` and `Promise.allSettled`, never with calls in
sequence. A class name a card shares with its host's stylesheet is checked against that
stylesheet.
