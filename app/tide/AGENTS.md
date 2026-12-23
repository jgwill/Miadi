# Tide Cockpit UI

Operator surface for the `ironsilk` tide-runtime daemon — live pane/domain visibility, transport health, and terminal context at `/tide`.

## How to Work Here

This page talks directly to the tide daemon. Two transport paths exist: Unix socket (preferred, fastest) and CLI fallback. Health display tells the operator which transport is active. Do not add server-side logic here — route through `app/api/tide/` and the `@miadi/tide` package client.

## Patterns

- Client component (`"use client"`) — all data fetched client-side via `fetch()`
- `ContextSnapshot` and `HealthData` are the two core interfaces — defined locally in `page.tsx`
- Domain grouping: `DomainGroup` component from `@/components/tide/pane-card`
- Pane detail: `PaneInspector` component from `@/components/tide/pane-inspector`
- Domain colors: `domainColor()` from `@/components/tide/domain-badge`
- Pane identity (title + search + the live-inventory join): `@/lib/tide-pane-identity` — React-free, so it is unit-tested directly

## Key Decisions

- Transport status is surfaced as UI state — operator must know if socket is down and CLI fallback is active
- Polling or on-demand refresh (not streaming) — check the current implementation before adding websockets
- All actual tide communication goes through `/api/tide/` routes which use `@miadi/tide` client — never `exec()` directly in this page

## Key Files

