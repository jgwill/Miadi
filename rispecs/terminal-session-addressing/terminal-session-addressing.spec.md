# Terminal Session Addressing

How a person or an agent names the terminal session a piece of work came from, and
how that name leads back to the session for a person who may follow it.

> RISE specification, drafted 2026-11-07 for a ceremony to review. Companion:
> `terminal-session-addressing.kin.md`. The grammar and doors that exist are in
> `rispecs/miadi-chronicle-dsl/SPEC.md` §14. Tracking: jgwill/Miadi#968,
> jgwill/miadi-orchestration-kit#139.

---

## Intent

Guillaume ended the message of commit e7db5c7f with
`miadi-tmux://mia@gaia:mino-t3-2611071211-fork1-t5-miadi-film-apt-2611071058`. That line
says where the work came from: which seat, on which host, under which account. It is an
act of accountability, written where the work landed.

The intent is that such a line is a working address everywhere the factory reads text,
and that following it reaches the session, or what is known of it, through a door that
knows who is reading.

## Desired Outcome

1. **A citation is evidence.** A terminal session address written in a commit, a
   review, an episode, a circle turn or a GitHub message names one session on one host
   under one account. With the time it was written, it resolves to the agent sessions
   that ran under that name then, by the binding line.
2. **Every reader meets the same address.** The episode room, a circle turn, a diary
   entry, `inquiry-weave resolve`, a terminal and a desktop all read one grammar.
3. **Following it goes through a door.** A visitor is asked to sign in before anything
   is said about a host. A person who runs the host reaches the session in that host's
   cockpit. A person on another host is told where it lives.
4. **One terminal front for the factory.** A web front, proposed by Guillaume as
   `terminal.sanctuaireagentique.com`, lists the terminals of every factory host and
   opens one through the cockpit of the host that holds it. Where a desktop application
   is installed on Ubuntu, it takes the click. Where it is not, the click reaches this
   front.
5. **An address in a GitHub message is an event.** When one appears in a commit, an
   issue or a comment, the factory records the relation between that message and the
   session, the way `rispecs/events/` records other factory events.

## Current Reality (measured 2026-11-07)

