# Companion access: who opens a companion's conversation, who talks with one, who starts one

> Kin: `companion-access.kin.md` · State: `STATUS.md` · Issue: jgwill/Miadi#1427
> The rule is `lib/companion-access.ts`. Its tests are `tests/companion-access.test.mjs`, and those of the companion's page are in jgwill/miadi-orchestration-kit, `claude/mia-episode-companion/phone-capture/test/miadi-access.test.mjs`.

## Intent

Guillaume, 2026-12-25, asked for two things:

1. On the companion's page, access works as it does for an episode. A person seated in the episode's Root Circle has access to that episode, whoever they are.
2. Using a companion and starting one are permissions, given in the factory's administration.

A person who is given a seat finds the episode's conversations, on the site and on the page, without anybody writing their name in a second place.

What was said before this existed was said by people who had not been told that a seat would open it. So a seat reads from the moment this began. The past of one conversation opens to one person when the person it belongs to decides it.

## Current reality (2026-12-25, before this work)

| code | fact |
|---|---|
| F1 | The companion's page opened a conversation to a person named in that conversation's file, and to nobody else. A seat in Miadi opened nothing there |
| F2 | Whether a person might start a companion was read from the administrator's role. No permission named a companion |
| F3 | A ceremony opens to those who took part in it and to everyone seated in its circle (`lib/ceremony-access.ts`). A further conversation is held in a ceremony. The conversation every episode has is held in the Root Circle |
| F4 | 48 of 250 episodes have a Root Circle |

## Desired state

1. **One answer.** For a person and an episode: whether it opens and why, which of its conversations open, which companions they may talk with, which they may start. Every surface reads it, and none writes a rule of its own.
2. **A seat opens, from one moment on.** A seat in the Root Circle opens the episode and its own conversation. A further conversation opens as the ceremony that holds it does. Either is read from `seat_from`, one moment for every person and every episode. A conversation begun later opens whole. The administrator's role alone opens no conversation in this answer.
3. **Two permissions for each companion.** "Talk with Orpheus" and "Start Orpheus". To start one includes talking with it. An administrator holds them all and gives them in `/admin`. A permission names a companion and never an episode, so it means the same wherever a conversation is held.
4. **A companion is added in one place**, the list `COMPANION_SEATS` of `@miadi/companion-ui`. Its two permissions, its row in `/admin` and its place in the answer follow.
5. **Private stays private.** What a person and a companion say to each other is never public, with or without a permission.

## The answer

`GET /api/companion/access`, for the person signed in. `?episode=<folder>` limits it to one. `?login=<login>` asks for another person, by an address or by `<handle>@github`, and is answered to whoever holds `manage_people` and to the factory's own writer token.

```json
{
  "person": { "id": "node:human:…", "name": "…" },
  "administrator": false,
  "companions": [{ "id": "orpheus", "name": "Orpheus", "use": true, "start": false }],
  "episodes": { "<folder>": { "why": "seat", "ceremonies": ["<ceremony id>"] } },
  "seat_from": "<time>"
}
```

- `why` is `seat` when they sit in the Root Circle, and `null` when only the ceremonies listed open.
- `seat_from` is the moment from which a seat reads (`SEAT_READS_FROM` in `lib/companion-access.ts`). An answer without it opens nothing by a seat.
- An episode where nothing opens is absent.
- A login nobody holds, or a person who was deactivated, answers `person: null` and opens nothing.
- The answer carries no word of a conversation.

## The rules, in the order the companion's page applies them

| code | rule |
|---|---|
| R1 | The host's own person, and a program of this machine, read as before. Miadi is not asked |
| R2 | A person named in a conversation reads it, from the hour written beside their name, or from its start when none is written, and may answer in it. That is how the past of one conversation is opened to one person |
| R3 | Otherwise their seat opens it from `seat_from`. Where the conversation limits somebody by a later hour, whoever comes by a seat reads from that hour |
| R4 | A seat reads. It answers with the permission to talk with that conversation's companion |
| R5 | A take starts a companion that is away only when its sender may start it. Otherwise it is kept, and waits |
| R6 | Starting a companion, or a conversation of one's own, asks for the permission to start that companion |
| R7 | When Miadi does not answer, only the names written in the conversations count. Nothing more opens |
| R8 | A composition has no circle, so no seat opens a conversation about one |

R3's later hour is the conversation's own because one person may hold two accounts, and the limit was written for one of them.

The moment of R3 and the hour of R2 cut the same things, in every door of the page: the messages and their marks, the list of replies, what the companion is said to be answering, a take's sound, pictures and words, a reply's voice, each step of its walk, the file on its card and a thumb on it. A reply to something said before stays with it, however late the reply came. Starting a companion for a take from before is refused.

## On the site

- `/api/tide/companion` starts a companion for an administrator as before, and for a person given "Start", in an episode their seat opens or a ceremony they read. Only an administrator archives a companion's session.
- `/api/chronicle/companion/*` applies R4 and R5, asks the ceremony's own reading rule and signs its caller, by each login they have. The hour a conversation gives one of those logins holds there too. For whoever is no writer it also names `seat_from`, and the page's service cuts what it answers by R2 and R3.
- What an administrator reads in an episode's room on the site is unchanged by this work, except in a conversation that names one of their own logins with an hour. There that hour holds.

## Scenarios

1. A musician is seated in an episode's Root Circle. They open the companion's page and read the conversation with Orpheus. The page says that they read it and may not answer, and which permission to ask for.
2. An administrator gives them "Talk with Orpheus". They record. Orpheus is away, so the take is kept and waits, and the page says so.
3. They are given "Start Orpheus". Their next take starts it. They may also begin a conversation of their own with Orpheus. Mia is not offered to them.
4. A guest is named in one conversation from 14:00 on, and is later seated in the circle. They still read that conversation from 14:00, and the others from `seat_from`.
5. A person seated in a circle opens a conversation that began a month earlier. They read what was said since `seat_from`. A reply given today to a take of last week is not there. The conversation begun this morning is there from its first word.
6. The person whose conversation it is wants one of those seated to read its past. Their name is written in that conversation with no hour. It opens whole to them alone, and no other conversation does.

## Proposal, given to nobody

A guest who should bring Orpheus into an episode of their circle by themselves would be given `companion_start_orpheus`, "Start Orpheus". It lets them press Start, wake it by recording, and begin a conversation of their own with it, wherever a conversation opens to them. It includes talking with Orpheus and says nothing of another companion. Each session runs on the factory's own account, which costs money. It is given in `/admin` when a guest needs it, and not before.

## Path

1. Done: the permissions, the answer, its door and the site's routes, in this repository.
2. Done: the page asks the answer, in jgwill/miadi-orchestration-kit.
3. Next, elsewhere: the rules a person writes about what else to share (`rispecs/sharing-rules/`, jgwill/Miadi#1426). They stand on this answer.
4. Next, when a guest needs it: "Start Orpheus", as proposed above.
5. Open: on the site, the takes of a ceremony are shown to writers only (`app/api/ceremony/[id]/exchange/route.ts`), while the page shows them to a seat.
