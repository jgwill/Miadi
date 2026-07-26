# @miadi/voice

The Miadi voice layer — the Assembly-Voice capability absorbed onto Miadi
primitives (Next.js App Router + Upstash KV + Blob/R2). It lets any agent or
route produce a persona-voiced Edge-TTS message, append it to a shared ledger,
broadcast it live, and (via the `#457` channel adapter) emit
`assembly.voice.ready`.

Absorption source: `assembly-handoff/voice/source-specs/` (RISE pack copied from
`miadisabelle/workspace` `gmusic/assembly-voice/` @ `f3c4b30`). This package
re-homes the same behavior; it does not vendor the standalone Vite app.

## Surface (by phase)

| Module | Phase | Purpose |
| --- | --- | --- |
| `src/types.ts` | P0/P1 | `VoiceMessage`, `Persona`, `VoiceMap` (from `data-api-contracts.md`) |
| `src/personas.ts` | P0 | 5 personas ported verbatim from `assembly-personas.json` |
| `src/voice-map.ts` | P0 | persona/lang → Edge-TTS voice resolution (`voice-map.json`) |
| `schemas/*.json` | P0 | `voice-message` + `persona` JSON schemas (verbatim) |
| `scripts/tts-generate.py` | P0 | Edge-TTS engine (verbatim; free, no API key) |
| `src/ledger.ts` | P1 | KV-backed `VoiceLedger` (replaces `messages.json`) |
| `src/producer.ts` | P1 | `produce()` → Edge-TTS → Blob/R2 → ledger append |
| `src/adapter.ts` | P5 | `AssemblyVoiceAdapter` (#457) + `assembly.voice.ready` + dry-run |

## Voice map

persona → voice: `aureon`→`fr-FR-DeniseNeural`, `salix`→`fr-FR-HenriNeural`,
`nyro`→`en-US-AriaNeural`, `jamai`→`en-US-AndrewNeural`,
`synth`/`jerry`→`en-US-GuyNeural`. Defaults: `fr`→`aureon`, `en`→`nyro`.

## Config (env)

`KV_REST_API_URL`, `KV_REST_API_TOKEN` (ledger/SSE), a Blob/R2 credential set
(audio storage — **required for the producer**), plus `ASSEMBLY_VOICE_HOST`,
`ASSEMBLY_VOICE_SSH_USER`, `ASSEMBLY_VOICE_DEFAULT_PWD` (SSH/pwd copy). Edge-TTS
stays free; no paid TTS, no committed secrets.
