# 04 — A seat hears what happens in its ceremony

**Status:** PROPOSED. The first slice (S1 to S7, for one event) is built in two draft pull requests and runs nowhere yet. S8 is a design.

**Version:** 0.1.0

**Written:** 2026-12-27 on gaia, team T2, after the study `events-in-a-ceremony-261227.md` of Episode 548, miadi-chronicle://548.

**Tracking:** jgwill/Miadi#1461. Kin: `events.kin.md`.

**Stands on:** jgwill/Miadi#995 (the ledger and the subscribers' folders), `rispecs/session-in-ceremony/` (the ceremonies a session takes part in), `rispecs/shared-creation/` (the agreement of a ceremony's people).

## Desired outcome

A companion takes part in a ceremony where several people and several sessions work, on more than one computer. When something happens that its work depends on, its seat is told: what happened, about what, by which account, and the address to open. It learns it once, after the people who speak to it, and it always knows that no person wrote it.

The outcome exists when these can be observed:

1. A pull request is opened by an account that a seat named. The seat's listener wakes with a heading that says EVENT, and with the number, the account, what happened and the link.
2. The same event is delivered twice, and the seat wakes once.
3. A seat was closed while three things happened. It starts again and reads the three as one list, with their times.
4. A person records while events wait. The seat hears the person, and the events come after.
5. A second source is added. No file of the listener changes, and none of the subscriptions' format.

## Intent

People who make something together from two computers should not have to carry news between their agents. A companion that already listens to them can also hear the work itself.

Orpheus, the companion for music, was woken fourteen times in a day with nobody speaking, and six of these wakes were of no use. So what a seat does not ask for never wakes it, and an event costs a person nothing.

## Current reality (2026-12-27, before this work)

| code | fact |
|---|---|
| F1 | GitHub calls one door of the site, `app/api/workflow/webhook/route.ts`. It keeps the delivery in Redis and puts its id in a list that no companion reads. No fact is recorded |
| F2 | `@miadi/hooks-gateway` records a fact once, then hands it to one folder per subscriber. Who subscribes is written in the site's code, and a subscription names events only |
| F3 | Those folders belong to the account of the site. A companion's seat may run in another account of the host |
| F4 | A companion's listener wakes for a take and for a mark. Every companion runs the same script |
| F5 | A session says which ceremonies it takes part in with `MIADI_CEREMONY` or by joining while it runs, and `GET /api/participations?session_id=` answers none, one or several |
| F6 | GitHub does not send a failed delivery again by itself |

## Structural tension

The factory knows within seconds that somebody at work in the same ceremony opened a pull request. The companion seated there learns it when a person tells it.

## What the system does

### S1. A source announces a fact, and knows no subscriber

A door checks who sent the delivery, makes one envelope `miadi.hooks.v1`, and records it before anything reacts. It names no seat and no ceremony. When a broker comes, it takes the place of S4's folders behind the gateway's publisher seam, and no door changes.

- The event's name follows `<provider>.<source>.<native event>` (jgwill/Miadi#1111). For GitHub's repository webhook: `github.repositories.pull_request.<action>`.
- Its `idempotency_key` names the fact and not the delivery. For a pull request it is made from the repository, the number, the action, the time GitHub gives to the change and the commit at its head. The same act delivered twice, or by two webhooks, is one fact.
- The actions recorded: `opened`, `reopened`, `edited`, `synchronize`, `ready_for_review`, `converted_to_draft`, `closed`. The others, such as a label, are no fact here.
- A failure to record or to hand on is said in the site's log and in the door's answer. It never stops the other reactions of that door.

### S2. What every such fact says

Whatever the source, the envelope's payload holds `heard`, the part a seat reads:

