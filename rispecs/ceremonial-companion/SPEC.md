# Ceremonial companion: stub specification

**Status: STUB.** Its sections are named and held open. A design session fills them. Nothing here is implemented, and nothing is a ruling unless a section says so.

Opened 2026-12-06 by Mia, companion seat of Episode 587 (miadi-chronicle://587), at Guillaume's word in take 261205200545. Issue: jgwill/Miadi#1197.

## Intention

A Mia episode companion is started inside a ceremony: a talking circle where Mia sits with the person. Several companions can then run in one episode, each in its own ceremony, and the conversation between the person and Mia is visible in that ceremony. Guillaume's reason: when the factory's talking circle chat memory is asked, it knows what was posted as turns and diary entries, so a conversation held in a ceremony becomes something the circle remembers. It gives an episode room for several conversations at once, and it extends further than one episode.

## Current reality, measured 2026-12-06

- The companion is the Claude Code plugin `mia-episode-companion` (jgwill/miadi-orchestration-kit, 0.6.9). Its listener, `mia-listen`, is bound to one episode folder. A take recorded on the phone page for that episode wakes it, and the reply goes back to that phone page.
- One companion runs per episode in practice, because the listener keys on the episode.
- The conversation lives in the seat's transcript, the episode's `captures/` and the phone page's replies. It reaches a ceremony only when the companion decides to post a turn (`POST /api/ceremony/<id>/turns`) or a diary entry (`POST /api/ceremony/<id>/diary`).
- A ceremony is opened in a circle with `POST /api/circles/<id>/ceremonies`, and carries turns, diary entries and an `episode_path`.
- On 2026-12-06 at 00:45 UTC Iggy addressed Mia in ceremony `175f98e9-38ba-4e13-8a87-4e5d5bc66cbc` of Episode 587. The exchanges between Guillaume and Mia that her turn follows were on the phone page, not in the ceremony.

## Desired outcome

- A companion is started from a ceremony. The ceremony names the episode, the person and the companion seat, and the seat's listener is bound to that ceremony.
- A take recorded for that ceremony wakes that companion only. Its exchange is written into the ceremony: the take's substance and Mia's reply as turns. The person's dictated words are never posted verbatim.
- Several companions run in one episode, each in its own ceremony.
- The circle chat memory answers from these exchanges as it does from other turns and diary entries.

## What this is not

- Not a replacement of the phone page. The take is still recorded there.
- Not the Weaverbird access work (jgwill/Miadi#1196). A companion reached from Weaverbird could be one of these companions.

## Open sections

- **S1 · Start.** How a ceremony starts a companion seat (`miadi-run start`, `mct new`, `tide companion open`), and what the seat is told at birth.
- **S2 · Address.** How a take names its ceremony: the phone page, `capture.json`, the listener's binding.
- **S3 · Exchange.** What each exchange writes into the ceremony: the take's substance, the reply, the decision ids that preceded it.
- **S4 · Consent and visibility.** Who in the circle sees the exchange, and what the person keeps out of it.
- **S5 · Memory.** How the circle chat memory reads these exchanges.

## Related

- jgwill/Miadi#1197, this specification's issue
- jgwill/Miadi#1184, the ceremony and threshold model
- jgwill/Miadi#1196, Iggy's access to diagrams
- jgwill/miadi-orchestration-kit#189, a companion in any episode decides like Episode 587's
