# Episode 141 adjustment — Telegram MP3 delivery invariant

## Context

Episode 141 brings the MightyEagle/Yaupon herd and its cross-session runtime to life. The same runtime must carry one operator-facing media invariant across every serving agent and session.

## Invariant

All generated or republished audio delivered to Telegram MUST be MP3. The platform MUST NOT deliver OGG, OGA, or Opus voice-note artifacts to Telegram.

Historical archive masters may remain unchanged. When the available source is OGG/Opus, the serving lane MUST create a verified MP3 derivative and deliver that derivative through Telegram's audio-player path (`sendAudio`), without `[[audio_as_voice]]`.

## Acceptance criteria

1. Gateway auto-TTS requests an `.mp3` output path for Telegram.
2. Telegram receives MP3 through its audio path rather than OGG/Opus through its voice-note path.
3. Agent guidance requires MP3 generation or transcoding before Telegram delivery.
4. A regression test fails if Telegram auto-TTS requests or sends an `.ogg` path.
5. The Episode 141 conductor stream receipts this invariant so active herd sessions can adopt it.

## Verification

- Run the gateway auto-voice format regression test.
- Inspect the generated request path and adapter call path; both must end in `.mp3`.
- For a live delivery, require Telegram response metadata identifying an audio attachment, not merely a successful text send.

## Related platform-discovery correction

The Episode 141 Miadi plugin exposes the `/api/hooks` read prefix, but the concrete hook-discovery route is `/api/hooks/list`. Calling the prefix root correctly returns 404; calling `/api/hooks/list` returns the installed-hook inventory. Tool guidance MUST name the concrete route so an allowed prefix is not mistaken for an implemented endpoint.