# Movement Conductor Family — status

**As of 2026-08-16** · repo `jgwill/Miadi`, branch `feat/movement-conductor-ep083`

**Lifecycle: PROTOTYPE.** “Implemented” below means present and test-covered at
the named version. It does not mean Ava8, the Landbase Movement Studio, the
consent model, or the wider performance/research program is complete. The
unaccepted directions and human-held decisions remain part of the current
reality, not post-release polish.

**Amended 2026-08-17** — the family was merged whole into
`miadisabelle/mightyeagle`, branch `feat/ava8-atelier-measure`, and
`movement-conductor` grew its analysis half there (`./analysis`, 0.3.0, 34
tests). npm still serves 0.2.0: publishing under `@miadi` is a person's word
and it is closed, and a 0.3.0 release is ordering-blocked behind
`@miadi/ava8-atelier` and `@miadi/ava8-measure`, neither of which is on the
registry. See miadisabelle/mightyeagle#17.

---

## Implemented

| package | version | published | tests |
|---|---|---|---|
| `@miadi/osc` | 0.1.1 | npm | wire + message (14) |
| `@miadi/capture` | 0.1.1 | npm | 15 — dep refresh only (`episodic-memory-schema ^0.8.0`) |
| `@miadi/movement-conductor` | 0.3.0 | **npm has 0.2.0** | conductor, driver, score-replay, summary, review-blockers, analysis (34) |
| `@miadi/termux-motion` | 0.2.0 | npm | cli, discover, object-stream, source (21) |

## Review triage — the twelve blocking of `REVIEW-260816-packages.md`

All twelve fixed 2026-08-16, each pinned by a test named after its finding
(`packages/movement-conductor/test/review-blockers.test.mjs` and siblings):

| finding | disposition | lands in |
|---|---|---|
| B1 — silent bundle | `bundle_unsupported` parse_error at decode; `OscListenerSource` counts + names every dropped packet through `onError` | osc 0.1.1 + mc 0.2.0 |
| B2 — write-stream error kills the process | `fs.open` first (unwritable path rejects at `open()`); ordered write-chain routes errors to `onError`; post-error frames counted | mc 0.2.0 |
| B3 — one rejecting sink aborts the rest | every sink closed, failures aggregated | mc 0.2.0 |
| B4a — summary unrecoverable after failed sidecar | sidecar written **before** the accumulator is released; `close()` retryable; driver keeps the conductor until stop succeeds | mc 0.2.0 |
| B4b — "durable" over-claim | JSONL and sidecar are fsynced before `close()` resolves | mc 0.2.0 |
| B5 — listener swallows first error, crashes on second | failed bind closes + clears; durable post-bind `onError` handler; `lastSocketError()` | osc 0.1.1 |
| B6 — short wire frames, parse_error vanished | frames padded to nine; `parse_error` carried on `MovementFrame` into the JSONL line | mc 0.2.0 |
| B7 — filtered axis renumbering | positional mapping; a holed reading is rejected whole, the last good note holds | tm 0.2.0 |
| B8 — `linear`/`calibrated` dropped | `FrameBacking` now carries the full casting fact; CLI writes the casting into the sidecar (`summary.casting`) | mc 0.2.0 + tm 0.2.0 |
| B9 — a score performs exactly once | `start()` fully re-arms; fresh frame objects per emission | mc 0.2.0 |
| B10 — `fps: 0` → ~1 kHz beat | validated in `Conductor` and `ScoreReplaySource` constructors | mc 0.2.0 |
| B11 — rates that read as zero | `null` never `0`; `time_anomaly: non_monotonic_t` named; `ChannelStats.count` | mc 0.2.0 |
| B12 — mutable shared `values` | `readonly number[]` — the 0.2.0 type change | mc 0.2.0 |