- `page.tsx` — Single-file cockpit; the only file in this dir
- `@/components/tide/pane-card.tsx` — `DomainGroup`, `PaneData`, `PaneDrift` types and component
- `@/components/tide/pane-inspector.tsx` — Pane detail panel
- `@/components/tide/reply-annotator.tsx` — Annotate the agent's last reply and deliver the review (tmux only; mounted by the inspector, driven from its composer)
- `@/components/tide/use-reply-presence.ts` — who is writing on which part of the reply (`/api/tide/annotate/presence`, store `lib/tide-annotate-presence.ts`), drawn in the part's thread through the annotator's `presence` prop; the cockpit's own note told through `onDraftChange` (jgwill/Miadi#643)
- `@/components/tide/team-badge.tsx`, `pop-menu.tsx`, `use-tide-identity.ts` — the session's team (`/api/tide/teams`), the bar's menus, who is looking and what they may do (jgwill/Miadi#817)
- `@/components/tide/companion-opener.tsx` — the header's companion glyphs (`/api/factory/agents`) and the opener they show. A companion is opened in a ceremony: the episode's root ceremony, unless another open one of the episode is chosen beside the number, and an episode with none is refused with the reason (`tide companion open`, ironsilk ≥ 0.9.140). `@/lib/companion-places.ts` builds the choices from `/api/chronicle/episodes/<ref>/wheel`, `@/lib/companion-place.ts` checks the one asked, tests in `tests/companion-in-ceremony.test.mjs`. The spec is `companion-in-circle` in the kit's `mia-episode-companion` (jgwill/Miadi#1197, jgwill/miadi-orchestration-kit#54)
- `@/components/tide/companion-badge.tsx` — a companion's session says in the inspector's bar what the companion does now; its menu holds the phone page and the QR code. The card is `@/components/companion/running-companions.tsx`, the one drawing the ceremony's page, the circle and the episode's room use too, and `GET /api/tide/companion/running` answers it (`lib/running-companions.ts`). The phone page asks nobody to sign in: its address leaves only through that door, for a person who may open a companion there (jgwill/Miadi#1197, jgwill/Miadi#883).
- `@/components/tide/team-start.tsx` — the New session tab: choose a team, then name, account, folder, agent, Remote Control and first prompt; the plan shows as the fields change and Start sends its fingerprint. `POST /api/tide/teams/sessions` runs `mct new --json` through `startTeamSession` in `@miadi/tide`, or in another account of the host through `@/lib/account-team-start.ts`: that account runs `mct new` itself, typed into a shell the door opens there (jgwill/Miadi#1301, tests in `tests/account-team-start.test.mjs` and `tests/account-team-start-route.test.mjs`). The accounts offered are `teamAccounts` in `@/lib/cockpit-accounts.ts`; `@/lib/tide-team-session.ts` holds what the page and route agree on, tests in `tests/tide-team-session.test.mjs` (jgwill/Miadi#936). The models offered here and in the companion openers are the kit's `teams/models.json`, read at each request by `@/lib/factory-models.ts` and asked for by `use-session-models.ts` at `/api/tide/models`: a new model is a line in that file, never code (jgwill/Miadi#1338)
- `@/components/tide/copy-chip.tsx` — `CopyChip`, `copyText`: every copy in the cockpit
- `@/components/tide/drafts-card.tsx` — the Drafts tab, one row per draft that unfolds its facts, labels and words: `/api/tide/drafts`, `…/<id>/withdraw`, `…/<id>/ready` and `…/<id>/unready` (jgwill/Miadi#691, Episode 548 S2, H3, R1). A draft's words only for its author, never a Send: the ready flag is the person's consent and tide sends. The projection per reader is `@/lib/tide-drafts.ts` (tests in `tests/tide-drafts.test.mjs`), the reach and the withdrawer `@/lib/tide-drafts-access.ts`
- `@/lib/tide-view-url.ts` — full screen, annotating, the reply part and the cockpit's tab (`view`, `team`) in the URL; tests in `tests/tide-view-url.test.mjs`
- `@/components/tide/mission-badge.tsx` — the bar's `◇ n` pill: the missions the session works on (`/api/missions`, writers only), each a link to `/missions?mission=<id>`. `@/components/tide/open-in-tide.tsx` is the way back: a mission's session opens at its pane, or is resumed on the person's word (`POST /api/tide/agents/open`, `tide agents open`, ironsilk ≥ 0.9.70) and opened with `fresh=1`, which makes the first `/api/tide/terminals` read skip its cache. The links are `@/lib/tide-missions.ts`, tests in `tests/tide-missions.test.mjs` (jgwill/Miadi#868)
- `@/lib/tide-pane-identity.ts` — `paneTitle`, `paneSearchText`, `herdrPaneSearchText`, `withPaneTitles`, `isGroupVisible`; tests in `tests/tide-pane-identity.test.mjs`
- `@/components/tide/session-frame.tsx` — the frame under the conversation, over the composer (state, doing, waits on, last question), and the agent's state on each card; what it says is `@/lib/tide-session-frame.ts`, and `@/lib/tide-transcript-text.ts` prints it first at the text door. Tests in `tests/tide-session-frame.test.mjs`, `tests/tide-transcript-route.test.mjs` (jgwill/Miadi#1031, moved to the bottom in jgwill/Miadi#1048)
- `@/components/tide/dialogue-nav.tsx` — the history bar over the dialogue: find in the conversation (Enter the match before, Shift+Enter the one after), an index of what a person sent and of each reply, with their time, the start and the newest entry; and the "N new" button when the reader is up in the history while the agent writes. The rules are `@/lib/tide-dialogue-nav.ts` (the index, search, the names of a group of calls, an entry's time), tests in `tests/tide-dialogue-nav.test.mjs` (jgwill/Miadi#1048)
- `@/components/sheet/drag-sheet.tsx` — `DragSheet` + `DRAG_SHEET_CSS`: the bottom sheet's scrim, handle, scroll lock and exit. Shared, not tide's
- `@/components/sheet/use-drag-dismiss.ts` — the headless gesture, for a surface that already has its own DOM
- `@/lib/sheet-gesture.ts` — `sheetOffset`, `shouldDismiss`, `isDrag`, `scrimOpacity`, `resolveGesture`: the thresholds, React-free; tests in `tests/sheet-gesture.test.mjs`

## The phone sheet drags

At phone widths the detail panel is a fixed bottom sheet over the pane list, and
the bar at its top is a **grabber, not a button that looks like one**. It was the
latter for a while: tap-only, with a comment arguing that a handle which merely
looked draggable would be a lie. Thumbs pulled it anyway — every phone has
already made that promise — nothing moved, and the cockpit read as a dead end
with no way back to the list.

**The gesture is not tide's.** It lives in `components/sheet` (`DragSheet`, and
`useDragDismiss` under it) with the thresholds in `lib/sheet-gesture.ts`; this
page supplies only class names and a `PaneInspector` to put inside. What stays
here is what the sheet LOOKS like — `.tide-detail`, `.tide-scrim`,
`.tide-sheet-handle` — plus `DRAG_SHEET_CSS` appended to the injected
stylesheet, which is what makes the drag phases render.

Three things about it that are easy to undo by accident:

- The drag is painted directly onto the node (`style.transform`), never through
  React state. A sheet that re-rendered a 40-line scrollback per `pointermove`
  would trail the finger, and a sheet that trails the finger is not a drag.
- `touch-action: none` on the handle is load-bearing. Without it Safari scrolls
  the sheet, or pull-to-refreshes the page, out from under the gesture.
- Tap and keyboard activation still close. That is what the desktop column and a
  screen reader see, and the desktop column is unchanged.

Not to be confused with `components/ui/drawer.tsx` (vaul) or
`components/ui/sheet.tsx` (Radix). Those are the shadcn stack and bring their
own DOM and styling conventions; this cockpit injects a plain stylesheet and has
no Radix in it. `components/sheet` is the gesture alone, for surfaces like this
one.

## The inspector is a shell (jgwill/Miadi#817)

Bar on top, composer locked at the bottom, and between them the conversation, the
only part that scrolls. On a phone the sheet (`.tide-detail`) does not scroll: it is
sized to the visible viewport (`useVisibleViewport` sets `--tide-vvh`, `--tide-vvtop`,
`data-tide-keyboard`), so Safari's toolbar and the keyboard cannot move the composer.
Beside the list, the panel's height comes from where it starts (`useDetailFit`,
`--tide-avail`), never from its content. Guillaume could not drag the agent's words
while the whole sheet scrolled, and the controls floated. `.mia/tide-cockpit-817/lock.mjs`
measures it: drag the conversation, nothing else may move.

The composer's second row has the Enter toggle (`CornerDownLeft` + "Enter"), the keys
`ArrowUp` `ArrowDown` `CornerDownLeft`, which press one key each (`{ pane, key }` on
`/api/tide/steer`, `PANE_KEYS` in `@miadi/tide`) to answer an agent's question, `PenLine`
annotate and an `Ellipsis` menu for clear and the commands. Every control in the bar and the
composer is a lucide icon (`skills/miadi-ui-signature`); a Unicode character is not an icon
here. Enter is `tide_submit`. Never add Tab or Shift-Tab: they change a Claude prompt's
permission mode.

## A companion's context comes from its ceremony (jgwill/Miadi#1197)

The cockpit opens the seat and chooses the ceremony. The seat builds its context itself:

- At its start the seat's SessionStart hook writes its participation in that ceremony, in its own
  name, and tells it the ceremony, the circle and the exchange file. Do not carry the conversation
  in the starter prompt.
- To show what was said, read `GET /api/ceremony/<id>/exchange`, never the pane's scrollback. Who
  takes part is `GET /api/ceremony/<id>/participations`.
- When the plan says `participation.held: false`, show `participation.why` as it is. A seat with no
  node on the wheel is never opened in another agent's name.
- What the seat does with the ceremony afterwards (turns, diary entries, the exchange) is the kit's
  `claude/mia-episode-companion/skills/mia-episode-companion/SKILL.md`, "The talking circle".

## Tabs, and the inspector stays in view (jgwill/Miadi#936)

The header's tabs choose what the left column shows: Panes (the default, in no URL), Drafts
(`?view=drafts`) and New session (`?view=new`, `&team=T1`). The inspector stays beside any of them.
Every panel stays mounted behind `hidden`: a few hundred panes are slow to draw again in WebKit, and
what was typed in the form survives a look at the panes. A panel with a `display` rule loses it while
hidden, so its class is set only while it shows.

The panel sticks because of two rules in `TIDE_PAGE_CSS`, and without either a pane picked low in the
list opens above the fold. `.tide-detail` has `align-self: start`, or the grid stretches it to the list's
full height and it has nowhere to move. `:has(> .tide-root)` has `overflow: clip`, because the site's
layout wraps every page in `overflow: hidden`, a scroll container that never scrolls. The header is sticky
at every width, and the panel sticks under it through `--tide-head-h`, which a `ResizeObserver` keeps.
Each tab remembers its scroll position, because a short tab shrinks the page.

## A bookmark comes back to the view (jgwill/Miadi#817)

The URL holds the open pane (`mux`, `session`, `pane`, `label`) and what it shows:
`full=1`, or `annotate=1` with `part=<n>`, the reply part last tapped. The page reads
them with the pane and hands them to that pane's inspector once (`initialView`); the
inspector reports every change after (`onViewChange`) and the page writes it with
`replaceState`. The reply is the agent's last one, so when it has answered since,
the bookmark opens annotating its newer reply and drops a `part` it does not have.

## Typing on a phone keeps the conversation (jgwill/Miadi#838)

With the keyboard up an iPhone leaves about 410px. The bar is one line (name, team,
⋯, full screen, close), the grabber is 20px and steps aside while typing, and the
composer is the text and Send alone, so the conversation keeps about half of it and
scrolls under the finger. How the output is shown (dialogue / screen, wrap), reading
again and the copy targets are in the bar's ⋯. Status (sent, agent working, answered,
an error) is `.tide-toast` over the top of the conversation and takes no room.

`useVisibleViewport` asks `lib/tide-viewport.ts` (`chromeRoom`, tested in
`tests/tide-viewport.test.mjs`) what covers the bottom: a focused field on a touch
screen is the keyboard (on iOS 26 and 27 the heights never said so), and the 96px for
a bottom tab bar is kept only when the address bar is at the bottom. The visible
viewport ends above the keyboard's AutoFill pills; the strip they float on is painted
by a second shadow on `.tide-detail` (and `.is-full`), or it shows the list behind.
On a phone the conversation has no frame of its own, and the text box is one line
empty and three at most. `.mia/tide-phone-838/typing.mjs` measures it.

## Dialogue, not scrollback (jgwill/Miadi#726)

An agent's TUI draws on the alternate screen, so `/api/tide/peek` returns one screenful whatever `lines` asks for. Raising the line limit never brings the conversation back. The inspector's Dialogue view reads `/api/tide/transcript` (`tide operator transcript`, ironsilk ≥ 0.9.38), which parses the agent's transcript. Messages typed while the agent works are `queued_command` attachments there, and the reader keeps them.

## Verbatim, the text door, and a session still starting (jgwill/Miadi#1031)

The dialogue briefs each tool call in one line. ⋯ → "tool inputs and results" asks
`/api/tide/transcript?verbatim=1` (ironsilk ≥ 0.9.81) for every call's whole input and result,
read again every 15 s instead of 6 (a 90-entry session is about 700 KB). `format=text` answers the
same as plain text, frame first: the address an agent such as Iggy reads, linked from ⋯.

A transcript that answers "no agent session is known" or "no transcript found" is "not yet", not
"never": a session opened from New session is still a shell while `mct new` launches its agent.
The inspector asks again every 5 s for 3 minutes, says so in the frame, and goes back to the
dialogue when it comes. The first answer used to put the pane on its screen for good.

A failed context read keeps the last list on screen with its time; with no list ever read, the
fault takes the panel. Every tide read times out at 25 s, and the list is read again every 30 s
while the page is in view. `app/tide/layout.tsx` renders a notice the CSS shows after 15 s unless
the page's script set `data-tide-ready` on `<html>`: on 2026-11-14 the tabs did not switch, which
means the script never ran, and nothing on the page said so.

The steer cap is `steerMax()` in `lib/tide-steer-message.ts`: 32,000 characters on tmux, typed in
parts of at most 8,000 bytes (`splitLiteral` in `@miadi/tide`; tmux 3.7c refuses one command of
about 16 KB), 2,000 on herdr. The composer shows the count from 1,000 characters.

## Several accounts in one cockpit (jgwill/Miadi#1165)

The cockpit lists the factory account's sessions and, beside them, the sessions of the other
accounts on this host that the signed-in person may see. `lib/cockpit-accounts.ts` resolves
every row for the reader through `lib/session-capability.ts`: the own seat, full trust or
witness. A row that resolves to nothing is not listed, and the reach chip of `pane-card.tsx`
says whose it is (`REACH_ICON`: `KeyRound`, `Handshake`, `ScanEye`). Another account is read
and acted on only through `lib/account-door.ts` (`sudo -n miadi-local-account tide-read|tide-act`),
and every write passes `lib/session-gate.ts`, which refuses a witness. A request with no person
(a shared token, the loopback) keeps the factory's own listing and reaches no other account.
What a host needs for it, and how to check it: `docs/profile.md`, "One cockpit, several
accounts on a host".

## Pane identity: name vs address

A pane id (`%22`, `w1:p2`) is an **address** — exact, steerable, unreadable. A
tmux `session:window` (or a herdr durable label) is a **name**. Cards and the
inspector lead with the name and trail the address; when no name is known the
address keeps the lead slot rather than leaving a hole.

Two producers answer "what panes exist" and only one has always carried names:
`/api/tide/context` (the snapshot the list is grouped from) and
`/api/tide/terminals` (live tmux). `withPaneTitles()` joins the second onto the
first, and the snapshot's own value always wins — so a cockpit talking to a tide
binary older than `TerminalContext.session_name` still shows titles, and the join
no-ops once every daemon carries them.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Direct `exec("tide …")` call | Use `/api/tide/` routes via `fetch()` |
| Rendering a pane as its id alone | Lead with `paneTitle()`; fall back to the id only when it returns `null` |
| Adding pure pane logic to `page.tsx` | It belongs in `lib/tide-pane-identity.ts`, where it can be tested |
| Transport logic in this file | Belongs in `@miadi/tide` package |
| A phone affordance that only looks interactive | If it looks like a grabber it has to move. `DragSheet` gives the handle both a drag and a tap |
| Re-implementing the sheet gesture here | It is `@/components/sheet` now, and shared. Tune it with the `gesture` prop, not a fork |
| Styling the drag phases with class names | The hook publishes `data-sheet-touched` / `-dragging` / `-settling` / `-leaving`; style those |
| Letting the sheet or the page scroll the inspector | The conversation is the only scroller; a display rule on a `hidden` view needs `:not([hidden])` |
| A status box that appears under the composer | `say()` puts it in `.tide-toast` over the conversation; anything that appears and pushes the buttons makes them float |
| A row of controls that stays on screen while typing on a phone | Put it in the composer's second row (hidden under `data-tide-keyboard`) or in a ⋯ menu |
