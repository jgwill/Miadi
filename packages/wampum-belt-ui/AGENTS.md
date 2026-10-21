# package `@miadi/wampum-belt-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm, so it holds behaviour and configuration only. Pointers live
here (convention: jgwill/Miadi#685).

- Rebuilds W1 BeltLoom, W2 BeltSelector and W3 AnchorReadings from
  `rispecs/wampum-narrative-engine/android-prototype-components.rispec.md` (Episode 57, `92956c32`),
  as `packages/authors-desk/rispecs/authors-desk.rispec.md` asks: "in a belt UI package beside the
  engine and never in this package, so the desk still never learns a belt". W4 CommitmentView, W5
  BeadLoomEditor and W6 FieldReader are not built yet.
- jgwill/Miadi#780: first host is the desk's crossing on :3335 (`app/ncp/desk/[episode]/desk-client.tsx`,
  "Open the belt on the loom"), under the bridge's titled grid, which it does not replace.
- Asked for by William on the design canvas "Threads to Scenes at the Desk", thread `d7ab51a2`
  (anchored on board D2, "Where the beads go").
- P7 of the canvas and jgwill/Miadi#815: a belt is woven by a person; agents show previews and weave
  nothing. Not carried from the prototype: preset belts, preset readings, one-tap renewal.
- The engine stays dependency-free and is a `workspace:*` dependency here; the boundary in
  `packages/AGENTS.md` (`ncp-story-studio ← ncp-wampum-bridge → wampum-narrative-engine`) is untouched.
- `private` until Guillaume names and publishes it.
- RISE spec: `rispecs/wampum-belt-ui.rispec.md` (held by Episode 560). Handoff for the Deep Diver's writers'
  explainer: `docs/handoffs/2026-10-21-threads-to-scenes-at-the-desk.md`.