Worth-fixing items also taken: decode strictness (`missing_typetag_comma`,
`address_not_absolute`), encode round-trip guards (non-finite, NUL), sender
`onError`, `Conductor.start()` failure releasing source + opened sinks,
stop-during-start honest refusal, replay re-entrant-stop timer leak,
recorder post-close drop counter, CLI `--duration`/`--delay` validation,
`--record -h`, casting-first CLI flow, UTF-8 stream decoding + `invalidObjects()`,
SIGTERM-race false death + 2 s hold, second-SIGINT costs named, `run()` fails
with a sentence. **Still open from the review:** replay full-file
materialization vs the streaming claim (doc-qualified only), backpressure
comment (added), `packages/CLAUDE.md` index drift (resolved 2026-10-02: `packages/AGENTS.md` generates its index from the manifests, jgwill/Miadi#719).

Prototype surface: **Landbase Movement Studio**, `miadisabelle/gmtermux`, on a
branch, running on ilex from a worktree.

## Grounded

Two `deep-research-foundations` packets, `jgwill/Miadi` `3cca3868`:
`foundations/movement-capture-and-networked-musical-expression/` (66 sources) and
`foundations/embodied-research-creation-and-land-based-media/` (137 sources).
Mirrored into `miadisabelle/Etuaptmumk-RSM` at `foundations/` with a
drift-detectable manifest; **`jgwill/Miadi` is canonical**.

## Related in the chronicle

| episode | relation | inquiry |
|---|---|---|
| **083** — `2026-06-22-…-osc-landbase-movement-capture-to-wekinator` | the parent spine: the practice, the corpus, and its honest rate band (~5–60 Hz across takes) | `ep83-movement-foundations-the-instrument-gets-its-fields-260816-59450603-…` — the episode's **first** inquiry |
| **294** — `2026-07-22-…-motion-into-chronicle-dance-capture-lineage` | the Season 4 room: the toolset as something an audience can meet | `ep294-season4-firekeeper-movement-toolset-260816-ebef3392-…` — the episode's **first** inquiry, carrying `film-plan.md` and `artifact-kit.json` for a specified-not-built segment |

## Upgrade specifications — the menu

**None accepted.** Every row is a direction a human can take, defer, or refuse,
and each spec carries its own strongest argument against itself.

| spec | direction | size | breaking | state |
|---|---|---|---|---|
| [`01`](./01-score-schema-v2.spec.md) | score schema v2 — the record states its own terms | S (+S backfill) | minor | **proposed** |
| [`02`](./02-consent-as-structure.spec.md) | consent as a structure, checkable at replay | L + M | no → MAJOR at phase 3 | **proposed** |
| [`03`](./03-blind-ab-trial.spec.md) | the blind A/B, shipped as a trial | L (manual run: **zero**) | no | **proposed** |
| [`04`](./04-windowed-features.spec.md) | windowed features, the live half of `summary.ts` | M as sink / L as package | no | **proposed, sequenced after a first training attempt** |
| [`05`](./05-surfaces-and-seams.spec.md) | five smaller directions + the `CaptureDriver` seam | XS–M | no → MAJOR for a required field | **proposed** |
| [`06`](./06-osc-wire-and-the-studio.spec.md) | the wire itself (`@miadi/osc`) and the Landbase Movement Studio surface | XS–M | no | **proposed** |

**Coverage check:** `01`–`05` reach `@miadi/movement-conductor`,
`@miadi/termux-motion`, `@miadi/capture` and `@miadi/foundations`. `06` exists
because they left out the two things a reader would notice: **`@miadi/osc`**, which
everything else sits on, and the **Landbase Movement Studio**, the only surface
with a button on it.

### If only three land

1. **`01`** — cheapest, highest-leverage; `02`, `04`'s window parameter, `05.4` and `05.6` all either build on it or weaken without it.
2. **`02`** — the only one whose cost *compounds while deferred*: every replay of an existing take spends a permission nobody can currently withdraw.
3. **`03`** — the only one that produces new **evidence** rather than new infrastructure.

### The cheapest real move on the whole board

**`03`'s manual single run.** It needs no code, no decision, and no spec —
`ScoreReplaySource` + `Conductor` + `WekinatorSink`, run twice with different
sources and an operator who does not know the order. Everything in `03` beyond
that is infrastructure for repeatability, and building it before the first run has
happened is automation ahead of evidence.

Runner-up: **`05.3`'s free half** — one doc note in `frame.ts` saying channels 1–6
are near-raw and 7–9 are fusion-derived with different drift behaviour. True
today, costs a comment, and prevents a downstream model weighting all nine
channels equally.

## Held for a named human

| held | owner |
|---|---|
| which upgrade directions are taken | William |
| whether *landbase* stays, is glossed, or goes | William |
| whether "structured as ceremony" is reworded in outward text | William |
| whether the blind A/B runs before or after the Season 4 segment renders | William |
| whether either chronicle inquiry gets a GitHub issue woven to it | William — `inquire` was run `--no-issue`; issues reach an outward audience |
| the duplicate episode-294 numbering (two directories, one number) | a human — `inquiry-weave` cannot resolve `ep294` without a full directory name because of it |
| what the system does with the knowledge that something was lost — the answer to Manning | unassigned; a creative question, not an engineering one |

## Known limits carried forward

- The **9.9 Hz** figure from 2026-08-15 is lane-reported and **not independently verified**.
- **CORRECTED 2026-08-16:** the 5.01 Hz headline was the corpus's FIRST and SLOWEST take. `sensor_data/*.summary.json` in the ep083 vessel also holds 43.00 Hz (7,740/180.23 s) and 59.99 Hz (1,800/30.005 s) — the first two from the SAME sender endpoint 75 minutes apart. State a band (~5–60 Hz), never a number, and note that no take records what was asked for — which is precisely what `01-score-schema-v2` would fix.
- **No latency budget** may be claimed for the `gaia.tail3b11eb.ts.net` hop — no music-control study of overlay VPNs exists; it must be measured.
- Erin Manning's **2023–2026 output** is unreconciled between two lanes; her Concordia profile's most recent item is 2022. Fetch the publisher page before citing either 2025 title.
- **Nicolas Renaud's department** is partially ambiguous — two profiles, one email, one populated showing First Peoples Studies (SCPA).

🌸: A status page whose longest section is *held for a human* is not an unfinished
one — it is a table with the chairs still pulled out.