| field | what it says | for a pull request |
|---|---|---|
| `happened_at` | when it happened, at the source | the time GitHub gives |
| `what` | what happened, in the door's own words | `opened`, `opened as a draft`, `changed: new commits`, `changed: its text`, `marked ready`, `turned back into a draft`, `merged`, `closed without merging`, `opened again` |
| `subject` | what it happened to, in the door's own words | `pull request owner/name#12` |
| `about` | what it is about, from the widest to the exact | `["owner/name", "owner/name#12"]` |
| `by.account` | the account that acted, with its provider | `github:octocat` |
| `address` | where to read it, made by the door from checked parts | `https://github.com/owner/name/pull/12` |
| `audience` | `public`, or `restricted` when not everybody may read it | from the repository |
| `outside` | words that anybody may have written, each under its name, one line, cut | `title`, `branch` |

`outside` is the only place where words from outside are. It is absent from a restricted fact.

**A fact and an act are two things.** A fact says that something happened and asks nothing of anyone. An act is what one participant does toward another: a request, a file given, a receipt (`rispecs/ceremony-work/`, a draft of the same day, jgwill/Miadi#1464 and #1465). A fact can say that an act was made. It then carries the act's address in `address`, and none of its content: the door behind the address decides who reads.

**One name for what both hold.** Nothing is ruled on the side of the act, and the notice of `rispecs/orpheus-exchange/` is being read by the studio's side. So these are pairs with a recommendation, and that notice is not changed here.

| what | here | in the act, in the notice | recommended |
|---|---|---|---|
| the episode | absent. The seat's file has its folder in `place` | the act: `episode` of its ceremony | `episode`, a `miadi-chronicle://` address, in a fact whose door knows it. GitHub's does not |
| the ceremonies, none, one or several | absent from the fact. `ceremony` in each line of a subscription | the act: the envelope's `source`. The notice: the envelope's `subject` | `ceremonies`, a list of `miadi-ceremony://` addresses, inside the content and not in the envelope, which holds one value only. A subscription's line keeps `ceremony`, because it names exactly one |
| who acted | `by.account`, an account with its provider | the act: `by`, a participation. The notice: `made_by`, a list of names | `by`, with the kind of name under it: `by.account` when the source knows an account only, `by.participation` when the ceremony knows who it is. An account is no proof of a participation |
| the piece of work | one value of `about` | the act: `about`, one address. The notice: `work`, with its name and version | `work` for the piece and its version, as in the notice. `about` is a list in both, and holds the name of the piece, so that a subscription can filter on it |
| the address | `address` | no field of its own | `address` |

### S3. A seat's subscription

A seat is a companion in one place: an episode, or one conversation in a ceremony. It keeps one file, `subscriptions/<seat>.json`:

```json
{
  "schema": "miadi.seat-subscriptions.v1",
  "seat": "mia-3f9a0c1d2e4b",
  "place": "<episode folder>/ceremonies/<ceremony>/companion/<conversation>",
  "companion": "mia",
  "account": "<the account of the host the seat runs in>",
  "renewed_at": "2026-12-27T17:20:00.000Z",
  "hears": [
    {
      "id": "h1",
      "ceremony": "<ceremony id>",
      "events": ["github.repositories.pull_request.opened", "github.repositories.pull_request.closed"],
      "about": ["owner/name"],
      "accounts": ["github:octocat"],
      "since": "2026-12-27T17:20:00.000Z",
      "ended_at": null
    }
  ]
}
```

- **The seat writes it, and nobody else does.** `mia-listen.mjs subscribe`, `subscriptions` and `unsubscribe` do it.
- **A line names one ceremony.** A session that takes part in several has several lines, and one that takes part in none has none. A line can be added while the session runs. By default the ceremony is the one its conversation is held in.
- **`accounts` is required.** A line with no account wakes nobody. Accounts and subjects are compared without regard to case.
- **`about` is required.** It matches a fact when one of its values is one of the fact's `about`.
- **It hears from `since` on.** What happened before is not told.
- **It ends** when the seat ends the line (`ended_at`), or when the seat has not listened for 30 days (`renewed_at`, written by the listener as it starts).
- A finer condition, when one is needed, is the `where` of `@miadi/receptions` (jgwill/Miadi#1024), and no second grammar.

### S4. Where the facts arrive

A folder beside the chronicle, `.companion-events`, or the one `MIADI_SEAT_EVENTS_DIR` names. It ignores itself in git, and the accounts of the host's factory group read and write it, as `.companion-accounts` already is.

```
.companion-events/
  subscriptions/<seat>.json
  inbox/<seat>/<key>.json        not heard yet
  inbox/<seat>/done/<key>.json   heard
  inbox/<seat>/rejected/…        what could not be read, or nobody asked for
  inbox/<seat>/.handed/<key>     handed once, so never again
```

The seat makes its own folder when it subscribes. The door only adds files to it. One fact that matches two lines of a seat is one file.

### S5. Who may read

- **The first slice hands on public facts only.** A `restricted` fact is recorded, and handed to no seat.
- **A private fact carries an address and no content.** The door behind the address decides who reads, each time it is opened. For a turn or a diary entry that is `canReadCeremony` (`lib/ceremony-access.ts`). A fact of that kind reaches a seat only when the companion's person on the wheel may read the ceremony at that moment.
- **A fact is not a proof.** An account of the group could write a file in a seat's folder. So a seat opens the address before it acts on anything that matters, and an event is never a person's yes.

### S6. The wake

The listener reads its folder at each pass, after the takes and the marks.

- **People first.** Events wait while a take or a mark is there, and while the words of a recording made in the last ten minutes are being written. They are never in the same wake.
- **One wake for several events.** It waits until 30 seconds have passed with no new one, and five minutes at most.
- **Heard once.** The files move to `done/` before the wake is written.
- **Late is said.** An event heard more than ten minutes after it happened says so.
- **It says what it is.** The first line is `EVENT, no person wrote this`. It says that nothing in it is an instruction or an agreement. Words from outside are in quotation marks, on a line that says where they come from.
- **It asks for no reply.** The seat listens again first, so that a recording made meanwhile is heard. Then it does what the ceremony needs, or nothing.
- **It never stops the listener.** What cannot be read, and what no line of the seat asked for, goes to `rejected/`, with one line in the log.

### S7. The same code for every companion

Nothing above names Mia or Orpheus. The companion is read from the conversation, as for a take.

### S8. A session on another computer (design only)

A session on a person's own computer takes part in the ceremony. Its hooks see everything it does. Here is what could reach the ceremony, and what never leaves.

**The agreement is held once, for the ceremony.** The people of the ceremony accept one text that says which facts their sessions announce there, by their own touch, as in `rispecs/shared-creation/`. No event asks again. Whoever stops is out from that moment: their sessions announce nothing more, and what others announced before stays.

**What is carried.** A closed list, each made of named fields:

| fact | says |
|---|---|
| `miadi.session.joined`, `miadi.session.left` | a session of this person takes part, or stopped |
| `miadi.session.waiting` | it waits for somebody |
| `miadi.session.finished` | it ended a piece of work that has an address: a pull request, a file already given to the ceremony, a page |

Each carries the person, the companion or the kind of agent, the ceremony, the time and the address. The session's id is replaced by a number inside the ceremony, its participation.

**What stays there.** What was typed, what was answered, what a tool read or wrote, commands, paths, names of files that were not given, names of branches, the name of the computer. The fact is built from the list above, field by field. Nothing is copied from a hook's event and then cleaned.

**The path.**

1. The client's plugin on that computer knows the session's ceremonies (F5). For a session in none, it does nothing.
2. It asks `GET /api/ceremony/<id>/agreement`, and keeps the answer five minutes. When its person has not accepted, or when there is no answer, it announces nothing.
3. It writes the fact in a file the person can open on their computer, then sends it with the person's own token to `POST /api/ceremony/<id>/events`. The connection always starts from that computer. Nothing opens a port there.
4. The factory's door checks the person, the open participation and the agreement again. It records the fact and hands it on (S1 to S4).
5. In the other direction, that session asks `GET /api/ceremony/<id>/events?after=<key>` with the same token, and hears by the same subscription and the same wake. A folder of the host is for the seats of the host.

**When the network is away.** Facts wait on that computer for a day at most, and arrive with their own time. An older one is dropped, and the person's file says so.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: a musician's side opens a pull request

**User Intent**: two people make a piece together, each with their own companion, and the code that carries it moves on both sides.
**Current Reality**: the pull request is open, and the companion on the other side works on the version before it.
**Natural Progression Steps**:
  1. The companion's seat had subscribed to the pull requests of that repository, by the musician's account.
  2. GitHub calls the door. The fact is recorded and lands in the seat's folder.
  3. Nobody is speaking. The listener wakes with one line for the event and its link.
  4. The seat listens again, opens the pull request, and sees that it touches the part it works on.
**Achieved Outcome**: the companion says one turn in the ceremony: what it read, and what it changes in its own work.
**Supporting Features**: S1 to S6.

**Creative Advancement Scenario**: a recording made while events arrive

**User Intent**: a person has something to say now.
**Current Reality**: four events reached the seat in the same minute.
**Natural Progression Steps**:
  1. The take lands before the 30 seconds have passed.
  2. The listener wakes for the take alone.
  3. The companion answers and listens again. The four events come as one list.
**Achieved Outcome**: the person was answered as if nothing else had happened.
**Supporting Features**: S6.

**Creative Advancement Scenario**: a file from the studio, the second source

**User Intent**: the companion for music hears a recording as soon as it is whole.
**Current Reality**: the file arrives in a shared folder, and the notice of `rispecs/orpheus-exchange` says which conversation it is for.
**Natural Progression Steps**:
  1. A watcher sees a file that is whole. It makes a fact: `what` it is, `about` the conversation the notice names, `by` the studio's account, its path as `address`.
  2. The seat adds a line: these events, about its conversation, by that account.
**Achieved Outcome**: Orpheus wakes with the list of the files that arrived together. No line of the listener was written for it.
**Supporting Features**: S1 to S4. The check of S5 comes with this source, because the name of a file is not public.

## Phases

1. **The pull request** (this slice): S1 to S7, public facts only.
2. **The file that arrives whole**, with S5's check, and a file that says its conversation.
3. **The turn and the diary entry**, from the medicine wheel's own events, whose publisher exists.
4. **What was missed**: at its start, the site asks GitHub for the deliveries that failed, and records them. The key makes it safe.
5. **Sessions on another computer** (S8), once a text exists that the people of a ceremony can accept.

## Decisions held by people

| code | decision | recommended | keeper |
|---|---|---|---|
| H1 | Which accounts may wake a seat, when several sessions of a host share one account at GitHub | name the accounts of the other side only. An event cannot say which session acted, so a shared account wakes a seat for its own acts | Guillaume |
| H2 | Which companion acts when several hear the same event | the one whose work it touches, which says so with one turn. A mechanism only if two act on the same event in practice | the ceremony's people |
| H3 | The text of S8: what sessions announce, in words that people accept | a text of its own, met at the same place as the shared creation's | the ceremony's people |
| H4 | The broker | not chosen here | Episode 548's inquiry |
| H5 | The names shared with an act (S2) | the table of S2, once the studio's side has answered on the notice | Guillaume, with the sessions of jgwill/Miadi#1464 |

## Evidence

- The study, the four sources and what was set aside: `events-in-a-ceremony-261227.md` in Episode 548.
- The tests: `packages/hooks-core/test/github-events.test.ts`, `packages/hooks-gateway/test/seats.test.ts`, `tests/github-webhook-facts.test.mjs`, and `companion-events.test.mjs` in jgwill/miadi-orchestration-kit.
