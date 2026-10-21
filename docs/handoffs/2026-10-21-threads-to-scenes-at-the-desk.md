# Handoff — threads to scenes at the desk: what a writer can do, 2026-10-21

> branches: jgwill/Miadi `feat/squares-and-belt-ui-780` (PR #845) · production/deepdiver
> Held by: Episode 560, the Author's Desk (`miadi-chronicle:560`) · continues Episode 120 (`miadi-chronicle:120`)
> Specs: [`packages/squares-ui/rispecs/squares-ui.rispec.md`](../../packages/squares-ui/rispecs/squares-ui.rispec.md),
> [`packages/authors-desk/rispecs/authors-desk.rispec.md`](../../packages/authors-desk/rispecs/authors-desk.rispec.md),
> [`rispecs/wampum-narrative-engine/android-prototype-components.rispec.md`](../../rispecs/wampum-narrative-engine/android-prototype-components.rispec.md)
> Design canvas: "Threads to Scenes at the Desk", https://claude.ai/artifact/U1bByfTB7nT12KW2smUSDS

## The ask

Guillaume, 2026-10-21, after the squares and the belt were built: use the Deep Diver to make "a video explainer
for what I'm going to be capable of doing with all of that", drawn from RISE specs held by the episode, and
"oriented for writers that are going to jump in and will want to create".

Earlier the same morning, on the canvas: "something to navigate non-linearly … you're naming all these sessions,
there are these narrative beats inside of them, we're capable of drilling down by opening the square" (thread
`3b18330d`); "a first prototype of these user interface components … in ceremony inside of a Chronicle episode, as
well as when we are inside of the author's desk" (`d7ab51a2`); "some form of dashboard where I'm capable of
filtering, seeing the latest day narrative beats" (`0784ad33`).

