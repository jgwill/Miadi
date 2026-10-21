# Squares — moving through an episode's record without walking it in order

**Kind:** RISE specification, reverse-engineered from the package as built (2026-10-21)
**Package:** `packages/squares-ui` (`@miadi/squares-ui` 0.1.0, `private` until Guillaume names it)
**Held by:** Episode 560, the Author's Desk, `miadi-chronicle:560` (relation `specifies`)
**Continues:** Episode 120, whose plot threads PT1 to PT8 (`miadi-chronicle:120/threads.yaml`) are its first record
**Asked for by:** William, on the design canvas "Threads to Scenes at the Desk"
(https://claude.ai/artifact/U1bByfTB7nT12KW2smUSDS): thread `3b18330d` ("something to navigate non-linearly …
drilling down by opening the square"), thread `d7ab51a2` (reusable, in ceremony and at the desk), thread `0784ad33`
(a dashboard that filters and shows the latest day's narrative beats)
**Built in:** jgwill/Miadi#845, Ref jgwill/Miadi#780

---

## Desired Outcome Definition

**What we are creating:** a way for a writer to stand in front of everything an episode recorded, its threads and
the beats recorded about them, and go straight to what they need: the latest day's work, one thread across every
session that touched it, or the beats a scene could grow from. Every square opens. Nothing has to be read in order.

**How we will know it is achieved:**
- A writer at the desk finds yesterday's beats in one tap, without reading the episode from the top.
- A writer follows one thread across the sessions that worked on it, and sees which sessions did.
- A writer opens a thread, reads its beats as dated facts, and cites the thread on a card in the same place,
  without copying a word of it.
- The same component serves a ceremony room and a writing desk from the same record; its stylesheet has a light
  look and a dark one, and both hosts use the dark one today.
- An agent that never saw this code can rebuild each component from its section below.

**Why it is valuable:** an episode's record grows by many hands: the companion seat, its branches, other seats.
A writer coming to it to make fiction should not have to reconstruct that history to find a thread worth writing
from. The squares give the record a shape you can move through, and keep the facts facts (P2, P5) while the
writing stays the writer's (P3).

## Structural Tension

**Current reality (before this package).** The desk's Backstage listed an episode's threads as text, each with a
folded list of beats and no dates. The ceremony room had no view of its threads at all. The idea lived on the
canvas as three drawings: the belt navigator, Mia's Squares board (by session, with perspectives), and Mia's
proposed groupings. A drawing cannot be filtered, opened or cited from.

**Desired state.** The episode's threads are squares a writer opens, lights and cites from, at the desk and in the
ceremony room, and the drawings are the specification of a component that exists.

**What moves it.** A framework-free core that turns a parsed `threads.yaml` into squares and lights, a React host
over it with one stylesheet themed for both places, and two mounts. Each piece is listed below as built.

---

## Components (as built)

The root entry is framework-free and holds the behaviour. `@miadi/squares-ui/react` renders it.
`@miadi/squares-ui/styles.css` styles it through `--msq-*` custom properties: a light look by default, and
`msq-theme-chronicle` for a dark ground and gold, which both hosts use.

### The record (`readThreadRecord`)

**Does:** reads a parsed `threads.yaml` (`threads[]` of `code`, `thread`, `state`, `beats[]` of `ref`, `what`, and
when present `date` or `at`, and `session`) into `{ threads, beats, sessions, episodeAddress? }`. Each thread gets
its address, `<episode>/threads.yaml#<code>` (P8). A beat listed under two threads with the same ref and words is one
beat belonging to both (Episode 120's `aea25394` serves PT2 and PT5).
**Holds:** nothing missing is invented. A beat with no date keeps none; a malformed record gives empty lists.

### SquareStrip

**Does:** the squares side by side, one per thread (`squaresByThread`) or one per session (`squaresBySession`). A
square shows its label (a thread code; for a session, its role when the host gives one, else "session", and
"unnamed" for beats no session claims), its title, how many beats it holds, the thread's state or the threads a
session touched, and a `cited` tag when a card at the desk cites its address.
**Holds:** one tab stop; arrow keys, Home and End move between squares; Enter or Space opens. A dimmed square stays
focusable and openable. When the open square changes from outside the strip, it becomes the tab stop and scrolls
into view, but never on the first render. Overflow scrolls inside the strip, never the page.

### LightChips (`lightsFor`, `isLit`)

**Does:** offers the lights worth offering for the squares at hand: All; **Latest day · YYYY-MM-DD** when beats are
dated; each thread state present; each thread, when squares are sessions or no thread carries a state; **Cited at the
desk** when anything is cited. It counts what is lit ("2 of 5 lit").
**Holds:** a light brightens and dims. It never reorders or hides a square. Inside an open square, a day or a
thread light dims the beats it does not touch (`beatIsLit`).

### SquareOpen

**Does:** the open square: its address, state or role, and its beats in date order (`inDateOrder`; undated beats
after dated ones, in record order). Each beat shows its date, the threads it belongs to and the commit, take or
record that witnesses it. Previous and next walk the strip and wrap. The host's own actions sit here, such as citing
the square on the open card.
**Holds:** the beats are read only. The component holds no URL, no token and no store.

### Perspectives (`recordReading`)

**Does:** the readings of one beat side by side. The first is the record's own, built from the record alone: what,
the threads with their titles and states, the date, the ref and the session. A host may add readings.
**Holds:** a reading nobody has written shows as a gap ("not written yet"), never as words in someone's name. This
is the Episode 57 prototype's parallel perspectives, as Mia's Squares board drew them.

### ProposalBoard (`groupViews`, `moveBeat`)

**Does:** someone's grouping of the same beats, read across sessions. Each group shows who proposed it, why, and its
beats; the writer accepts a group, takes it back, or moves a beat to another group.
**Holds:** a move reports the groups it touched (`onMove(placement, unsettled)`), so the host takes back their
acceptance. The board keeps no decision itself: the host receives `onAccept`, `onTakeBack` and `onMove` and keeps
them (at the desk, as a suggestion and the author's
decision, `@miadi/authors-desk` 0.3.0).

### Squares

**Does:** the strip, its lights, the open square and the perspectives of a beat, wired together. `by` is `"thread"`,
`"session"`, or `"choose"` to let the viewer switch.

## Data

| field | from |
|---|---|
| `Square.address` | `<episode address>/threads.yaml#<code>` for a thread (P8). A session has no address yet (open S1). |
| `Square.beats`, `Beat` | `threads.yaml` of the episode, read only. The seat that keeps the thread writes them (P2). |
| `Beat.date`, `Beat.session` | the beat's `date` (or `at`) and `session` when the record names them. Episode 120's beats are dated (`ff89dff6`). |
| `Square.cited` | addresses the desk's cards cite (`card.cites[].address`), handed in by the host |
| `Square.days`, `latestDay` | the days (`YYYY-MM-DD`) of the square's beats; the latest of them across the record |

## Hosts (first surfaces)

- **The desk**, `/ncp/desk/<episode>` on :3335: Backstage offers **List** or **Threads as squares**, in the
  `msq-theme-chronicle` look. An open thread square carries the desk's own two acts: **Cite on the open card**, as in
  the list, and **Open its belts**, which opens the belts made from that thread with it lit (the desk's belt dialog,
  `@miadi/wampum-ui`). Backstage now passes each beat's date and session through (`app/ncp/desk/lib/backstage.ts`).
- **The ceremony room**, `/chronicle/<episode>/squares`: reads `threads.yaml` and nothing else, behind the room's own
  door; the room links to it when the episode keeps the file, and it links on to `/ncp/desk/<N>`.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A writer catches up on what the Factory recorded

**User Intent**: See what was added since the writer last sat down, without reading the episode from the top.
**Current Reality**: The episode's companion seat and its branches recorded beats over several days.
**Natural Progression Steps**:
  1. At the desk, the writer switches Backstage from List to **Threads as squares**.
  2. The writer taps **Latest day**. The squares that recorded something that day light; the rest dim.
  3. They open a lit square. Its beats from that day stand out, each with its commit or take.
**Achieved Outcome**: The writer knows what moved, and where, in a few taps.
**Supporting Features**: `lightsFor`, `latestDay`, `beatIsLit`, `SquareOpen`.

**Creative Advancement Scenario**: A writer follows one thread across sessions

**User Intent**: See who worked on a thread and in what order.
**Current Reality**: A thread's beats were recorded by the trunk session and two branches.
**Natural Progression Steps**:
  1. The writer chooses **By session** (offered when the record names each beat's session).
  2. They light one thread. Every session that touched it lights.
  3. They open each lit session in turn; the thread's beats stand out among that session's others.
**Achieved Outcome**: The thread's path through the work is visible, session by session.
**Supporting Features**: `squaresBySession`, the thread light, `SquareOpen`.

**Creative Advancement Scenario**: A thread becomes material for a scene

**User Intent**: Write a scene from what really happened, in the writer's own words.
**Current Reality**: The writer has a card open on the A Scene surface.
**Natural Progression Steps**:
  1. They open a thread's square and read its beats and the record's reading of one beat.
  2. They press **Cite on the open card**. The card now cites the thread by its address.
  3. They write the scene. The thread's square shows `cited` from now on.
**Achieved Outcome**: A scene in the writer's words, traceable to the facts it grew from, with nothing copied (P3).
**Supporting Features**: `Squares` `actions`, the desk's `cite()`, `Square.cited`.

**Creative Advancement Scenario**: The room walks its threads in ceremony

**User Intent**: During a talking circle, look at what the episode holds together.
**Current Reality**: The episode keeps `threads.yaml`.
**Natural Progression Steps**:
  1. The room shows **Walk this episode's threads as squares**.
  2. The circle opens squares and reads beats; nobody can write from here.
  3. Whoever wants to write follows the link to the desk.
**Achieved Outcome**: The ceremony and the desk read the same record, each in its place.
**Supporting Features**: `/chronicle/<episode>/squares`, `msq-theme-chronicle`.

## Not built yet

- **Since you last opened the desk**: the desk keeps no moment of a writer's last visit, so the dashboard opens on
  All, with Latest day one tap away.
- **Suggestions and proposals in the same feed**: they are on the desk in their own lists.
- **ProposalBoard at the desk**: the desk shows proposals in its own view (`@miadi/authors-desk` 0.3.0, `3ee14468`);
  the component is ready for it.
- **More perspectives at the desk**: the desk passes no readings beyond the record's own.
- **A session address (S1)**: a session square cannot be cited until an address names a session.

## Relations (kin)

- **Came from:** the canvas boards "The belt navigator" (Claude), "Squares" and "Proposed groupings" (Mia, the
  Episode 120 companion seat), and the Episode 57 prototype's parallel perspectives
  (`rispecs/wampum-narrative-engine/android-prototype-components.rispec.md`, W3).
- **Relies on:** nothing at runtime but React for `./react`. The host reads `threads.yaml` (`js-yaml`, JSON schema, so
  dates stay strings).
- **Relied on by:** the desk (`app/ncp/desk/[episode]/desk-client.tsx`) and the ceremony room
  (`app/chronicle/[episode]/squares/page.tsx`).
- **Walks beside:** `@miadi/wampum-ui` (the belt, by the desk seat, `315b927`; these squares are not a belt and imitate
  no wampum design, P7, jgwill/Miadi#815), `packages/authors-desk/rispecs/authors-desk.rispec.md`.
- **Decisions held:** the package's name and publication (Guillaume, as for the desk, Q4); a session address (S1);
  where "since you last opened" is kept (with Q3, the desk's storage).
