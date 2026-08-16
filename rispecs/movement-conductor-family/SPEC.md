# Movement Conductor Family — master specification

> Status: **v0.1 published, grounded 2026-08-16** · Surface: `packages/{osc,movement-conductor,termux-motion}`
> Origin: Miadi Chronicle Episode 083 (landbase movement capture to Wekinator), carried into Episode 294's Season 4 toolset
> Grounding: `foundations/movement-capture-and-networked-musical-expression/` and `foundations/embodied-research-creation-and-land-based-media/` (`jgwill/Miadi` `3cca3868`)
> Kin: [`movement-conductor-family.kin.md`](./movement-conductor-family.kin.md) · State: [`STATUS.md`](./STATUS.md)

---

## 1. The desired outcome

**A body moving on land is an instrument whose record is honest about what it
could not hear, whose consent can be withdrawn after the fact, and whose archive
can perform again.**

Every clause of that sentence is load-bearing and each names a different
obligation:

| clause | what it commits the family to |
|---|---|
| *a body moving on land is an instrument* | live capture must be indistinguishable from performance — one gesture, many listeners, no record mode |
| *whose record is honest about what it could not hear* | every score states its own resolution, coverage, units, placement and coordinate frame **in band** |
| *whose consent can be withdrawn after the fact* | consent is a checkable structure evaluated at **replay** time, not a sentence recorded once at capture |
| *and whose archive can perform again* | any score is a source; the corpus is a rack of instruments, not a folder |

The first and fourth clauses are **implemented**. The second is partially
implemented. The third does not exist yet.

## 2. Current reality, measured

Read from source 2026-08-16 at commit `3cca3868`:

**`@miadi/osc` 0.1.0** — OSC 1.0 wire encode/decode, `OscListener`, `OscSender`,
zero dependencies. The destination-port-is-not-the-source-port lesson is carried
in its types. *(The OSC literature confirms this is a genuine specification
ambiguity, not a local quirk: OSC leaves bidirectional messaging unspecified, and
implementations diverge — TouchOSC deliberately replies from its configured listen
port where others use the ephemeral source.)*

**`@miadi/movement-conductor` 0.1.0** — deps `@miadi/capture`, `@miadi/osc`.
- `src/frame.ts` — the nine-channel contract, `WEK_INPUTS_ADDRESS`, `CHANNEL_COUNT = 9`, `WEKINATOR_INPUT_PORT = 6448`, `FrameBacking`, zero-padding to contract width
- `src/conductor.ts` — one source → many sinks at a tempo, holding each channel's last value between beats
- `src/sink.ts` — `WekinatorSink`, `ScoreRecorder`, `LiveTap`
- `src/replay.ts` — `ScoreReplaySource`; `skipped` counted, never surfaced
- `src/score.ts` — JSONL per frame + `*.summary.json`; `close()` resolves only once durable
- `src/summary.ts` — `SummaryAccumulator`, `ChannelStats`, `rate_hz_over_window`, `rate_hz_between_first_last`
- `src/driver.ts` — `MovementCaptureDriver` implementing `@miadi/capture`'s `CaptureDriver`

**`@miadi/termux-motion` 0.1.0** — dep `@miadi/movement-conductor`. `src/source.ts`
(`STANDARD_GRAVITY = 9.80665`, m/s²→g), `src/discover.ts` (`castRoles`),
`src/cli.ts`, `bin/termux-motion-send.js`.

**The corpus:** Episode 083's original capture — 376 packets over 74.98 s =
**5.01 samples/second**. New scores are field-compatible with it by design.

## 3. The tensions this specification holds

Four, each between something true now and something the desired outcome requires.
None is a defect list; each is a direction with a cost.

### 3.1 The contract is legible to the compiler and not to the corpus

The nine channels — acceleration in `g`, rotation in `rad/s`, attitude in `rad`,
gravity removed, in that order — are documented at `src/frame.ts:1-13` and nowhere
else. A reader holding a `.jsonl` and no TypeScript cannot interpret
`values[0..8]`.

**The field that resolves it:** movement corpora and archival practice. C3D has
carried units, coordinate frame and trial context *inside* the file since 1986;
FAIR names out-of-band semantics as an Interoperability and Reusability failure;
OAIS calls the question *what must survive a migration for this to still be the
same recording*. Eight fields answer it — channel semantic map, coordinate frame,
sensor placement, `schema_version`, `completeness_ratio`, content checksum,
producing-agent version, requested rate.

