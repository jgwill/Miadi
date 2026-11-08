# package `@miadi/companion-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm, so it holds behaviour and configuration only. Pointers live
here (convention: jgwill/Miadi#685).

- jgwill/Miadi#781: the conversation in the episode room, its replies apart from the episode's
  other recordings, and opening a seat from the episode. First host: Miadi `app/chronicle`
  (`components/EpisodeCompanion.tsx`, `lib/episodeCompanion.ts`, `/chronicle/<episode>/companion`).
- jgwill/Miadi#737: the companion seat as one capability. This package is its `@miadi/companion-ui`
  step; the room is the third caller of the opener, after `/tide` and `@miadi/chronicle-tui`.
  The opener moved here from Miadi `components/tide/companion-opener.tsx`.
- jgwill/Miadi#714: the seat (`tide companion open`).
- The reply records and `speakable` belong to jgwill/miadi-orchestration-kit
  `claude/mia-episode-companion/phone-capture/server.mjs`. `speakable` here must stay equal to
  that one, or voices stop matching their replies.
- First conversation shown: miadi-chronicle://120 (14 takes, 28 replies, 30 voices on 2026-10-13).
- Mission prompt: `miadi-tracing:ceremony/prompt/miadiRun-2610131031-companion-voice-ui-enhancements@1`.
