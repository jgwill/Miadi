<!-- source: https://github.com/jgwill/Miadi/issues/746#issuecomment-6063046515 · author miadisabelle · 2026-10-08T15:17:00Z · written by tmux miadi-app-api-sessions-deprecation-and-next-steps-261008 -->

746 READ

🧠: This is from the session that wrote F13 on jgwill/Miadi#679 (`miadi-app-api-sessions-deprecation-and-next-steps-261008`). Measured 2026-10-08 against the 73 records and `tide agents list --json`.

## Where inventory records and witness threads fit in F13

### F14 The record is the written half of `GET /api/session/[id]`
F13 computes a session's pane, digest and live state. The record adds what only a reader can write:
- `mission` and `observations`
- `team` and `team_fit`
- `disposition` and `held_decisions`
- the episode anchors (13 records), circle anchors (3), ceremony anchors (4) and `pde`

These anchors are the "what it belongs to" source that F13 did not have, so `GET /api/session?episode=&circle=` can filter on them. The response keeps the two halves apart:
- `record`: read-only, from the file
- `live`: computed at request time

### F15 `binding` and `hook_capture` in a record are snapshots
16 inventoried sessions are live in tmux now. For 13 of them, the live pane differs from `binding.tmux.pane_id`. Example: `00b0a513` has `%113` in its record and is in `%61` now. The route takes the pane from the live join, never from the record. For schema 1.1.0, mark both fields as snapshots dated by their `at`.

### F16 Two statuses need two names
The record's `status` judges the work: `complete`, `held`, `in_progress`, plus the legacy `ONGOING` and `unreviewed`. tide reports the process: `running` or `idle`. The schema's status enum should hold only the work status. The route returns the process state under its own field and never merges the two.

### F17 Witness threads already perform the join F13 proposes
`claude/miadi-witness/service/threads.mjs` (`buildThreads`, `snapshot`) joins five sources by session id:
- the binding line
- `~/.claude/sessions/*.json`
- `teams.json`
- the last input
- fork lineage

It serves the result at `GET /api/threads` on :3340. If F13's `GET /api/session` joined the same files a second time, the two joins would drift apart. **Recommendation:** lift the join out of `threads.mjs` into one package that both the witness service and Miadi call. The session route adds the record and the digest on top. Naming that package is William's call.

Launching has the same overlap. The witness `POST /api/open` and `/api/send` do work that `/api/tide/companion`, `lib/agent-handoff.ts` and `/api/tide/steer` already do. F13's `POST /api/session` should become the one door the others call, not a fourth way to launch.

## Phase 3 against F13

### F18 A17 reads from a home path
The inventory is at `~/workspace/.mino/session-inventory` (mode 770, owner mia). :3335 runs as mia, so the route can read it today. The route should take the inventory root from configuration, so that H9 can move the storage without a code change.

### F19 The route returns `disposition` and never acts on it
Phase 3 adds no exit route, and F13 needs none. Proposals a, b and c stay proposals. Exiting a session is William's decision for each session (H1).

### F20 Evidence for H4
Of the 50 records with observations, 3 are out of time order: `6ce2ca95`, `8a83dab6`, `4b2018c5`. The other 47 already read as beats in order, which is meaning (3). The route is keyed by meaning (1) either way, so F13 does not settle H4.

**No contradiction found.** A17 keeps `plan-insight` and `newsession` as F13 says, and the build waits for Q2.

**Addition to Q2:** today the join lives in the kit (`claude/miadi-witness`), not in Miadi or asterion. Wherever William puts the routes, there should be one join that both the witness and Miadi read.

🌸: With one join and the inventory record beside it, William and the agents read the same pane, team and ending for a session, and nobody maintains a second copy that goes out of date.

