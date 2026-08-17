# 01 — Score schema v2: the record states its own terms

> Status: **proposed** · Size: **S** (+ S for corpus backfill) · Breaking: **minor** (additive; a closed-schema validator breaks)
> Master: [`SPEC.md`](./SPEC.md) §3.1, §3.2 · Grounds: `foundations/movement-capture-and-networked-musical-expression/movement-corpora-notation-and-replay.md`, `inertial-motion-sensing-on-commodity-devices.md`

---

## Desired outcome

**A reader holding a `.jsonl` and its `.summary.json`, and nothing else, can state
what every number means, in what frame, from where on the body, at what asked-for
rate, how much of the intended take actually arrived, which software wrote it, and
whether the two files still belong to each other.**

## Current reality

Measured at `3cca3868`:

- The nine-channel contract — acceleration `g`, rotation `rad/s`, attitude `rad`, gravity removed, in that order — lives at `src/frame.ts:1-13` **as a source comment**.
- `ScoreRecorder.hear()` (`src/score.ts:60-83`) writes `t, wall_time, sender, bytes, address, types, values, backing` per line. No channel map. No coordinate frame.
- `SummaryMeta` / `ScoreSummary` (`src/summary.ts:17-35, 66-71`) carry no `schema_version` and no producing-agent version; `output` names the file, not what wrote it.
- `SummaryAccumulator.finalize()` (`src/summary.ts:125-153`) computes `observed_signal_duration_seconds` and `requested_duration_seconds` — **and never their ratio**.
- `ScoreRecorder.close()` (`src/score.ts:85-103`) finalizes both files with **no content hash of either**.
- `TermuxSensorSourceOptions.delayMs` (`packages/termux-motion/src/source.ts:69`) is the requested rate; the sidecar tracks `requestedDurationSeconds` but not requested *rate*.
- **11 `.jsonl`/`.summary.json` pairs** exist in Episode 083's `sensor_data/`, all predating every field above.

## The structural tension

`src/score.ts:2-4` states the family's own claim: *"field-compatible with the
Episode 083 captures so old and new scores are ONE corpus."* That sentence is
true about the *values* and not yet true about the *terms*. The corpus is one body
whose oldest members cannot say what they are.

C3D has carried units, coordinate frame and trial context **inside** the file
since 1986. FAIR names out-of-band semantics as an Interoperability and
Reusability failure. OAIS asks what must survive a migration for a recording to
still be the same recording. Three separate literatures arrive at the same
instruction, and the family already believes it — it simply put the answer in a
comment.

## Action steps

**A. Version first.** `schema_version` on the sidecar, before any other field.
Nothing else is safely additive without it; it is what makes an Episode 083 file
and a 2026 file mechanically distinguishable.

**B. The terms of the record**, on the sidecar:
- `channel_semantics` — what `values[0..8]` are, in order, with units
- `coordinate_frame` — device- vs world-relative, gravity-removed, handedness
- `sensor_placement` — e.g. `"belly"`; currently prose only, and a first-order reusability field in the motion-capture dataset literature

**C. The honesty pair:**
- `requested_rate_hz` (or `requested_delay_ms`) beside the existing `rate_hz_over_window` / `rate_hz_between_first_last` — *asked for 10 Hz, got 5.01*
- `completeness_ratio` (and/or `truncated: boolean`) — the division the accumulator already has both operands for

**D. The provenance pair:**
- `produced_by` — package name and version (PROV-O `wasAttributedTo`); this repo's own `miadi-package-truth` discipline makes it cheap
- `content_sha256` of the finalized `.jsonl`, written into the sidecar (PROV-O `wasDerivedFrom`, OAIS fixity) — a streaming hash updated on each `stream.write` at `score.ts:81`

**E. Backfill the corpus.** A one-shot script over the 11 Episode 083 pairs. Every
backfilled sidecar carries **`backfilled: true`** and the date. The checksum is
honest because it is computed now; `sensor_placement` and `coordinate_frame` are
asserted from prose and memory, and **must be marked as such**. A migration that
looks like clean metadata while overstating its own provenance is worse than no
migration — it launders assertion into record.

## The argument against

Four, and the first is the strongest:

1. **The fields document a variation that does not exist.** Every capture to date uses the identical fixed contract; `channel_semantics` would be a constant string in every file. And nothing stops a future writer mis-stating it — the real guarantee still lives in the code assembling `values[]`, not in a string a human typed.
2. **`schema_version` has no consumer.** Nothing branches on it. It is inert until a second shape exists to distinguish from, and the format has changed zero times.
3. **`completeness_ratio` duplicates data already present** and can go stale if its two inputs are ever computed on different code paths.
4. **The checksum defends a threat that has not materialized** — an 11-file, single-project corpus with no untrusted transport and no multi-party custody. Real archival hygiene; write-path complexity for a currently theoretical risk.
5. **The requested rate is not actually lost today** — `packages/termux-motion/src/cli.ts:168-178` already prints `casting`/`target`/`fps` to stderr. This helps only a consumer reading the sidecar in isolation from that log.

**The counter to all five:** every one is an argument that the field is *not yet*
needed, and every one stops applying the first time a second device, a second
performer, a second schema, or a second reader appears. The cost of adding them
now is a handful of fields. The cost of adding them after the corpus has grown is
a migration over files nobody remembers the conditions of — which is precisely the
Episode 083 backfill problem, arriving a second time and larger.

## Decision

Held. This is step 1 in the master spec's ordering and the packet's own "if only
three land" first pick — but the arguments against are real and the choice of
*which* fields is genuinely negotiable. A defensible minimum is **A + C**
(versioning and the honesty pair) with B, D and E deferred.

🌸: The record already knew what it could not hear. All this asks is that it be
able to say so out loud, to someone holding nothing but the file.
