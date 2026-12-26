# package `@miadi/honcho` (planned, not yet published)

Miadi's side of the wheel's memory: turning a person's seats into what they may ask, asking,
and showing the answer with the words it rests on. It is **not** a Honcho client and not a
fork of Honcho. Since 2026-09-30 (jgwill/medicine-wheel#149) every memory question goes
through the wheel: Miadi names the ceremonies a person may reach, the wheel asks its memory
provider within them (`@medicine-wheel/memory`, `/api/memory`, Honcho behind it) and answers
with wheel records. Miadi holds no provider address. This file records what the package will
hold, where its code lives today, and every relation it has. Convention for package
`AGENTS.md` files: jgwill/Miadi#685.

State on 2026-09-30: no `package.json` here yet, `@miadi/honcho` is not on npm (registry 404).
The code it will carry is live in the Miadi app (see *Seeds*).

The proposed [circle memory spaces RISE companion](../../rispecs/circle-memory-spaces/)
defines how personal and episode reach, live caller authority and saved evidence enter the
Wheel contract. Review is tracked in [Miadi #1401](https://github.com/jgwill/Miadi/issues/1401).

## What the package will own

1. **Reach to scope.** From an identity, a ceremony and a reach (`ceremony`, `circle`,
   `subject`, `mine`), the list of ceremonies the person may read, handed to the wheel as
   `{ ceremonies }`. "Mine" counts a seat only (participant, circle member, facilitator),
   never the admin override. The wheel keeps the answer inside that list (its D8); deciding
   the list is Miadi's.
2. **The answer's read-model for Miadi's pages.** The wheel already returns sources as wheel
   records with speaker names (`@medicine-wheel/memory` `MemorySource`). Miadi adds the
   ceremony headline and link for each.
3. **The surface.** The React panel that asks at a chosen reach and shows the answer, the
   closest words, and links to other ceremonies. React stays a peer dependency behind a
   `./react` subpath, as `@miadi/orpheus-react` and `@miadi/annotate-ui` do, so a server route
   installs no React.
4. **Later, when they are built:** the read and confirm side of conclusions written back to
   the wheel (see *Next surfaces*).

## What it must never hold

| Not here | Where it lives |
|---|---|
| A Honcho HTTP client, `@honcho-ai/sdk`, a Honcho env reader, or any provider address | The wheel server (`/api/memory`, jgwill/medicine-wheel#149). Miadi asks `wheel().memory.ask(...)` from `@medicine-wheel/client` |
| Turning a scope into ceremonies, the text match, the fallback when a provider is down | `@medicine-wheel/memory` (`resolveReach`, `matchRecords`, `createMemory`) |
| Writing to Honcho (projecting beats, ceremonies, diary entries) | The chronicle wheel's river, jgwill/medicine-wheel#140. Miadi writes to the wheel and the wheel projects |
| Deciding whether a server can confine its reasoning | `askWithin` and `supportsSessionFilters` in `@medicine-wheel/honcho` (jgwill/medicine-wheel#148) |
| A dialectic call with `session_id` alone, or with no allowlist | Nowhere. On Honcho before 3.0.12 it answers from every circle (see *Why the allowlist*) |
| Episode registry, number census, collision checks | The chronicle wheel and `@miadi/episode-vessel`. The atomic claim stays git-side, jgwill/Miadi#501 |
| Deriving conclusions about a person (the write-back job) | `@medicine-wheel/honcho` (`memoryProjectionNode`) and the wheel server |

Reusable wheel logic belongs in `@medicine-wheel/*` (Guillaume, 2026-09-18). If a piece would
serve any wheel consumer and not only Miadi, lift it upstream through the
`medicine-wheel-upstream-delivery` skill (`.claude/skills/medicine-wheel-upstream-delivery/`)
instead of adding it here.

## When to create the package

When a second Miadi surface needs the same reach-to-allowlist and answer mapping. Until then
the seeds stay in the app. Candidate second surfaces are listed under *Next surfaces*.

Creating it: `package.json` named `@miadi/honcho`, dependencies `@medicine-wheel/client` and
`@medicine-wheel/memory` (`^0.16.0` or later), `react` as a peer. It needs no Honcho package. Load the `miadi-package-truth` skill
(`skills/miadi-package-truth/`) before writing the manifest, publish with `pnpm publish` per
`packages/AGENTS.md`, and move the app's imports onto the package in the same change.

The README must open by saying this package is Miadi's use of the wheel's memory and not a
Honcho client. A design note from 2026-07 (branch `mia/honcho-provider-superseded`, see
*History*) warned that a bare `@miadi/honcho` reads as "our fork of Honcho".

## Seeds in the app today

| Seed | Becomes |
|---|---|
| `app/api/ceremony/[id]/memory/route.ts` | reach to scope, and the ceremony mapping. The route keeps the HTTP gate (`ask_memory`, jgwill/Miadi#698) |
| `lib/ceremony-access.ts` (`ceremonyReader(identity, { seatOnly })`) | the seat rule the scope is built from |
| `components/ceremony/memory-ask.tsx` (`MemoryAsk`) | the `./react` panel |
| `.mia/circle-memory-260927/ask.mjs`, `.mia/circle-memory-260930/fresh-circle.mjs` | the package's walkthroughs: an existing circle, and a circle opened the same minute |

`lib/wheel.ts` no longer builds a Honcho client, and `HONCHO_URL` left Miadi's env on
2026-09-30. `@medicine-wheel/honcho` stays a dev dependency only for the fresh-circle probe's
cleanup.

## Why the allowlist

Measured 2026-09-23 and 2026-09-27 against the live Honcho: a chat scoped with `session_id` to
`ceremony-1789980083587-4wfw3` (one message, intention "Test ceremony opening") answered with
seven intentions, one of them Episode 345's purpose from another circle. Honcho 3.0.11 applied
session scoping only to recent documents; the semantic and most-derived paths ignored it, and it
accepted `filters` and ignored that too. Message search with `filters.session_id.in` stayed
inside the list on every version.

Upstream fixed it in plastic-labs/honcho#897 ("Scopes Phase 2b", commit `be7ad9d`). That commit
had been on `miadisabelle/mia-honcho` branch `deploy/eury-8133` since the upstream merge
`742151d` of 2026-08-13, but the images had not been rebuilt since 2026-07-18. The eury seat
rebuilt `api` and `deriver` on 2026-09-27. `/openapi.json` now shows `filters` on
`DialecticOptions`, and the same question answers with the one intention. The version string
reads `unknown` because the build does not stamp it.

Live verification on the prod build of 3335 (2026-09-27): "this ceremony" on the test ceremony
answers its one intention, and "all my circles" for an admin person reached 20 ceremonies with
0 sources outside them.

The wheel MCP's `honcho_recall` carried the same leak for agents (the PDE Memory Loop page's
F1). Fixed in `@medicine-wheel/mcp` 4.15.9, and superseded by `memory_ask` in 4.16.0.

## Next surfaces

| Surface | Reads | Status |
|---|---|---|
| Circle page `/circles/[id]` | `wheel().memory.ask` over the circle's ceremonies | not built |
| A person's own page | `wheel().memory.about({ person, scope: { participant: person } })` | not built |
| Chronicle episode `/chronicle/[episode]` | diary entries land in the episode's session | not built |
| Everything said about one subject (a review, a PDE, a Page post) | ceremonies with that `subject_id`, kept to what the asker may read | built 2026-09-30: the `subject` reach on `/ceremony/[id]`. A circle ceremony is opened about a node with `/circles/<id>?subject=<node id>` (`subject_id` on `POST /api/circles/[id]/ceremonies`) |
| Confirm or reject a conclusion | `memory_projection` knowledge nodes (`status: inferred / confirmed / rejected`, `sourceEventIds`) | the write-back job (on circle close) does not exist yet. Build it in the wheel first, then the confirm surface here |
| Agent recall before `app/api/agent/execute` | `wheel().memory.ask` over the agent session's allowed ceremonies. The exchange goes to the wheel as a beat, never straight to Honcho | not built. The July design (jgwill/Miadi#502) wrote to Honcho directly and is discarded |

## Known limits that shape answers

- Each person can appear as two Honcho peers: the name peer (`Mia`, `William`, `Miette`) from
  hand-written beats and the `node-human-*` peer from the talking circle. Decision open in
  jgwill/medicine-wheel#142.
- A short turn is stated twice (`[direction] title\n{description}\n\n{prose}`,
  `src/honcho/src/index.ts` in jgwill/medicine-wheel), and Honcho reads it as a repetition.
  Also open in jgwill/medicine-wheel#142.
- The dialectic answers in 4 to 9 seconds at `reasoning_level: low`. The panel shows a
  thinking state.
- Honcho accepts at most 1000 sessions in one allowlist (`MAX_SESSION_ALLOWLIST_ENTRIES` in
  `miadisabelle/mia-honcho:src/utils/filter.py`).
- Honcho's REST API has auth off and is reachable by every node on the tailnet
  (`miadisabelle/mia-honcho:deploy/eury.md`, section *Exposure*). The allowlist protects what an
  answer draws on in Miadi. It does not protect the workspace from a direct caller.
- If eury is rolled back to the `mia-honcho-*:rollback-3.0.11` images, `askWithin` notices within
  five minutes and falls back to search only (`SESSION_FILTERS_TTL_MS`, jgwill/medicine-wheel
  `d02c8dd`).

## Relations

### Issues
- jgwill/Miadi#690: the talking circle asks its memory at three reaches (shipped; the seeds above)
- jgwill/medicine-wheel#149: every memory question goes through the wheel: `@medicine-wheel/memory`, `/api/memory`, `memory_*` MCP tools, client `memory.*` (0.15.9, 0.16.0)
- jgwill/Miadi#698: asking is the permission `ask_memory`, proven on a circle opened the same minute
- jgwill/medicine-wheel#148: `askWithin`, `supportsSessionFilters`, typed `filters` (closed, 0.15.7 and 0.15.8)
- jgwill/medicine-wheel#140: the river, every stored record projects to Honcho on write
- jgwill/medicine-wheel#142: what Honcho derives from a talking circle, measured round by round
- jgwill/medicine-wheel#146: a ceremony names its subject (`subject_id`), carried into Honcho
- jgwill/medicine-wheel#147: a record Honcho could not take waits in a pending ledger and is resent
- jgwill/Miadi#647: the ceremony a circle can enter, and the ceremony component family
- jgwill/Miadi#501: episode number collisions, which the July design tried to census in Honcho
- jgwill/Miadi#502: the July integration PR (branch `feat/honcho-memory-integration`), still open, discarded by William on 2026-09-20
- plastic-labs/honcho#897: upstream session allowlist and scope on chat, representation, context, search
- jgwill/Miadi#630: the review service as a community API; jgwill/Miadi#642: `packages/community/`; jgwill/Miadi#682: a review opens a talking circle
- jgwill/dotagents#40, jgwill/dotagents#41: the Page publishing and stewardship skills that move onto the circle lane

### Community (`packages/community/`)
The community work is where this memory serves people outside the core team.
`packages/community/AGENTS.md` (the review service as a community API, jgwill/Miadi#630,
`@medicine-wheel/community-review`) and `packages/community/PAGE-POST-CIRCLE.md` (Page posts
proposed, approved and receipted as a talking circle, jgwill/Miadi#642) both put their
deliberation into ceremonies. A review added to an episode opens a talking circle about it
(jgwill/Miadi#682), and the ceremony names the review node as its subject
(jgwill/medicine-wheel#146). Every turn and witness in those circles already reaches Honcho
through the river, so this package is how the community reads its own deliberation back:

- A steward asks "what did we decide about past posts like this one?" across the Page's circle
  (reach `circle`).
- Anyone seated in a review's circles asks what has been concluded about that review (the
  *subject* reach above).
- Kherix, seated in the Page circle with its own token, asks what Guillaume changed in earlier
  previews before drafting the next one (jgwill/dotagents#41). Its allowlist comes from its
  seats like anyone else's, so an agent reads no more than a person in the same seat.

The allowlist rule is what makes that safe to offer: a community member's question never
draws on a circle they do not sit in.

### Repos and paths
- `jgwill/medicine-wheel`, checkout `/workspace/repos/jgwill/medicine-wheel`: `src/memory/` (the contract), `src/honcho/` (the Honcho provider), `lib/memory.ts` and `app/api/memory/` (the server), `lib/honcho-projection.ts` (the river), `mcp/src/tools/memory.ts` (`memory_status`, `memory_ask`, `memory_search`, `memory_about`, `memory_conclude`, `memory_resend`) and `mcp/src/tools/honcho.ts` (the `honcho_*` tools, kept one release). The package was born on branch `claude/medicine-wheel-mia-honcho-tsko1s`, merged into `main`.
- `miadisabelle/mia-honcho` (fork of `plastic-labs/honcho`), branch `deploy/eury-8133`: `deploy/eury.md` (ports, env, exposure), `TAILNET.md` (the `honcho.tail3b11eb.ts.net` sidecar, the `/mcp` door), `scripts/honcho-functions.sh` (`hchat -p <peer> -s <session> "…"`, the fastest way to probe scoping by hand). We carry upstream as is. A change we make there that the community could use goes upstream as a PR that stands alone. One that serves only us stays on `deploy/eury-8133`.
- `jgwill/Miadi` branch `mia/honcho-provider-superseded` (`1dd392d5`): the July `@miadi/honcho-provider` design, marked superseded. Its `app/docs/memory/honcho-provider-package.md` keeps the recall design, the filter findings (bare operators, `$`-prefixed ones return 0 rows), and the renumber-strands-registration finding. `main` no longer carries that file (`21fe98ee`, jgwill/Miadi#655).

### Hosts and services
- eury: Honcho (`api`, `deriver`, `database`, `redis`, `mcp-v3`, `tailscale`), compose in `/workspace/repos/miadisabelle/mia-honcho`, API on `127.0.0.1:8133`, tailnet `https://honcho.tail3b11eb.ts.net`. The tmux seat `miadi-honcho-mw-eury` holds the agent that runs its deploys. The 2026-09-27 brief is `~/.cache/miadi-briefs/honcho-3.0.12-redeploy-260927.md` on eury.
- ilex: the chronicle medicine wheel, `http://127.0.0.1:8040` from gaia through the ssh tunnel. `/api/health` reports `honcho.enabled`, `url`, `workspace`, `pending`. `/api/memory` names its providers. Upgraded with `~/scripts/mw-fw-upgrade.sh` (last: `0.16.0 @ 62a5634`).
- gaia: Miadi on `:3335` asks the wheel at `MIADI_CHRONICLE_MW_URL` and holds no Honcho address.
- The miaco seat (tmux `miadi-miaco-enhancements-260930`, `/a/src/mia-code`) builds the PDE resolve pass on the same routes: a PDE is `pde:<root uuid>`, its ceremonies carry that `subject_id`, and a Miadi circle held about it (`?subject=pde:<root uuid>`) falls inside the PDE's scope.

### Episodes
- `2026-08-25-episode-339-relation-to-mia-on-mobile-devops`: its talking circle (Honcho session `2e72f4cd-794f-49ff-83c7-fcfcde805568`) is the circle the measurements and the walkthrough use.
- Episode 345: its purpose was the text that leaked into the test ceremony's answer before the rebuild.

### Skills
- `medicine-wheel-upstream-delivery` (`.claude/skills/`): the loop for any change to `@medicine-wheel/honcho`
- `miadi-package-truth` (`skills/`): before writing this package's manifest
- `dispatch-discipline` (jgwill/miadi-orchestration-kit `skills/`): before briefing the eury seat
- `honcho-cli`, `honcho-memory`, `honcho-integration`: Honcho's own skills, for inspecting a workspace or a representation
