# Circles and talking circles: context, help, navigation, reactions, people (2026-11-19)

Source: Guillaume's message of 2026-11-19 (concerns 1 to 4), kept verbatim in this task's PDE under `.pde/`.
The first plan, written by the Sonnet seat, is beside this file as `PLAN.v1-sonnet.md`.
Work started 12:34Z, after t8-capabilities-and-prototypes-2611190546 finished at 12:27Z (prod build exit 0, pane idle).

## Current reality

- F1 The circle page (`app/circles/[id]/page.tsx`) opens every card with a sentence on how to use it, and the header line holds seven facts. 2243 px tall at 1280. No way to move between its cards.
- F2 The ceremony page (`app/ceremony/[id]/page.tsx`) is 3818 px tall at 1280 with eight turns. It says why it exists only in the intention line. Its episode is a text link. No link to the circle's other ceremonies, no section navigation.
- F3 A turn is answered through a word button that opens a note box and three word buttons. An answer is a beat with `origin.producer = miadi:turn-response`, and `splitResponses` keeps answers out of the turn list. `lib/wall.ts:100` skips them on the wall.
- F4 Every circle carries `container.hide_engagement_metrics: true`. A reaction count would break that promise. Who reacted can be shown, not how many.
- F5 No page shows a person. A `miadi-person://` chip points at `/api/identity/people/<id>` (JSON, admin only). `lib/person-info.ts` sets that route, so the app can point it elsewhere without a package release.
- F6 `@Name` mentions exist in the chronicle-tui draft composer (`mentionOf`, `packages/chronicle-tui/src/draft.ts`), which imports `node:os`, so a client page cannot import it.
- F7 The glossary already has term pages for a talking circle, a ceremony, a turn and a diary entry (`/teachings/terms/<slug>`), from Miette's teachings in Episodes 257 and 573. The request box at `/teachings` takes no pre-filled question.
- F8 `EpisodeMasthead` (upstream `@medicine-wheel/episode-ui`, re-exported by `@miadi/episode-ui`) is stateless and takes its colours as CSS strings, so it renders on the shadcn pages with `hsl(var(--…))` values.

## Desired outcome

A person opens a circle or a ceremony and sees which episode it serves and why it was opened. A `?` beside each part gives the three lines on how it is used, with a link to Miette's teaching. One bar moves them between the parts, and to the circle's previous and next ceremony. One tap answers a turn with a thumb or with one of four relational reactions, and the names of those who gave it are shown with no count. An `@Name` or a person chip opens a page about that person: their name, whether a human or an agent, and the circles and ceremonies the reader shares with them.

## Decisions

- D1 Context card: `RoomContext` draws `EpisodeMasthead` (upstream, reused as is) for the bound episode, linked to `/chronicle/<episode>`, then the intention, the subject and who is present. The page header keeps the title and one `miadi-facts` line.
- D2 Help: `HelpTip` is a `CircleHelp` icon button in a card's title that unfolds at most three lines under it (signature: unfold, no modal). It links the glossary term and "Ask Miette" (`/teachings?ask=<question>#teaching-request`). Every how-to `CardDescription` on both pages moves into one.
- D3 Navigation: `RoomNav` is a sticky bar of icon anchors (labels hidden at 400 px, kept in `aria-label`). On the ceremony page it also holds the circle, the previous and the next ceremony. `GET /api/ceremony/<id>` adds `siblings` and the episode's title and goal (`readEpisodeSummary`).
- D4 Thumbs are the existing stances: `ThumbsUp` = makes sense, `ThumbsDown` = does not make sense, one tap, note optional. The note box stays behind its own icon.
- D5 Four relational reactions, one per direction, each taken from that direction's teachings in `@medicine-wheel/ontology-core` `DIRECTIONS`: east `light` ("Brings light", illumination, `Sunrise`), south `growth` ("Helps us grow", growth, `Sprout`), west `reflection` ("I sit with this", reflection, `Sunset`), north `gratitude` ("Gratitude", generosity, `HandHeart`). Each is a toggle. Records go through the same producer, method `react:<key>` or `unreact:<key>`, because the wheel is append-only. The latest record per person and kind counts. A toggle that changes nothing writes nothing. Nobody reacts to their own turn.
- D6 The names are data in one place (`lib/turn-response.ts` `REACTIONS`). Renaming one changes one entry. They stay in Miadi until Guillaume has seen them live, then they move upstream beside `DIRECTIONS`.
- D7 Person page `/people/<id>`: signed-in readers only. It shows name, being, the circles the reader shares with that person, and the latest ceremonies of those circles where both were present. Never email, role or token. An admin also gets a link to the identity record. `lib/person-info.ts` points the chip there.
- D8 Mentions: the turn composer completes `@` from the ceremony's circle members (same `mentionOf` rule as the draft composer, mirrored in `lib/mentions.ts`, with a parity test). `TurnText` links an `@Name` to `/people/<id>` only when exactly one member carries it.
- D9 The fuller profile (contributions, relations, reciprocity, what the person shows) is written as a RISE specification in `rispecs/person-profile/` and not built.

## Actions

- A1 PDE decomposition in `.pde/` (running), then one issue in jgwill/Miadi. Every commit carries it.
- A2 Readers first: `reactionOf`, `splitResponses` returning reactions, the ceremony route folding them per turn. Tests in `tests/turn-response.test.mjs`.
- A3 Writer: the respond route accepts `reaction` + `on`, the `TurnReactions` bar replaces the "Answer this turn" word button.
- A4 `HelpTip`, `RoomContext`, `RoomNav`, applied to the circle and ceremony pages. Siblings and episode summary in the ceremony route. `/teachings?ask=` pre-fills the request box.
- A5 `lib/mentions.ts`, `TurnComposer` completion, `TurnText` links, `/people/[id]`, `lib/person-info.ts` route. Tests extended (`tests/person-info.test.mjs`, new `tests/mentions.test.mjs`).
- A6 `rispecs/person-profile/`.
- A7 Gate: walks at 1280 and 400, `miadi-ui-critic`, `scripts/ui-gate/ui-gate.mjs`, the touched tests, one prod build on :3335 at the close after stating what ships.
- A8 Upstream lift into `@medicine-wheel/episode-ui` (`RoomNav`, `HelpTip` with icons passed in, since that package has no icon library), through `medicine-wheel-upstream-delivery`, once A7 passes.

## Risks

- R1 Reaction records read as turns wherever a reader does not know them. `responseOf` returns null for an unknown method, so today a reaction beat would show as a turn in the room, on the wall and in the memory's turn counts. Mitigation: A2 lands before A3, in an earlier commit, and its test asserts that a reaction never comes back as a turn.
- R2 An `@Name` opens the wrong person. `mentionOf` drops a part in parentheses, so `Jerry (Gerico)` and another Jerry are both `@Jerry`. Mitigation: a link only when exactly one member of the circle carries the mention, otherwise plain text. Tested.
- R3 The person page shows more than the directory already shows. Mitigation: the page reads only name, being, status and shared memberships, refuses a signed-out reader, and answers "not found" for a deactivated person. Tested against the same rule as `personInfoOf`.
- R4 The close prod build ships files of other lanes. Next builds from the filesystem. Mitigation: `git status --short -- app components lib packages` before the build, and the reply names what ships.