**What it costs:** every one changes the score format, and the Episode 083 corpus
predates all of them. Versioning is therefore not optional — it is the first of
the eight.

### 3.2 Resolution is measured and not asserted

`SummaryAccumulator` already computes delivered rate honestly. It does not record
the rate that was *requested*, so a reader cannot distinguish *the phone was slow*
from *we asked for slow*.

**The field that resolves it:** inertial sensing. Android's `SENSOR_DELAY` is a
documented hint, not a guarantee; a 10 Hz request delivering 5.01 Hz is expected
behaviour, and 5.01 Hz carries a hard ~2.5 Hz Nyquist ceiling — gross motion
recoverable, stride kinematics provably lost.

**What it costs:** almost nothing. One field. This is the cheapest honesty
available in the whole family, which is why it is specified before anything larger.

### 3.3 Consent is prose and the replay is infinite

The project's stated ethic — *consent and provenance are recorded at every ingest;
the record of who contributed what travels with the artefact* — has no
corresponding structure. The JSONL line carries `t`, `wall_time`, `sender`,
`bytes`, `address`, `types`, `values`, `backing`. There is no consent field.

**The field that resolves it:** performance documentation and the ethics of the
captured body. Because `ScoreReplaySource` can re-perform a take indefinitely,
**consent given once at capture is spent every time the archive plays**. A consent
that cannot be revoked at replay time is not consent to a system that replays. Six
fields are named in the foundations, and field 4 — revocation state, checkable at
replay — is the one that changes code rather than schema.

**What it costs:** `ScoreReplaySource` and `MovementCaptureDriver` acquire a
refusal path. A source that can decline to play is a different contract from one
that always plays, and every consumer must handle it.

### 3.4 The mapping is real and its meaning is unproven

`WekinatorSink` forwards nine raw channels to a learned mapping. The gesture-model
literature windows in the tens-to-low-hundreds of milliseconds, commonly at
≥100 Hz; the audience-perception literature finds spectators cannot reliably
perceive that a gesture caused a sound, and rates acausal-seeming mappings
measurably worse.

**The fields that resolve it:** interactive machine learning (windowed features,
not raw per-packet floats — the role WekiInputHelper plays live and `summary.ts`
already plays offline) and visual music / sonification (legibility of mapping as a
*design* requirement, not a documentation one).

**What it costs:** a windowing stage is a real component with its own contract and
possibly its own package. And the legibility requirement cannot be met in code at
all — it is answered by a performance, or by the blind A/B the foundations
specify, which the family can *host* but not *settle*.

## 4. Invariants — what upgrades may not break

These hold across every proposed direction. A spec that violates one is rejected
rather than negotiated.

1. **One corpus.** Episode 083 captures and every later score remain readable by the same tools. Format evolution is additive and versioned; migration must be reversible.
2. **No record mode.** Recording and performing stay one gesture heard by different listeners. Any API that makes "record" a separate verb has broken the family's central claim.
3. **A frame is a complete state snapshot.** Nine channels per packet, self-contained. Nothing may infer meaning from the *sequence* of two messages — OSC over UDP does not guarantee order, and this immunity is deliberate.
4. **Partial performances stay truthful.** No interpolation, no inferred rate, no statistic that outruns its coverage.
5. **Zero runtime dependencies in `@miadi/osc`.** It is the wire; it stays pure.
6. **The honest limit is published, not hidden.** Where the instrument cannot hear, the record says so. This is the family's grounding and its ethic in one rule.

## 5. Exportation — what this family offers outward

- **npm:** `@miadi/osc`, `@miadi/movement-conductor`, `@miadi/termux-motion`, and `@miadi/foundations` (which publishes this spec's grounding).
- **The chronicle:** Episode 083 holds the practice and its first inquiry; Episode 294 holds the Season 4 toolset framing and a specified-not-built segment.
- **A prototype surface:** Landbase Movement Studio in `miadisabelle/gmtermux`.
- **A falsifiable claim:** the blind A/B that would test whether the song could have been written without the story. The rig exists; the experiment has not run.

## 6. Upgrade specifications

Individual directions live beside this file as `NN-<slug>.spec.md`, each drafted
from an independent proposal pass and each carrying its own argument against.
**They are a menu, not a roadmap** — the point is that a direction can be chosen,
deferred, or refused with the trade visible.

See [`STATUS.md`](./STATUS.md) for which are proposed, accepted, or declined.

🌸: A specification that lists what it cannot do is not a weaker document — it is
the only kind you can actually build on, because the next person knows exactly
where the floor ends.
