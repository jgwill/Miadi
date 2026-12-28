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
- jgwill/Miadi#1197 and jgwill/miadi-orchestration-kit#54: the companion in a ceremony. The spec is the
  kit's `claude/mia-episode-companion/rispecs/companion-in-circle/`. The exchange's writer is that
  plugin's `scripts/companion-exchange.mjs`; `readCeremonyExchange` reads what it writes and never
  writes. `readRootCeremony` keeps the rule of `root_ceremony` in
  `runtime/tide-runtime/tide_runtime/companion.py`: change the two together. Hosts of the opener:
  Miadi's `components/companion/` (the ceremony and circle pages), `EpisodeCompanion.tsx` and
  `components/tide/companion-opener.tsx`; `lib/companion-places.ts` builds their places.
  They pass `components/companion/companion-transport.ts`, which tells the page that a start was asked for;
  `running-companions.tsx` beside it says from the server what runs, with the phone page and its QR code.
- A seat is added to `COMPANION_SEATS` when `tide companion open --seat` accepts it
  (`COMPANION_SEATS` in `companion.py`). `/api/factory/agents` lists the registered agents among them:
  a seat with no agent there, Orpheus today, has no glyph in the cockpit's bar and is chosen in the opener.
- The reply records and `speakable` belong to jgwill/miadi-orchestration-kit
  `claude/mia-episode-companion/phone-capture/server.mjs`. `speakable` here must stay equal to
  that one, or voices stop matching their replies.
- First conversation shown: miadi-chronicle://120 (14 takes, 28 replies, 30 voices on 2026-10-13).
- 0.6.0 (`written`) is jgwill/miadi-orchestration-kit#390: a message a person typed without recording
  is kept where a take is, with `message.json` and no `capture.json` (`@miadi/companion-message` 0.4.0).
  Without it, an editor's page would show that folder as a take with no transcript.
- Mission prompt: `miadi-tracing:ceremony/prompt/miadiRun-2610131031-companion-voice-ui-enhancements@1`.
