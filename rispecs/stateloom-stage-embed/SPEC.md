# The stateloom stage in Miadi — a diagram an agent can present and a person can mark, inside the episode

> Status: **planned** · the first part (marks counted on the diagram card) landed 2026-10-18
> Upstream: jgwill/smcraft Spec 83, *The Stage and the Marks* (`rispecs/83-stage-and-marks.spec.md`)
> Kin: [`stateloom-stage-embed.kin.md`](./stateloom-stage-embed.kin.md)

## Desired outcome

A person reading an episode in Miadi sees its diagram drawn in the page, not only a link to it:
the state machine (or the ERD, or the scenario) the episode holds, the marks people and agents
left on it, and — when an agent is presenting — what the agent lights and says. The person can
mark an element and say what they mean from the episode itself, and the seat working in that
episode reads it the same way it reads a mark made on the loom.

## Current reality (2026-10-18)

- `app/articles/components/ChronicleDiagram.tsx` renders a `miadi-chronicle://<ep>/diagrams/<name>`
  reference as a card: states, events, transitions counted by `app/chronicle/lib/diagram.ts`, and
  an "open on the loom ⇄" link to the stateloom canvas (`STATELOOM_CANVAS_URL`, default 4598).
- Since 2026-10-18 the card also counts the drawing's marks from its sidecar
  (`<name>.smdf.marks.json`, Spec 83): how many, how many wait for an agent, how many are an
  agent's questions for a person. No stateloom package is needed for that: it is a JSON read.
- Miadi depends on no `@miadi/stateloom-*` package. The reusable parts exist in smcraft:
  `<StateMachineCanvas>`, `<EntityRelationshipCanvas>`, `<SequenceCanvas>`, and for the stage
  `<StageOverlay>`, `<StageCaption>`, `<MarkComposer>`, `<MarkThread>`, `<MarksPanel>`
  (`@miadi/stateloom-canvas` ≥ 0.1.6) and `useStage`, `browserVoice`, `browserDictation`
  (`@miadi/stateloom-react` ≥ 0.1.7), published 2026-10-18.

## Structural tension

The diagram lives in the episode's folder and the conversation about it is beginning to live
beside it (the marks), but in Miadi the episode only points at the drawing. Publishing the stage
packages resolves the tension toward a drawing the episode itself shows, presents and receives
marks on.

## Action steps

1. **Publish upstream first** — done 2026-10-18: jgwill/smcraft `v0.4.0` published
   `@miadi/stateloom-protocol` 0.1.15, `-client` 0.1.4, `@miadi/stateloom` 0.1.7, `-react` 0.1.7,
   `-canvas` 0.1.6, `-cli` 0.1.5, `-mcp` 0.4.0, `-skills` 0.5.0, `-web` 0.3.0, and the loom on gaia
   runs them with the Talk dock on. The card's "open on the loom" link already lands on the stage,
   the marks and the conversation with Mia for that episode: the loom reads the episode from the
   drawing's path. Steps 2–5 wait on Guillaume's word below (inline board, or card and link).
2. **Declare the dependencies** in the root `package.json` as registry ranges (they are not
   workspace siblings): `@miadi/stateloom-canvas`, `@miadi/stateloom-react`,
   `@miadi/stateloom-protocol`. Load `miadi-package-truth` first; `pnpm install`; commit manifest
   and lockfile together. Add the three to `transpilePackages` in `next.config.mjs` if their ESM
   `dist` is not consumed as is. Import `@miadi/stateloom-canvas/styles.css` once, where the
   episode room's styles load.
3. **`components/stateloom/StateloomBoard.tsx`** (client component): props `{ kind, definition,
   docPath, marks, stage?, bridgeUrl? }`. Draws the board read-only (`readOnly` on the ERD, no
   draw mode on the machine), computes the boxes with the protocol's `machineElementBoxes` /
   `erdElementBoxes` / `sequenceElementBoxes`, and lays `<StageOverlay>` over it with the marks
   pinned. With a `bridgeUrl`, `useStage` joins the stage and the board lights what an agent
   presents, with `<StageCaption>` under it. Theming: `CHRONICLE_THEME` colours mapped onto the
   `--slc-*` variables.
4. **Marks through Miadi**: `app/api/chronicle/diagrams/marks/route.ts` — `GET` reads a diagram's
   sidecar; `POST` applies `addMark` / `replyToMark` / `resolveMark` from `@miadi/stateloom-protocol`
   and writes it. Writer-gated (`requireMiadiAuth(req, { write: true })`), the author taken from the
   signed-in person (`author_basis: signed`, as `@miadi/annotate-core` does), the path confined to
   `<chronicleRoot>/<episode>/diagrams/<name>.<kind>.marks.json` — the same narrow rule the loom's
   own canvas applies to chronicle diagrams.
5. **The card grows the board**: `ChronicleDiagram` keeps its scalar layer server-side and, for a
   found diagram, renders `StateloomBoard` below it when the episode room is open (not inside
   article prose, where the card stays a card).
6. **The seat hears it**: a mark made in Miadi is the same file the loom writes, so `read_marks`,
   `await_marks` and `smcx marks await` see it without anything else.

## Not in scope

Editing the drawing from Miadi (the loom is the editor); a second marks store; voice beyond what
the stage already carries (a step's `audio`, rendered through `miadi-voice`).
