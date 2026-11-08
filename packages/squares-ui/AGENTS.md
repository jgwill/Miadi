# package `@miadi/squares-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm, so it holds behaviour and configuration only. Pointers live
here (convention: jgwill/Miadi#685).

- jgwill/Miadi#780: the Author's Desk. First hosts: the desk's Backstage on :3335
  (`app/ncp/desk/[episode]/desk-client.tsx`, "Threads as squares") and the ceremony room
  (`app/chronicle/[episode]/squares/page.tsx`, linked from the room when `threads.yaml` exists).
- Asked for by William on the design canvas "Threads to Scenes at the Desk"
  (https://claude.ai/artifact/U1bByfTB7nT12KW2smUSDS), threads `3b18330d` (squares to drill into),
  `d7ab51a2` (reusable components in ceremony and at the desk) and `0784ad33` (filter, see the latest
  day's beats).
- Its boards there: "The belt navigator", Mia's "Squares" (by session, with perspectives) and Mia's
  "Proposed groupings". Spec board: "Specification draft: the belt navigator" (Episode 560).
- Held by Episode 560 (the desk), continuing Episode 120 (the plot threads PT1 to PT8, `threads.yaml`).
- Named "squares", not "belt": a belt is woven by a person (P7 on the canvas, jgwill/Miadi#815), and
  these squares move through records and imitate no wampum design. The belt's interface is
  `@miadi/wampum-ui` (the desk seat, `315b927`); an open thread square opens its belts through the desk.
- `private` until Guillaume names and publishes it (Q4 of the desk).
- RISE spec: `rispecs/squares-ui.rispec.md` (held by Episode 560). Handoff for the Deep Diver's writers' explainer:
  `docs/handoffs/2026-10-21-threads-to-scenes-at-the-desk.md`.
