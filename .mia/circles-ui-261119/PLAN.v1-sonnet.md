# Circles and talking-circle UI: preparation (2026-11-19, queued behind t8-capabilities-and-prototypes-2611190546)

Source: Guillaume's message of 2026-11-19, four numbered concerns. Survey was read-only. Nothing in the tree was changed.

## Current reality (findings)

- F1 `app/circles/[id]/page.tsx` stacks six cards. Members, Invitations, Manage and Open a ceremony each open with a `CardDescription` that teaches how the card is used. The header line carries seven facts. No navigation between the cards.
- F2 `app/ceremony/[id]/page.tsx` has breadcrumbs only. No sibling ceremonies of the circle, no section navigation, no statement of why this ceremony exists beyond `intentions`.
- F3 A turn is answered through `TurnAnswers`: a button, a note box, three stances. An answer is a beat with `origin.producer = miadi:turn-response`. `splitResponses` (`lib/turn-response.ts`) and `lib/wall.ts:100` already keep those beats out of the turn list and the wall.
- F4 `miadi-person://<node id>` exists (jgwill/Miadi#1058). Its chip points at `personRecordRoute` (the admin's identity record). No page shows a person. `@Name` in a draft (`mentionOf`, `packages/chronicle-tui/src/draft.ts`) is plain text once spoken.
- F5 `EpisodeMasthead`, `LineageList`, `SourceIssueList` exist upstream in jgwill/medicine-wheel `src/episode-ui/src/room.tsx`, stateless. `@miadi/episode-ui` only re-exports. Code that should be reused goes upstream, not into the re-export.
- F6 `skills/miadi-ui-signature`: an emoji inside a control fails the UI gate. Reactions are drawn with lucide glyphs, not emoji.
- F7 Existing tests to extend: `tests/turn-response.test.mjs`, `tests/turn-response-route.test.mjs`, `tests/ceremony-view.test.mjs`, `tests/person-info.test.mjs`.

## Desired outcome

A person opens a circle or a ceremony, sees at once why it exists and where they are in it, moves between its parts in one tap, answers a turn in one tap, and follows an `@Name` or `miadi-person://` to a page about that person.

## Decisions taken (high confidence)

- D1 Phase 1 lives in Miadi. Every new component takes props only (no `api`, no router) so Phase 2 is a move, not a rewrite.
- D2 Reactions reuse the existing producer `miadi:turn-response`. Every filter that already hides answers hides reactions. No new filter site.
- D3 Thumbs up and down are the existing stances `makes-sense` and `does-not-make-sense`, given in one tap with the note optional. They stay exclusive per person (latest counts).
- D4 Four relational reactions, one per direction, named from the teachings in `@medicine-wheel/ontology-core` `DIRECTIONS`: east `seen` (illumination), south `trusted` (trust, growth), west `held` (reflection), north `carried` (generosity, wisdom). Each is its own toggle. A withdrawal is a new record `origin.method = withdraw-<kind>`, because the wheel is append-only.
- D5 Nobody reacts to their own turn.
- D6 The profile shows only what the directory already shows a signed-in caller: name and being. Added: the circles the reader and that person share. Never email, role, tokens or circles the reader is not in.
- D7 `personRecordRoute` keeps the admin record as a link on the profile page for admins only.

## Actions

- A0 First at takeoff: PDE decomposition of the four concerns (skill `pde-vessel-ceremony`), commit its folder, then one issue in jgwill/Miadi (skill `structural-issue-authoring`) so every commit carries `#<number>`.
- A1 Context and help (concern 1). `components/ceremony/room-context.tsx`: a card saying why this circle or ceremony exists (episode number, title, goal and direction when it is bound to an episode, else the circle's intention; the subject; who is present). `components/ceremony/help-tip.tsx`: a `CircleHelp` icon button opening a popover of at most three lines, with a link to `/teachings` and its term page. The four `CardDescription` blocks on the circle page move into those popovers. The header keeps the intention, and the facts go to one `miadi-facts` line.
- A2 Navigation (concern 4). `components/ceremony/room-nav.tsx`: a sticky bar of icon and label anchors. Circle page: Shared, Members, Ceremonies, Invite, Manage, Open. Ceremony page: Circle, previous ceremony, next ceremony, Episode, Turns, Diary, Closing. `GET /api/ceremony/<id>` gains `siblings` (id, when, closed) for the circle. At 400 px the bar shows icons only, with `aria-label`.
- A3 Reactions (concern 2). Extend `lib/turn-response.ts` and the `respond` route with the four reactions and the withdrawal. `components/ceremony/reaction-bar.tsx` goes in the `TurnCard` footer beside `TurnAnswers`: six glyph buttons, counts, names in `title`, `aria-pressed`. Tests extended.
- A4 Person page (concern 3). `app/people/[id]/page.tsx`, a server page: name, being, shared circles as links, a way to open a talking circle with them when the reader may create one. `TurnText` turns an `@Name` that matches a present participant into a link to it. The `miadi-person:` chip points at it. Beside it, a RISE specification `rispecs/person-profile/` for the fuller profile (contributions, relations, reciprocity, visibility the person controls), written and not built.
- A5 Gate. 1280 and 400 px walks, `miadi-ui-critic`, `scripts/ui-gate/ui-gate.mjs`, `npm test` in the touched packages, then one prod build at close (cycle rule).
- A6 Phase 2, own issue in jgwill/medicine-wheel, started only after A5 passes: lift `RoomNav`, `RoomContext`, `HelpTip`, `ReactionBar` into `src/episode-ui` and the reaction vocabulary beside `DIRECTIONS` in `ontology-core`; publish a suite patch, bump Miadi, deliver with `scripts/ops/miadi-delivery.sh` (skill `medicine-wheel-upstream-delivery`).

## Risks

Measured 2026-11-19 12:15Z: t8 runs `next build` in this checkout (pid 670404, started 07:00:46 local, about 15 minutes in, type-check phase). :3335 is served by `next start` pid 1855062, not by the systemd unit (inactive).

- R1 My saves reach t8's build. Next builds from the filesystem. A file of mine saved while her build runs can fail her build with a type error, or ship half of my work to :3335 when it completes. Mitigation: no save under `app/`, `components/`, `lib/` or `packages/` until the watch reports t8 at rest and no `next build` process. The watch checks both, because a session rests while its background build still runs.
- R3 Reaction beats read as turns by any reader that does not know them. `responseOf` returns null for an unknown method and `splitResponses` then keeps that beat as a turn. Counted today: `/api/identity/stats` and `/api/identity/analytics` count every beat as a turn. Mitigation: ship the reader (`responseOf`, `splitResponses`, the two counters excluding reactions) in the first commit and the writing route and bar in a later commit, and build prod once after both. A no-op toggle writes no beat.
- R4 `@Name` links to the wrong person. `mentionOf` drops a part in parentheses, so two people can carry one `@Name`. Mitigation: `TurnText` links an `@Name` only when exactly one present participant carries it, otherwise it stays text.
- R2 The `?` popover points at a teaching that does not exist. No teaching explains how a talking circle works. Mitigation: the popover links `/teachings` and offers the request door with the ask pre-filled. It carries no link to a term page until a teaching defines the term.
- R5 Phase 2 collides with t8 in jgwill/medicine-wheel. t8 released v0.27.16 from there at f3df996 and the tree still holds uncommitted files. Mitigation: A6 starts only after A5 passes and `git -C /workspace/repos/jgwill/medicine-wheel status` shows nothing of t8's.
