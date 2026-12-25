# Companion access: kin

> Speaks for `./SPEC.md`.

## Who I am, where I come from

The specification of who opens a companion's conversation and who may talk with or start one, written on 2026-12-25 with the code that does it.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| jgwill/Miadi#1427 | walks beside | this repository | The steps are checked there |
| `lib/ceremony-access.ts`, jgwill/Miadi#1165 | we rely on | this repository | It says who reads a ceremony. We ask it with `seatOnly` and add no second rule |
| `lib/community/permissions.ts`, `/admin` | we rely on | this repository | The catalog where a permission is named, and the page where it is given |
| `@medicine-wheel/community-identity` | we rely on | jgwill/medicine-wheel | Who a person is, what a Root Circle is, who sits in it. A change there goes there first |
| `@miadi/companion-ui` (`COMPANION_SEATS`) | we rely on | `packages/companion-ui/` | The one list of companions. Adding one there adds its two permissions here |
| `claude/mia-episode-companion/phone-capture/` | relies on us | jgwill/miadi-orchestration-kit | It asks `/api/companion/access` by login. A change of the answer's shape is told there, and shipped here first |
| `rispecs/episode-audience/`, jgwill/Miadi#1369 | walks beside | this repository | Who sees which part of an episode. We say it for the companion's conversations alone |
| `rispecs/sharing-rules/`, jgwill/Miadi#1426 | relies on us | this repository | The rules a person writes about what else to share stand on this answer, and share its words: seat, talk with, start |
| Episode 587 (miadi-chronicle://587) | came from | the chronicle | The mission, its table of who reads what, and the person's answer to it |
