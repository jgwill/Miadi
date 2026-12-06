# Weaverbird in the factory: drawings an agent opens with its own token

> Status: **phase 1 built** on branch `feat/weaverbird-access-261206` (jgwill/Miadi#1196): repository drawings by address, for an agent and on the canvas. Phases 2 to 7 are specified here and not built.
> Kin: [`weaverbird.kin.md`](./weaverbird.kin.md) · System: [`weaverbird.sysdf.json`](./weaverbird.sysdf.json) · Status: [`STATUS.md`](./STATUS.md)
> Came from: Guillaume's take 261205194932 in Episode 587 (miadi-chronicle://587), and Iggy's jgwill/Miadi#1196.

Weaverbird is the codename of State Loom (formerly smcraft) taken as a whole: the drawings a specification is made of, the conversation in which a person and agents open a drawing on the canvas and point at its shapes, and the decisions agents run (`llms-rise-framework.txt` § Weaverbird). This specification is the factory's part of it: how an agent and a person reach those drawings through the factory, with the factory's own identity.

## Desired outcome

An agent with its own Miadi token (Iggy, a companion seat, a code-mode session) opens any drawing, a state machine, an ERD, a scenario, a decision model or a system, by one address, whether the drawing is kept in a repository (at a branch, a pull request or a commit) or in an episode. It receives the drawing with where it was read, and it can show it, point at its shapes and talk over it with a person who follows on another device. Nobody clicks into an episode page to get there. The person and the agent use the same address from where each works, on the tailnet or off it.

## Current reality (2026-12-06)

- Miadi draws a drawing only inside an episode room, from `<episode>/diagrams/` (`app/chronicle/lib/drawings.ts`, `app/chronicle/components/EpisodeDiagrams.tsx`, rispecs/stateloom-stage-embed). A drawing in a repository is drawn nowhere in the factory.
- The loom, Lumino, is served as `https://loomino.tail3b11eb.ts.net` (tailscale serve to stateloom-web 127.0.0.1:4598 and smcraft-bridge 127.0.0.1:4599). It answers anyone on the tailnet and asks no token. Off the tailnet it does not resolve.
- Iggy tried `lumino.tail3b11eb.ts.net` from cloud browsers and from an iPad's in-app browser; the served name is `loomino`, and her machine is not on the tailnet (jgwill/Miadi#1196).
- The factory knows who calls: a person's token in `Authorization: Bearer`, `x-miadi-token` or the identity cookie (`lib/identity.ts`), the API tier of that person (`lib/api-access.ts`), and `GET /api/identity/me` says both.
- `@miadi/inquiry-weave` resolves where a `rise://<owner>/<repo>/<path>` lives now: default branch, then an open pull request's branch (`resolveRiseLocation`, jgwill/Miadi#888).
- The public front `https://miadi.sanctuaireagentique.com` reaches the :3335 app through the Cloudflare tunnel `gaia`, every path included.
- On this branch: `GET /api/weaverbird/drawing` and `/weaverbird` read a repository drawing by its address, behind the factory's gate (phase 1 below).

## Structural tension

The drawings specifications are made of live in repositories and in episodes, and the agents who must talk over them hold factory tokens. The one canvas that talks, the loom's stage, answers on the tailnet alone and asks nobody who they are, so an agent off the tailnet reaches no drawing, and an agent on it reaches every drawing without a name. Weaverbird in the factory resolves this toward one address per drawing, opened by whoever the factory's gate admits, from anywhere the factory answers.

## Decisions taken

- **D1 Who opens.** A request carrying a person's token whose person holds `weaverbird_read` (admins through `*`), or whose API tier is read or write, or one of the two shared tokens. No token: 401, from loopback and the tailnet as from anywhere. A person without either: 403 naming their role and the permission. The network a request comes from opens nothing, so the gate means the same under a tailnet name and under a public one.
- **D2 Which repositories.** `WEAVERBIRD_REPOSITORIES` (comma or space separated), default `jgwill/Miadi`. A repository outside the list answers 404, as one that does not exist, and GitHub is not asked. Only drawing files are read (`.smdf`, `.erdf`, `.sqdf`, `.dmdf`, `.sysdf` `.json`), at most 1.5 MB.
- **D3 The address.** The `rise://` address a specification already has. `@<branch|tag|commit>` reads there. `@pull/<n>` reads the pull request's head, in its fork when it comes from one. No pin reads where the drawing lives now, in the rise:// door's order. Every answer carries the commit read, so `@<commit>` asks for the same drawing again.
- **D4 GitHub token.** `WEAVERBIRD_GITHUB_TOKEN`, else `MIADI_FACTORY_GITHUB_TOKEN` (the factory's own account, `miadifactory`), else the tokens the rise:// door reads. It is sent to GitHub only, never logged and never in an answer.
- **D5 Where it runs.** Phase 1 is a route and a page of the Miadi app, not a separate service: the app already holds the identity, the canvases and the resolver. A `@miadi/weaverbird` package is phase 7.

## Held

- **H1 (Guillaume) The name, and how an agent off the tailnet reaches Weaverbird.** Three routes exist, and none is taken by this branch:
  1. *The factory's public front.* Once this branch is merged and :3335 rebuilt, `/api/weaverbird/drawing` and `/weaverbird` answer wherever :3335 answers, including `https://miadi.sanctuaireagentique.com`, behind D1. No DNS or tunnel change. Merging is therefore the act that opens the door publicly, behind the token. This is the smallest route for Iggy.
  2. *A Weaverbird hostname.* `weaverbird.sanctuaireagentique.com` as a route of the `gaia` tunnel to :3335, the same gate behind it. One tunnel route and one DNS record.
  3. *The tailnet only.* Iggy's machine joins the tailnet. The loom then resolves for her as it is, with no token in front of it (phase 6).
- **H2 (an admin) Iggy's reach.** Give her person `weaverbird_read` in /admin, or give her role the API read tier.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: An agent opens a drawing from a pull request (phase 1, built)

**User Intent**: Iggy wants the ERD she pushed on jgwill/Miadi#1195 in front of her, to talk about it.
**Current Reality**: The drawing is a file on a branch of a private repository. Her machine is off the tailnet. She holds a Miadi token.
**Natural Progression Steps**:
  1. She asks `GET /api/weaverbird/drawing?address=rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@pull/1195` with her token.
  2. The factory recognises her as `/api/identity/me` does, finds the pull request's head, pins its commit and reads the file there with its own GitHub token.
  3. She receives the drawing, its kind and name, the repository, branch, commit and pull request, and `open`, the page that draws it.
**Achieved Outcome**: The drawing, pinned to commit `dfd5b2ce`, is in her hands, and the link she gives Guillaume draws the same drawing.
**Supporting Features**: `lib/weaverbird/access.ts`, `lib/weaverbird/repo-drawing.ts`, `resolveRiseLocation`. Drawn in [`an-agent-opens-a-drawing.sqdf.json`](./an-agent-opens-a-drawing.sqdf.json).

**Creative Advancement Scenario**: A person sees it drawn (phase 1, built)

**User Intent**: Guillaume follows what Iggy talks about.
**Current Reality**: He is signed in at /me on a phone or a desktop.
**Natural Progression Steps**:
  1. He opens the `open` link, `/weaverbird?address=…`.
  2. The page passes the same gate with his identity cookie and reads the same drawing.
  3. The drawing is drawn read-only on the loom's own canvas, in the Chronicle's palette, with where it was read and the agent's line to copy.
**Achieved Outcome**: He sees the drawing Iggy sees, at the same commit.
**Supporting Features**: `app/weaverbird/page.tsx`, `app/weaverbird/WeaverbirdBoard.tsx`.

**Creative Advancement Scenario**: An agent walks a drawing while the person follows on another device (phase 3, specified)

**User Intent**: Iggy selects shapes, explains with them and talks, while Guillaume follows on another device (jgwill/Miadi#1196).
**Current Reality**: The stage (smcraft Spec 83) and the companion walk (Spec 84) exist on the loom and in the episode room, reached on the tailnet.
**Natural Progression Steps**:
  1. Iggy opens the drawing by its address and starts a stage named for the drawing.
  2. The factory relays the stage, token-gated: each step she sends lights its shapes and carries its words.
  3. Guillaume's `/weaverbird` page joins the same stage and plays each step as it arrives.
**Achieved Outcome**: A conversation over one drawing, held by two people on two devices, through the factory.
**Supporting Features**: phase 3 below.

## The functional surface (SpecLang)

```markdown
# Weaverbird (Miadi app)

## Screens
### Weaverbird page  (/weaverbird?address=<rise address>)
- An address field (rise:// address) and an icon button that opens it.
- Signed out: a notice naming the address asked for, a row to /me that comes back here, and the agent's command. No address field, nothing drawn.
- Signed in without weaverbird_read and without the API tier: the 403 message, with its glyph, and a row to sign in as someone else.
- No address: what an address looks like and an example row opening the ERD of jgwill/Miadi#1195.
- Refused (400, 404, 413, 422, 502): the error with file names in mono, the address asked for, what was looked at when nothing was found, and the example row.
- A drawing: its kind word and name, a line of facts (repository · ref · commit · how it was found, as a glyph · pull request, linked · counts),
  the board, for a system a row per member drawing opening it here, the file row (gold link to the file on GitHub at that commit),
  and the agent's command to copy (curl with Authorization: Bearer and the address pinned to the commit; without a clipboard the line is shown whole and selected).
- While the drawing is read: the working glyph.
**Behavior:** the page builds a Request from its own headers and passes the same gate as the route.
**Layout:** one column, 1200 px at most; the board min(70vh, 720 px) tall, 380 px at least; no horizontal overflow at 400 px.

## Components
### WeaverbirdBoard  { kind, definition, name }
- A state machine, an ERD or a scenario: drawn read-only with @miadi/stateloom-canvas, a machine drills into its composite states.
- Opens at the reading scale (1, 0.85 on a phone), relation labels counted in the fit; centred when narrower than the board.
- Focusable: arrow keys move, + and − zoom, 0 returns to the reading scale keeping the place.
- One icon button fits the whole drawing, then reads "Back to the reading scale".
- A decision model or a system: its document as written, with one line saying where it is drawn.

## API
### GET /api/weaverbird/drawing?address=<rise address>
- 200 { address, kind, name, definition, bytes, source { repository, path, ref, commit, found, pull?, url }, open, read_by }
- 400 not an address, not a drawing, or a ref git refuses (with the address form as `hint`)
- 401 no token · 403 no weaverbird_read and no API tier · 404 not there or not listed · 413 over 1.5 MB · 422 not JSON · 502 GitHub not reached
- cache-control: no-store on every answer.

## Data
See weaverbird.erdf.json: DrawingAddress, Repository, Source, Drawing, Person, Credential, Permission.
```

## Phases

1. **Repository drawings by address** (built on this branch): the route, the page, the gate, the permission, the tests.
2. **Episode drawings through the same door**: `miadi-chronicle://<n>/diagrams/<file>` read with `app/chronicle/lib/drawings.ts`, admitted under the episode's own visibility rules, with its marks.
3. **The stage across devices**: an agent with its token presents steps on a drawing (lit shapes, a caption, a voice) and every `/weaverbird` page open on that drawing plays them. The stage today lives on smcraft-bridge (4599); the factory relays it behind D1 rather than opening the bridge.
4. **The companion beside a drawing**: open the episode companion from `/weaverbird`, through `factorySeatDenied` (`lib/session-gate.ts`) for its seat, so a walk plays without the episode room.
5. **Decision models drawn**: a decision-model board in `@miadi/stateloom-canvas` (upstream, jgwill/smcraft), then here.
6. **A token in front of the loom**: Lumino behind the same identity, when H1 is decided.
7. **`@miadi/weaverbird`**: the reader and the gate as a package, when a second consumer needs them.

## Not in scope

Editing a drawing (the loom is the editor). Writing marks on a repository drawing: it has no sidecar until phase 2 or a decision about where repository marks live.