| part | state |
|---|---|
| grammar | `miadi-tmux:<account>@<host>:<session>`, `//` accepted. `@miadi/inquiry-weave` `src/tmux-dsl.ts` parses it, and the session is spelled the way tmux allows. All 124 session names on gaia's two tmux servers parse. |
| chips | `@miadi/reference-ui` renders `❯ tmux <session>`. A person signed in sees a dashed chip with no link for a session this front's cockpit does not show. |
| open door | `/api/chronicle/open` asks a visitor to sign in for every address. It sends a signed-in person to `/tide?mux=tmux&session=<session>` when the account and host are the ones this front's cockpit shows, and to a readable page otherwise. |
| resolve door | the address read back for a visitor; for a person signed in, whether this front opens it. Never whether the session is alive. |
| terminal | `miadi-terminal` 0.4.8: a click in tmux on a session of this account, this host and this server moves the clicking client there. Anything else opens the door. A click starts no ssh and types into no pane. |
| desktop | `x-scheme-handler/miadi-tmux` opens the door in the browser. |
| across hosts | none. Gaia's cockpit shows the tmux server of account `mia` on gaia. Ilex has its own. No front lists both. |
| time | the binding line (`/src/_sessiondata/data/terminal_bindings.jsonl`) records which agent session ran under which tmux name, and when. No door reads it for an address yet. |
| GitHub | a mention in a commit is text. Reactions are polled (jgwill/Miadi#688). Webhooks reach the factory through ngrok. Nothing reads an address in a message. |

## Structural Tension

People and agents already cite sessions by address, and each citation is evidence of
where work came from. But the address opens only on the host that holds the session,
for the account that runs it, and it says nothing of which agent session it meant at
the time it was written. The tension is between a name that is already written into
the record and a factory that can follow it back for only one host at a time.

## Specifications

### S1. The address

`miadi-tmux:<account>@<host>:<session>`, as `rispecs/miadi-chronicle-dsl/SPEC.md` §14
defines it. It names a location, not a persistent identifier. A tmux session name can be
used again after the session closes, so the address alone never proves which session
was meant.

### S2. Resolution in time

Given an address and a time (a commit's author date, a turn's timestamp), resolution
answers the agent session ids the binding line holds for that account, host and name
at that time, newest first. The answer says when nothing was bound, rather than
choosing a neighbour. It is read under the factory's permission for reading a terminal,
`tide_peek` (D3).

### S3. Doors

- **resolve**: never says whether a session is alive to a reader who may not steer it.
  It says it to a person who may, along with the agent sessions of S2.
- **open**: sign-in first, then the cockpit of the holding host, then the terminal front
  of D4 once it exists.

### S4. Handlers

| where the click lands | what happens |
|---|---|
| tmux, same account, host and server | the client moves to the session |
| tmux or Terminator, anything else | the browser opens the door |
| the desktop, the application installed | the application takes it (proposed) |
| the desktop, no application | the browser opens the door, then the terminal front (proposed) |

A handler never starts ssh, never types into a pane and never creates a session.
Reaching a terminal on another host is the terminal front's act, behind its own
sign-in, never a click's.

### S5. Mentions as events (proposed)

An address in a GitHub message produces one event: the message, the address, and the
time. The event relates the message to the session and, through S2, to its agent
sessions. It acts on nothing.

## Proposed issues (not filed)

| code | proposal |
|---|---|
| P1 | Resolution in time (S2): a door and an `inquiry-weave resolve --at <time>` that read the binding line. |
| P2 | The terminal front (D4): every host's terminals in one list, opening through each host's cockpit, for every person holding the permission, reading (`tide_peek`) apart from acting (`tide_deliver`, `tide_submit`) (D1). Needs its hosting. |
| P3 | A desktop application for Ubuntu that takes the `miadi-*` schemes, with the web front behind it. |
| P4 | Mentions as events (S5), joined to `rispecs/events/`. |
| P5 | A review leads back through its chain (jgwill/Miadi#961), with this address as the link to the session. |

## Questions for the ceremony

Raised and answered on 2026-11-07 in miadi-ceremony://d52b9c16-34d2-4c20-99d7-6c5120bb680d,
in the circle miadi-circle://circle:1794096289997:g8uo56, held by miadi-chronicle://557.
Guillaume's answers are his words, relayed verbatim as his turns.

| code | question | what was decided |
|---|---|---|
| Q1 | Is `terminal.sanctuaireagentique.com` the name of the terminal front, and is its first reader Guillaume alone? | D1 |
| Q2 | Should a herdr pane have the same address form (`/tide?mux=herdr`), or an address of its own? | D2 |
| Q3 | Who may resolve an address into agent sessions (S2): the cockpit's admins, or every person seated in the circle the session served? | D3 |
| Q4 | Does an address in a public commit message need a safe form, as a screenwalk's safe title does, given that it names an account and a host? | open, asked again as Q4b |
| Q4b | A commit message in a public repository can be read by anyone. The address in it names the account and the machine where the work ran. Is that acceptable for accountability, or should a public commit cite the session by an id that only the factory can turn back into the account, the machine and the session? | open |

## Decisions

| code | decision | Guillaume's words |
|---|---|---|
| D1 | The terminal front opens to every person who holds the permission on the platform. There are two capabilities: reading a terminal, which is observing, and writing, which is doing everything a terminal allows. The factory's `tide_peek` is the first, and `tide_deliver` with `tide_submit` the second. `terminal.sanctuaireagentique.com` stays the working name. | "everybody that has that permission on the platform. And there are the capability of reading terminal, which is basically observing, or actually writing and doing everything that is possible to do inside of terminals." |
| D2 | tmux first. herdr does not yet have parity for restore and the rest of the work tmux supports. A factory install will let a person choose between the two. The address form for herdr stays a proposal until then. | "at the system level, when someone installed the factory, he would choose which of these two he prefers. But we are so not there yet" |
| D3 | The factory's permissions decide who may resolve an address into agent sessions. Resolution follows `tide_peek` (S2), the mapping Mia proposed in the ceremony. | "There are sets of permissions inside the factory that I think are actually addressing that for now." |

## What a Deep Diver explainer would explore

A later explainer could walk four things in order. First, the commit line as the first
citation. Second, the click in tmux and the door in the browser. Third, the boundary
of S4, which says why a click reaches nothing on another host. Fourth, the terminal
front of D4 as the place that boundary would move to.

## Exportation

- Grammar and doors: `packages/inquiry-weave/src/tmux-dsl.ts`, `lib/tmux-info.ts`,
  `app/api/chronicle/{open,resolve}/route.ts`.
- Renderer: `packages/reference-ui`.
- Terminal: `packages/miadi/deb/miadi-terminal` in jgwill/miadi-orchestration-kit.
- Episodes holding this specification: miadi-chronicle://557, where the resource addressing
  foundation is held, and miadi-chronicle://314, where a voice finds the session that spoke it.