Two seats answered that morning, and their work meets here: the squares (`@miadi/squares-ui`, PR #845) and the belt
(`@miadi/wampum-ui`, the desk seat, already on main at `315b927`), with every save at the desk landing in the
chronicle's git (`5e12be8`).

## Aspects — what a writer can do

A writer comes to the Author's Desk to make fiction. An episode's ceremony has already recorded what really
happened: plot threads, each a concern someone opened, with beats, the dated facts of what happened about it. The
desk lets a writer turn that record into scenes without copying a word of it, and see the scenes on a belt.

1. **Find your way in, not from the top.** Backstage opens as a list; switch it to **Threads as squares**. Tap
   **Latest day** and the squares that recorded something that day light up. When the record names the sessions
   that recorded each beat, choose **By session** and light one thread to see every session that worked on it.
   Nothing is hidden; what the light does not touch dims.
2. **Open a square.** Its beats stand in date order, each with the commit, take or record that witnesses it. Open
   one beat and the record's own reading of it appears: what, which threads, when, which session. Readings from
   other perspectives (a story's, the author's own) stand beside it as people write them; a reading nobody wrote
   shows as a gap, never as words in someone's name. At the desk today only the record's reading is there.
3. **Cite, then write.** With a card open on the A Scene surface, press **Cite on the open card**. The card now
   holds the thread's address, `miadi-chronicle:120/threads.yaml#PT6`, and the square shows `cited`. The words of the
   scene are yours. The thread's words stay in the ceremony (P3, P8). Every save is kept revision by revision and
   lands in the chronicle's git, so your desk is the same on every host (P6, P9).
4. **Take up a proposal, or leave it.** Mia proposes groupings of the beats ("The phone learns to keep what you
   say", "Marks reach the terminal"…). At your desk you accept a group or take it back; accepting keeps your decision
   there and names the Creative prompt version it makes, so what you write from it can be traced back (P4). Moving a
   beat from one group to another is built in the squares' proposal component, which tells the desk whose
   acceptance the move unsettles; it is ready for the desk.
5. **See the belt.** From an open thread square, **Open its belts** shows the belts made from that thread's record,
   with the thread lit. After you approve scenes into three acts and run the crossing, **Open it in the belt views**
   shows your acts on a belt. Two views: **as the bridge draws it**, places on a field, and **by thread** or **by
   act**, a reading view that moves no bead on the belt. An unwoven field shows places, not beads: shell and quahog
   appear only on a weave a person authored. Open a bead and its positions stand side by side, Elder, Host, Guest,
   Observer, each empty until someone with standing writes ("No reading. Nobody with standing has written one."); the
   Elder's also says "No machine writes here." (P7).
6. **In ceremony, the same record.** An episode room that keeps threads links to **Walk this episode's threads as
   squares**, and a room whose episode holds a crossing (Episode 57) shows a **Belt** card. The circle reads
   together. Whoever wants to write follows the link to the desk.

What stays a person's, always: the words of a scene, the weave of a belt, and every reading in a position of
standing. Agents propose, show and report; they write nothing in a writer's place.

## Results

Measured on 2026-10-21:

- **The squares** (this branch, in a cloud container): 15 tests pass. They were walked in Chromium at 1280 px and
  390 px, light and dark, with no page-level horizontal scroll. Squares opened by click and by arrow keys and
  Enter, and lights counted correctly ("Latest day" lit 1 of 3 on a test episode). "Next square" kept the open
  square in view, and moving a beat took back both groups' acceptance. The real app (`next dev`) served
  `/chronicle/<test episode>/squares` from a test chronicle: the room linked to it, it showed 3 squares by thread
  and 4 by session, and it linked to `/ncp/desk/120`. The desk's mount type-checks; the desk page itself was not
  rendered there, because it needs a signed-in reader.
- **The belt** (`@miadi/wampum-ui`, the desk seat's commit `315b927`): 7 tests. It was proved on the prod build in
  a browser: the room's Belt card, its PT3 light, a bead's readings, by thread, and the desk's three ways in.

## What is not done

- **The squares are not on :3335 yet.** PR #845 waits for review and merge, then a prod rebuild.
- **The Creative prompt version is named, not yet made.** Langfuse writes wait for the `@miadi/llmops` owner's yes on
  the write door (`feature/tracing-prompt-write-780`, asked on jgwill/Miadi#769). Until then an acceptance waits at
  the desk with the version it will make.
- **"Since you last opened the desk"**, and suggestions in the same feed as the squares.
- **On the belt:** W4 CommitmentView, W5 BeadLoomEditor (weaving your own belt), W6 FieldReader. Three things the
  squares' first belt draft had, offered to `@miadi/wampum-ui`: arrow keys moving between anchor beads, a notice on
  machine-written readings placed after the others, and focusing on one position while saying the others stay on the
  record.
- **On the wheel.** The squares' spec names Episode 560 as its holder; the relation itself is written by the episode
  door (the desk seat's next act, not this handoff's).

## Intended Use & Continuation

**The next instance** checks out `feat/squares-and-belt-ui-780`, runs `npm test` in `packages/squares-ui` and
`packages/wampum-ui`, and picks one item from *What is not done*. The specs above are the contract.

**The Deep Diver path.** Feed this handoff and the three specs into a notebook (`/notebook-from-handoff
docs/handoffs/2026-10-21-threads-to-scenes-at-the-desk.md`, on the branch above) and ask it the questions below.
The media it should make are for **writers who are new to the Author's Desk and want to create**, not for engineers:
a **video overview in the Explainer format** that walks one writer's path, from a thread in the ceremony's record to
a scene in their own words to the belt their acts make. It should say plainly what is live and what is coming, and
it should name what always stays a person's. Also an **infographic** of that path: thread → square → beat → cite →
scene → act → belt, with the three things only a person gives (the words, the weave, the readings). Record each
artifact's exact instruction in `perspectives.md`. The notebook's answers are its reading, not verified facts; the
measurements above are.

### Open inquiries for the community

1. A writer arrives at a desk full of someone else's ceremony. What should they see first — the latest day, one
   thread, or the sessions that did the work — so that the facts feel like material rather than homework?
2. When a scene cites a thread instead of quoting it, what does a reader of the story gain, and what does the writer
   keep that copying would have taken?
3. A belt shows where the scenes landed and leaves its weave, its category and its readings to people. How should a
   writer who is not a keeper meet those empty places: as invitations, as limits, or as someone else's work to ask
   about?
