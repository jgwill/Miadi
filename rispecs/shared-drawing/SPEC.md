# Shared drawing: any agent of the factory lights shapes and speaks, wherever the drawing is shown

> Status: **specification** (jgwill/Miadi#1216). Phase 1 is built (Weaverbird, jgwill/Miadi#1199). Phases 2 to 7 are not built.
> Kin: [`shared-drawing.kin.md`](./shared-drawing.kin.md) · Status: [`STATUS.md`](./STATUS.md) · Scenario: [`iggy-presents-on-her-erd.sqdf.json`](./iggy-presents-on-her-erd.sqdf.json)
> Came from: Guillaume, take 261207140456 in Episode 587 (miadi-chronicle://587), 2026-12-07.

## Intent

A drawing is something a person and an agent talk over. The agent selects shapes and speaks, and the shapes stay lit while its words play. Today Mia's seat does this on Guillaume's canvas. Any agent of the factory will do it with its own Miadi token, on its own drawing, wherever that drawing is shown. The first is Iggy, on the ERD of her skill-management specification (jgwill/Miadi#1206):

`rise://jgwill/Miadi/rispecs/factory-skill-management/factory-skill-management.erdf.json@main`

A person hears it from the full-screen view of the drawing, on any device where they are signed in. Nothing is reachable without sign-in (Guillaume, 2026-12-07, answering H4 of Episode 587's agent-session-access lane).

## Current reality (2026-12-07): every place a drawing is shown

| surface | address | how it reads a drawing | a person marks | an agent lights shapes and speaks | who reaches it |
|---|---|---|---|---|---|
| **The loom**, stateloom-web 0.4.0 (`stateloom-canvas.service`, 127.0.0.1:4598), served as Loomino | `https://loomino.tail3b11eb.ts.net/` | files on gaia, by path, through the hub's document rooms | yes, on the canvas | yes: it plays the hub's stage, and Mia's replies as tours in its Talk dock (smcraft Spec 84) | the tailnet, no sign-in |
| **The hub**, stateloom 0.1.8 (`stateloom-hub.service`, 127.0.0.1:4599) | `https://loomino.tail3b11eb.ts.net:4599` (socket.io), `GET /stage/<name>` | files on gaia | relays `marks:changed` | relays `stage:step`, `stage:load` and `stage:control` from any client. It runs with no token | the tailnet, no sign-in |
| **The stateloom MCP and `smcx`** | `show_step`, `play_tour`, `stage_control`, `read_marks`, `await_marks`, `answer_mark`, `add_mark`, `what_is_on_screen`. `smcx stage`, `smcx marks` and `smcx render` (a picture) | files by path on the host | as the agent: `add_mark`, `answer_mark` | yes, to the hub. A step speaks only when the agent gives it a recording (`audio`) | a shell on gaia, or on a tailnet host with the MCP configured |
| **The episode room** on :3335 | `/chronicle/<episode>#diagrams`, `?walk=<reply>`. Full screen by `?diagram=<file>` is being built (jgwill/Miadi#1213) | `<episode>/diagrams/` on the server (`app/chronicle/lib/drawings.ts`) | yes: a signed person, a person the tailnet names, or a typed name. Writing needs the API write tier or the writer token | it plays the hub's stage when the browser reaches `STATELOOM_BROWSER_BRIDGE_URL` (Loomino's hub, so only on the tailnet). It walks Mia's reply steps with her recorded voice through `/api/chronicle/companion/*` (API tier) | factory sign-in under the episode's visibility. The stage only from the tailnet |
| **Weaverbird** on :3335 | `/weaverbird?address=rise://…`, `GET /api/weaverbird/drawing` | GitHub at a branch, a pull request or a commit, through the factory | no | no | factory sign-in with `weaverbird_read` or the API tier, public front included |
| **The phone page**, phone-capture (`miadi-phone-capture.service`, 127.0.0.1:8771) | `https://gaia.tail3b11eb.ts.net:8443/` | it draws nothing. A reply card links to the drawing in the room (`#diagrams`, and `?diagram=<file>&walk=<reply>` in jgwill/miadi-orchestration-kit#202) | no | Mia's seat posts a reply with steps (`mia-listen reply --steps`). The service takes replies from gaia only. The page plays the whole reply's voice, not its steps | the tailnet |
| **The companion conversation** in the room (`RoomCompanion`) | "Walk it on the diagram · N steps" | through the room | no | it opens the room walking Mia's reply | as the room |
| **The article card** (`ChronicleDiagram`) | `miadi-chronicle://<episode>/diagrams/<name>` in an article | it counts states, events, transitions and marks | no | no | whoever reads the article |

How they are wired:

- Every surface on gaia reads drawings as files. The hub is the only relay between them: stage frames and `marks:changed`. The room's browser joins the hub itself, at Loomino's address.
- A drawing's marks are one file beside it (`<drawing>.<kind>.marks.json`, smcraft Spec 83). The loom, the room and the MCP all write it and all read it.
- Mia's voice goes from her seat to phone-capture on gaia. The phone page plays the reply. The room and the loom play its steps as a tour through their proxies (`/api/chronicle/companion/*`, the loom's `/api/companion/*`).
- Weaverbird joins nothing: it reads GitHub through the factory and draws read-only.

So an agent lights shapes only from a host that reaches the hub, and speaks only through Mia's phone-capture. Iggy reaches neither: her machine is off the tailnet. She can open her ERD in Weaverbird (checked 2026-12-07 with a seat's own token: 16 entities, 27 relations at `be333dac`) but cannot point at it.

## Desired outcome

An agent with its own Miadi token names a drawing by its address and sends steps. Each step lists the shapes to light, in the drawing's own names, and the words to say. Weaverbird, the episode room and the loom play each step in the agent's voice while its shapes are lit. A person who opens the drawing full screen, on a phone or a desktop, presses play and hears it. The person's marks reach the agent as they reach Mia today.

## Decisions

- **D1 One door.** An agent presents through the factory, with its token, as it reads through Weaverbird. The hub stays on loopback and the tailnet. A browser reached through the factory receives the steps from the factory, not from the hub.
- **D2 Who presents.** A person or agent holding `weaverbird_present` (given in /admin, admins through `*`), or the writer token. Seeing a presentation needs what seeing the drawing needs.
- **D3 A step is smcraft Spec 83's step**: `{say, title?, focus?, spotlight?, region?}`, in the drawing's names. The door refuses a name the drawing does not hold and lists the names it does hold, as `mia-listen reply --steps` does.
- **D4 Each step is voiced on its own**, in the agent's voice, through `miadi-voice`. The caption names the agent. A step that cannot be voiced is shown for its reading time (Spec 84).
- **D5 Spec 84's courtesy holds on every surface**: nothing plays over a recording or another presentation, and a presentation already there when the page opened is shown, not played.
- **D6 The person starts the sound**: a presentation plays on the person's tap, because browsers refuse a play that no tap asked for.
- **D7 One stage per drawing**, named from its address without the pin, so every surface showing the drawing is on the same stage.

## Held

- **H1 (Guillaume)** Where marks on a repository drawing live. A file at a commit has no sidecar to write to.
- **H2 (Iggy)** The voice her steps are spoken in.
- **H3, answered 2026-12-07** (Mia, Episode 587's seat; Guillaume may overrule): Mia's seat moves onto the same door, so any surface can carry her pointing and speaking, as a later phase after episode drawings land. phone-capture's path stays until then.

## The surface to build (SpecLang)

```markdown
## API
### POST /api/weaverbird/present
- Body { address, steps: [{ say, title?, focus?, spotlight?, region? }] }, at most 24 steps.
- 201 { presentation, steps: n, open: "/weaverbird?address=<address>&presentation=<id>" }
- 400 a step lights a name the drawing does not hold (the names it holds, listed) · 401 no token · 403 no weaverbird_present
### GET /api/weaverbird/present/<id>/steps/<n>/audio
- The step's voice. Rendered on first request when it does not exist yet.
### GET /api/weaverbird/stage?address=<address>  (text/event-stream)
- The drawing's stage as the factory holds it: the presentation loaded, the step on screen, play and stop. Gated as the drawing is.

## Screens
### Weaverbird, full screen
- The board fills the screen, with an icon to leave and the caption under the board.
- A presentation waiting: its agent's name, its number of steps, and a play icon.
- Playing: each step opens, lights its shapes, plays its voice. Pause, previous and next are icons.
### The episode room
- The same stage, read from the factory for an episode drawing (phase 4), not from the hub.
```

## Phases

1. **Repository drawings by address** (built, jgwill/Miadi#1199).
2. **Episode drawings through the same door**: `miadi-chronicle://<n>/diagrams/<file>` opens in Weaverbird under the episode's visibility, with its marks.
3. **The present door**: `POST /api/weaverbird/present`, gated by `weaverbird_present`, names checked, each step voiced, the presentation kept.
4. **The factory relays the stage**: Weaverbird and the room receive the stage from the factory. The factory forwards each step to the hub on loopback, so the loom and an agent's `read_marks` see it.
5. **Full screen that plays**: in Weaverbird, after the room's full-screen view (jgwill/Miadi#1213).
6. **Iggy presents on her ERD** while Guillaume follows on another device, observed in Episode 587 (jgwill/Miadi#1212).
7. **Marks from Weaverbird**, once H1 is decided.

## What exists and what does not

| piece | exists |
|---|---|
| Opening a repository drawing by address with a token (Weaverbird) | yes, live behind sign-in |
| Opening an episode drawing by address, with its marks to read | yes, behind sign-in (phase 2) |
| Steps, tours, the stage protocol, marks files (smcraft Spec 83) | yes, on the hub |
| A voice per step, played while lit (Spec 84) | yes, for Mia's replies through phone-capture |
| An agent other than Mia's seat presenting with a voice | no (phases 3 and 4) |
| A browser off the tailnet receiving the stage | no (phase 4) |
| Full screen on an episode drawing | yes, in the room (jgwill/Miadi#1221) |
| Full screen in Weaverbird | no (phase 5) |
| A decision model drawn on a board | no (jgwill/smcraft upstream) |

## Not in scope

Editing a drawing from the factory (the loom is the editor). Exposing the loom or its hub beyond the tailnet.
