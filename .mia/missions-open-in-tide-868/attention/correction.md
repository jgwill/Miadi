# A2 was misdescribed (2026-11-03)

The card said "run the daily refresh with --latest to bring 20 first-party ranges to what is published".
`node scripts/ops/verify-published-deps.mjs` shows the 20 ranges are in published manifests of
@miadi/capture, capture-service, chronicle-tui, episode-capture, musical-composition-to-episode,
plan-insight, tracing, transcription, the `miadi` package and `passages`, behind
@miadi/episodic-memory-schema 0.17.1, inquiry-weave 0.18.8, voice 0.4.0, voice-client 0.3.0,
voice-mcp 0.5.0, capture-ui 0.2.0, chronicle-tui 0.22.0, hooks-interpreter 0.9.0.
A refresh does not move them: each package needs a bump and a publish. Jev's "would do now" at
0.93 was scored on the wrong text, so it is no ruling on the real act. It stays with the delivery
sweep (jgwill/Miadi#724).
