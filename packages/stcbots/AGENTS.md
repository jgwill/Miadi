# package `@miadi/stcbots`

GitHub automation layer for Structural Tension Charts — four reactive handles that record observations into STC fields from issue mentions, assignments, and commit messages.

As shipped, the package is a vocabulary stub that writes nothing. The handles, triggers and
field routing below are the intended contract (see "What the package is" under Relations).

## How to Work Here

Each bot handle maps to one STC field. When adding a new handler, register it under the correct handle and field — don't mix which handle writes to which field. Trigger logic (mention vs. assignment vs. commit) is shared; field routing is the differentiator.

## The Four Handles

| Handle | STC Field | Records |
|--------|-----------|---------|
| `@stcgoal` | `desired_outcome` | Goals and desired states |
| `@stcissue` | `current_reality` | Current reality and blockers |
| `@stcmastery` | KINSHIP.md patterns | Schema extraction, knowledge patterns |
| `@stckin` | KINSHIP.md relations | Relational accountability records |

## Triggers

- Issue mention: `@stcgoal <text>`
- Issue assignment: assign `@stcgoal` as assignee
- Commit message: include `@stcgoal` in commit body

## Key Decisions

- `HANDLERS.md` documents the handler contract — read before adding a new trigger type
- Bots write to STC ledger, not to arbitrary GitHub state
- `specs/` holds the rispec material for these bots, filled by `build.js` and not shipped

## Key Files

- `src/` — Handler implementations
- `HANDLERS.md` — Handler contract reference
- `specs/` — Related rispecs

## Pitfalls

| Mistake | Fix |
|---------|-----|
| One handle writing to another's STC field | Strict field routing per handle |
| Adding GitHub API calls not in `src/` | Keep GitHub integration in handler modules |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685. Researched 2026-09-25 for the first publish (read-only lane, Claude Opus 5.5).

### What the package is
- A vocabulary stub: `src/index.js` exports `handlers` (four 15-line descriptors), `HANDLE_TYPES`,
  `TRIGGERS`, `version`. No runtime, no dependencies. Created 2026-05-19 (commit `a4b304e2`,
  jgwill/Miadi#304, jgwill/Miadi#166); never published before 2026-09-25, when it went out as
  0.1.0 (it sat at 1.0.0 locally).
- `HANDLERS.md` (not shipped) describes writes to `.coaia/*.jsonl`, `STCGOAL.md`, `KINSHIP.md`
  as if they happen; the package writes nothing. It reads as intent. `HANDLERS.md:88` cites
  jgwill/Miadi#305 as a commit example, an unrelated issue.
- `build.js` fills `specs/` from `llms/` and every top-level `rispecs/*.md` containing "stc"
  (including repo-internal `rispecs/AGENTS.md`). It no longer runs on publish and `specs/` no
  longer ships. `.npmignore` lists `*.md` and `specs/` but does not override `files`.

### Mino (the experiment around it)
- The name dates from 2026-02-01: `scripts/mino-bimaadizi-daa-stc.sh` (jgwill/Miadi#166), a
  recursion-safe keeper giving the four handles one body mapped to the Medicine Wheel
  directions (`rispecs/mino/Mino-Bimaadizi-Daa/README.md`).
- The live seat ran 2026-07-24 (birth, jgwill/Miadi#549, Episode 297) to about 2026-08-16: a
  Claude Code session in tmux `stcbot`, launched from
  `/src/_sessiondata/abd7ba82-f029-4243-93fb-72b7de8537e5/` (constitution `MINO.md`), diary in
  `/home/mia/workspace/.mino/`.
- Path: GitHub webhook → `.github-hooks/stc` → `POST /api/stc/steer` → `lib/stc/steering.ts`
  renders a prompt from `config/stc-steering.json` → typed into the pane. Per mention the seat
  chose self / delegate / human, wrote `stc:triage:<repo>:<seat>:<issue>`
  (`scripts/stc-triage-key.sh`), opened lanes (`scripts/stc-dispatch-work.sh`), kept charts in
  `.mino/coaia/`.
- What failed (jgwill/Miadi#605, Episode 323 audit, 2026-08-13): 264 dispatches and 190 triage
  keys, **0** `:done` receipts; the request never arrived whole (`.github-hooks/lib/stc-subject.sh`
  reads `.comment.body` only, `.github-hooks/stc` cuts at 200 characters); nothing could mark
  work done (`app/api/stc/triage/route.ts` is GET-only); two chart stores could not see each
  other. Also jgwill/Miadi#566 (dispatch on announcement, not completion), #556, #570, #589,
  #606, #607; rotation failures (`ROTATION-DESIGN-260814-…` in the session folder).
- After: swarmclaw (jgwill/Miadi#626) was judged more robust, then also unusable
  (`rispecs/swarm/STATUS.md`); a Pi extension is the next attempt. jgwill/Miadi#302: Mino as a
  runtime/memory proposal.

### The app's own STC code (does not import this package)
- `lib/stc-bot-detector.ts` (jgwill/Miadi#158), `lib/stc/steering.ts`, `lib/stc/chart-manager.ts`,
  `app/api/stc/*`, `.github-hooks/stc`, `scripts/stc-*.sh`, `scripts/mino-*.sh`,
  `config/stc-steering.json`, `config/stc-workspaces.json`, `app/docs/stcbot/`.
  jgwill/Miadi#255: `@stckin` runtime. Specs: `rispecs/stc-steering/SPEC.md`,
  `rispecs/stc-bot-monitoring/STATUS.md`.
