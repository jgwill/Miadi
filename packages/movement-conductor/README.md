# @miadi/movement-conductor

Movement conducted into musical expression — one source, many listeners.

The phone's sensors are sections of an orchestra: each reports at its own
cadence. The conductor holds the latest frame and, at each beat of the chosen
tempo, gives it to every listener at once — the machine-listener (Wekinator,
`/wek/inputs`, nine float channels), the score being recorded, and live
meters. **Recording and performing are one gesture heard by different
listeners.**

Carries forward Miadi Chronicle Episode 083 (landbase movement capture to
Wekinator): the score format is line-per-packet JSONL with a summary sidecar,
field-compatible with the Episode 083 captures — old and new scores are one
corpus, and every capture in the chronicle can perform again through
`ScoreReplaySource`.

## The frame contract

| Channels | Meaning | Unit |
|----------|---------|------|
| 1–3 | user acceleration (gravity removed), x y z | g |
| 4–6 | rotation rate, x y z | rad/s |
| 7–9 | attitude — roll, pitch, azimuth/yaw | rad |

## Pieces

- `Conductor` — one `MovementSource` → many `MovementSink`s, with an optional
  tempo (fps) that holds each section's last note between beats.
- Sources: `OscListenerSource` (the wire — what the Episode 083 listening host
  was), `ScoreReplaySource` (the corpus as an instrument); the Android body
  lives in `@miadi/termux-motion`.
- Sinks: `WekinatorSink`, `ScoreRecorder` (JSONL + `*.summary.json`),
  `LiveTap`.
- `MovementCaptureDriver` — implements `@miadi/capture`'s `CaptureDriver`, so
  a movement score is a **take**: TLID-named, in the take library, with
  provenance that survives a restart (`extension: "jsonl"`).
- `SummaryAccumulator` — the honest reading: per-channel stats, acceleration
  and rotation magnitudes, and rate fields that keep partial performances
  truthful.

Specification of record: `rispecs/movement-conductor.spec.md` in
miadisabelle/gmtermux.
