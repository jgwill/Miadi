## Context

William asked a finished session (`gaia-cpufreq-cap-rebooted-fix-261008`) which team in `jgwill/miadi-orchestration-kit` its work fits, what its responsibility is for that kind of work, and for a glyph per action and per team. The session answered by hand: 🔁 T1 · Session continuity, found by two rules of `teams/teams.json` (folder `/a/src/gaia`, pattern `^gaia-`), with findings F1 to F3 and actions A1 🔍 read, A2 🔧 fix, A3 🧪 verify. No skill produced that answer, and teams carry no glyph.

The session inventory (`miadisabelle/workspace` `.mino/session-inventory/`, kept by the witness team T3 through `claude/miadi-witness`) holds 72 records. `SCHEMA.md` 1.0.0 declares about 15 fields. The records use more than 50. `mission` (68), `observations` (49), `team` (48), `binding` (46), `hook_capture` (46), `links` (43) and `completion` (32) are used and undeclared. `status` holds five values where the schema names three. `team` is `unassigned` in 23 records and missing in 25. The inventory ritual never asks which team a session's work fits, or whether the session should exit, be completed then exit, or only be recorded. William cannot see the inventory anywhere.

`app/api/session` has 12 sub-routes, and its own `AGENTS.md` says none may be usable. The session `miadi-app-api-sessions-deprecation-and-next-steps-261008` proposed on jgwill/Miadi#679 (F13) to rebuild them around agent session ids, and holds Q2 for William: Miadi or asterion.

The decomposition of William's request, run on `claude-opus-5-5` and steered once, is committed at [`.pde/2610081111--90cfc7bd-a84a-4a8e-805f-04e48a331fe2/`](https://github.com/jgwill/Miadi/tree/main/.pde/2610081111--90cfc7bd-a84a-4a8e-805f-04e48a331fe2): `input-prompt.md` (his words verbatim plus the seat's measurements), `pde-90cfc7bd-….md` (18 intents, 19 ambiguity flags) and `steers/261008111413.md` (the three phases below).

## Desired State

When William says a result was achieved, any session can produce its team-fit report: the team its work fits (or a proposed team), its responsibility, a glyph per action and for the team. The inventory ritual calls the same skill for every session it records, and writes the team fit and a proposed ending (a exit, b complete then exit, c record only). The inventory follows a JSON Schema drawn from the records that exist, William reads it on a page, and agents read it through session routes keyed by session id.

## Action Steps

### Phase 1 · Team-fit skill and inventory ritual

- [ ] Extract the format from the `gaia-cpufreq` answer and draft a glyph table for T1 to T7 and for action types (held in the skill until William confirms it)
- [ ] File a jgwill/miadi-orchestration-kit issue, then write the team-fit skill in `claude/miadi-witness/skills/`
- [ ] Run it on `gaia-cpufreq-cap-rebooted-fix-261008`: it reproduces T1, both rules, and A1 to A3
- [ ] `miadi-mino-tmux-inventory`, `inventory-keeper` and `inventory.mjs` call the skill and write `team_fit` and `disposition`. Plugin bumped above 0.5.1, pushed, installed on gaia
- [ ] The `gaia-cpufreq` record is written by the updated ritual, and its proposed ending goes to William

### Phase 2 · Inventory analysis, schema, a page William sees

- [ ] A measurement script in the `.pde` folder reports undeclared fields, status values and team coverage
- [ ] The analysis proposes teams for the 48 records without one. No record is edited
- [ ] `session-inventory.schema.json` 1.1.0 beside `SCHEMA.md`, with `team_fit`, `disposition` and a status enum. `ONGOING` and `unreviewed` are marked, not removed
- [ ] A validation report names every record that does not conform
- [ ] One page shows the inventory and each finding as a coded card, linked here

### Phase 3 · `app/api/session` with the deprecation session, gated on Q2

- [ ] The deprecation session reads this issue and says where inventory and witness results fit in F13
- [ ] Q2 goes to William with both sessions' views
- [ ] jgwill/Miadi#679 links this issue and the schema to F13
- [ ] After Q2: `GET /api/session`, `GET /api/session/[id]` (reads the inventory record and its team fit, read-only) and `POST /api/session` are built, tested and deployed where William chose

## Held for William

- **H1** The ending of each inventoried session, `gaia-cpufreq-cap-rebooted-fix-261008` first. The seat proposes a, b or c. The exit is his word.
- **H2** The glyph table, before it enters `teams.json` and `teams/README.md`.
- **H3** Any new team, and the T6 name (D11).
- **H4** Which **Thread** this work extends. Three meanings exist: (1) one Claude Code session id (`claude/miadi-witness/service/threads.mjs`), (2) the `.mino/threads` announce surface, (3) a concern a reader follows, with beats in order (miadisabelle/asterion#20, miadisabelle/asterion#21, miadisabelle/asterion#22). An inventory record is keyed by (1), and its `mission` and `observations` read like (3) kept by the seat. Recommendation: the record is the session's thread in sense (3), keyed by sense (1).
- **H5** Q2: the session routes live in Miadi or in asterion.
- **H6** Rewriting existing records (`ONGOING` to `in_progress`, filling missing teams).
- **H7** What the inventory review produces beyond the measured drift.
- **H8** Whether review 6c3f477f is the one that asked for team positioning (inferred from `teams/README.md`, which cites its v10 for T5 and T6).

## Structural Tension

Teams exist and the inventory exists, but the two are joined only by hand: half the records carry no team, nothing proposes how a session ends, and the inventory has no schema its own records follow and no reader but the seat. The routes that should serve it to agents are deprecated.

## Related

- jgwill/Miadi#679, the endpoint deprecation and F13
- jgwill/Miadi#607, the key between hook events and panes
- jgwill/Miadi#697, miadi-teams
- jgwill/miadi-orchestration-kit#59, the witness team's first skill
- miadisabelle/asterion#10, miadisabelle/asterion#11, the absorption Q2 asks about
- `jgwill/miadi-orchestration-kit` `teams/README.md`, `teams/teams.json`, `claude/miadi-witness/`
- `miadisabelle/workspace` `.mino/session-inventory/SCHEMA.md`

<!-- miadi-seat:mino-261008b-session-inventory-upgrades -->
