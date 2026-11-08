# package `@miadi/voice`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The Assembly-Voice capability absorbed onto Miadi primitives (Next.js App Router + Upstash
  KV + Blob/R2). Absorption source: `assembly-handoff/voice/source-specs/` (RISE pack copied
  from `miadisabelle/workspace` `gmusic/assembly-voice/` @ `f3c4b30`). It re-homes the
  behaviour; it does not vendor the standalone Vite app. See also
  miadisabelle/assembly-voice.
- jgwill/Miadi#457: the channel adapter (`AssemblyVoiceAdapter`, `assembly.voice.ready`).
- jgwill/Miadi#604: the voice-to-episode read path (`episode_binding`, per
  `voice-episode-binding.spec.md` § The Binding Record).
- jgwill/Miadi#920: the dialogue publish (`produceDialogue`, `POST /api/voice/dialogue`): several
  personas in order, joined into one track, from the Episode 569 two-voice test.
- jgwill/Miadi#676: Tushell persona. jgwill/Miadi#525, #527, #528, #545: the voice portal on
  :3335; adding a persona also needs the Python engine maps.
- The origin rule (why every message carries its return address): William, 2026-07-29, in
  `src/origin.ts`.
- The local audio store is production-valid on gaia (persistent systemd server, port 3335);
  `BlobAudioStore` is written but untested until a token exists.
- Consumer: the Miadi web app (`app/voice`, `app/chronicle`, `app/api/voice/*`), through a
  `tsconfig.json` path alias to `src/`.
- `TUSHELL-SESSIONS.md` and `rispecs/`: development notes; not shipped.
- The README of 0.3.1 listed 5 personas and SSH-copy variables (`ASSEMBLY_VOICE_HOST`,
  `ASSEMBLY_VOICE_SSH_USER`) that the code no longer reads; rewritten from source 2026-09-25.
