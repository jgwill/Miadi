# package `@miadi/media-generation-elevenlabs`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- First provider of `@miadi/media-generation` (jgwill/Miadi#1036), for jgwill/Miadi#1034, specified
  as a stub in `rispecs/media-generation/02-elevenlabs-avatar-video-provider.spec.md`.
- Asked for in Guillaume's voice take `261116144721`, Episode 44 (miadi-chronicle://44), including
  music generation. Music here is a generated audio clip from a prompt; musical composition from ABC
  stays in `@miadi/jeremyai` and jgwill/Miadi#1035.
- The key name `MIADI_ELEVENLABS_API_KEY` is the one jgwill/Miadi#1034 proposes; the webhook secret
  name follows the same `MIADI_` environment law.
- Every endpoint, model and field was read on 2026-11-16 in ElevenLabs' reference (URLs in
  `src/docs.ts`). The avatar-video finding agrees with
  `foundations/production-script-and-take-records/` (source ledger `elevenlabs-avatars-doc`).
- `creatify-aurora` (image plus speech audio, lip-synced) is the closest documented API route to the
  hand-made avatar clips of Episode 44. Whether its output compares with ElevenLabs' avatar product is
  untested; the jgwill/Miadi#1034 pilot can measure it.
- No live call has been made: no key existed when this was written. Tests use the documented
  examples as fixtures and a mocked fetch.
- When ElevenLabs opens avatar video to its API, add the endpoint to `src/docs.ts` from its
  reference page and remove the `unavailable` entry.
