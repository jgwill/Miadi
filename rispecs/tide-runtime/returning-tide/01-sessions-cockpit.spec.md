# Sessions cockpit — Returning Tide, Phase 2

<!-- Ref: jgwill/Miadi#1190; jgwill/Miadi#1183; Episode 588 (miadi-chronicle://588) -->

**Version:** 0.1 (2026-12-04)
**Status:** partly built (2026-12-04). `/tide?view=sessions` lists every place an agent ran on the account, finds one by a word, and restores it (K1) from the plan the person sees, one or several in a row (`lib/tide-sessions.ts`, `GET /api/tide/sessions`, `components/tide/sessions-card.tsx`). It reads the binding line, not tide's snapshot, because a snapshot taken after the cut no longer names the agents that were cut. Not built: K2 to K7, V1, the filters of V2 other than state and "tmux open", and the decision model, which runs on gaia and is not used by `/tide` yet.
**Drawings:** `returning-tide-place.dmdf.json` (decision model, smcraft rispec 85, version 0.2.0) and its drawing `returning-tide-place.dmd.mmd`. The ERD of the data below (M1–M8) and the sequence of one boot (E7 → E8 → E9 → E1) are not drawn yet: they are the first work of the Return.
**Interface:** `01-sessions-cockpit-mockup.html` beside this file. Open it from a clone in any browser: it is the Sessions tab, interactive, with its own script. Without scripts it shows its first state.
**Proposal:** the walk-through and the Sessions tab, revision 3, attached to jgwill/Miadi#1190 as issue artifacts, and on claude.ai: walk-through https://claude.ai/artifact/FFVWXmHB1PAk1JBVzk8zhb, canvas https://claude.ai/artifact/Ty2J8JgrbCGXkQPRophkSm.
**Parent:** `SPEC.md` (Phase 1, built and shipped as ironsilk 0.9.96 and miadi-tide 0.1.49 on 2026-12-04).

## Core Creative Intent

An administrator opens the cockpit after gaia comes back and sees every session that could come back, on every account they may see. They filter by when a session opened and when it last received a message, see where the decision model placed each one and why, and restore, suspend, pin or close it. Every place is a decision with its rule, and every act of the administrator is a ruling written beside it.

Guillaume, 2026-12-04: "all administrators, they see every session that could be restored. They're capable of filtering into when they were opened, when they received their last message … we should have lots of control on it … please create a decision model diagram to base your work."

## Desired Outcome

1. A Sessions tab in `/tide` (beside Panes, Drafts and New session) lists every restorable session (V3), with views and filters (V2), an inspector (V4), selection (V5), the boot policy (V1) and the event feed (V6).
2. Where a session goes after a boot is the outcome `place` of `ReturningTidePlace`, and whether it receives a message is its outcome `wake`. The inspector shows the rule that held and Jev's four readings.
3. The boot policy is the model's input `mode`: `steered_first` (O1, Phase 1 as shipped), `duties_only` (O2), `proposed_plan` (O3, recommended). Under O3 the plan waits for an administrator by default (D10, revised).
4. Suspending a session stops its agent and keeps its pane with its resume note (O11). Nothing is closed in the first release. Closing a session whose work is done is only ever offered, by the outcome `offer_close`.
5. Each act of an administrator is a ruling in the model's ledger, naming its actor. After twenty rulings the bar `yes_at` is calibrated from them.

## Current Reality (2026-12-04, gaia)

- Phase 1 decides with fixed rules in `runtime/tide-runtime/tide_runtime/agent_restore.py`. The 21:13 boot of 2026-12-03 replayed: 24 relaunched, 25 kept down, 2 wake-up messages (`STATUS.md`).
- The sessions kept down are visible only through `tide agents recovery list`. `/tide` shows running panes only (`app/tide/page.tsx`).
- The facts the model needs are written today by six writers: the binding line (`terminal_bindings.jsonl`), the steering line (`steering.jsonl`), working markers (`~/.local/state/miadi/working/`), duties (`~/.miadi/navigator/duties.json`), restore logs (`~/.miadi/navigator/restore/agents-*.jsonl`) and the session inventory.
- `ReturningTidePlace` 0.2.0 ran with Jev on six real sessions and was replayed under the three modes. Under O1 it reproduces Phase 1 for all six. Under O3, 2 of the 6 are in the plan. Runs: Episode 588, `runs-261204/`.

## Structural Tension

The restore already decides who comes back, but it decides with rules nobody sees, and a person can only answer it from a terminal. The cockpit puts each decision, its rule and its evidence in front of an administrator, who can rule on it.

## The decision model

`returning-tide-place.dmdf.json`, beside this file. Inputs: `session`, `last_turn`, `situation` (text), `mode`, `pin` (string), `duty` (boolean), `steered_hours`, `steered_rank`, `silent_days` (number). Jev answers four questions in one request per session: `waits_on_person`, `finished`, `listener`, `in_focus`. The table `place` (12 rules, first that holds) gives `duty`, `first_wave`, `in_plan`, `relaunched_quiet`, `kept_down`, `waits` or `offer_close`. The table `wake` (4 rules) gives `briefing`, `leave_question` or `none`. Without Jev's answers a session waits and no message is typed. A person's `ruling` is the model's last decision. Ledger: `~/.miadi/decisions/returning-tide-place.jsonl`.

The copy gaia runs is `jgwill/gaia` `weaverbird/models/returning-tide-place.dmdf.json`, with the runner `weaverbird/run.mjs`. Both copies carry the same sha256 at 0.2.0. A change is made here first.

## Data (M)

| code | record | written by |
|---|---|---|
| M1 | Session: id, account, host, agent, tmux name, episode, team, opened_at, last_message_at, last_steer_at, place, place_reason, decision_id | the read model, from M2–M8 |
| M2 | Binding: the binding line | SessionStart hook |
| M3 | Prompt: the steering line, briefings marked | UserPromptSubmit hook, tide restore |
| M4 | Boot and restore step | tide planner and executor |
| M5 | Duty | `tide agents duty` |
| M6 | Suspension: what was captured and verified, the resume note | tide executor |
| M7 | Command: requested, by whom, status | the cockpit, tide executor |
| M8 | Policy: mode and settings per host | the cockpit (K5) |

The read model lives in the tide daemon, in SQLite, fed by tailing the six writers (D11, O4). It works before the network is up, and it computes the model's six facts for each session.

## Events (E) and commands (K)

Existing: E1 `session.bound`, E2 `prompt.submit`, E3 `briefing.sent`, E4 `turn.started`/`turn.done`, E5 `session.ended`, E6 `tmux.saved`, E7 `host.boot`, E8 `restore.planned`, E9 `restore.step`, E10 `session.parked`. New: E11 `command.requested`, E12 `command.result`, E13 `session.suspended`, E14 `pin.changed`/`duty.changed`, E15 `policy.changed`, E16 `session.cooled`. The cockpit receives them by server-sent events (D12, O8).

| code | command | refused when | emits |
|---|---|---|---|
| K1 | restore(session) | the reader may not act on that account (jgwill/Miadi#1165), or it is running | E12, E9, then E1 |
| K2 | suspend(session) | the session is mid-turn (E4) unless forced | E12, E13 |
| K3 | pin(session, always \| never \| none) | no right on that account | E14 |
| K4 | duty(session, add \| remove, accountable) | no right on that account | E14 |
| K5 | set-policy(host, settings) | the reader is not an administrator of the host (D16) | E15 |
| K6 | run-plan(boot) | the plan already ran | E12, then one E9 per session |
| K7 | preview-restore(host) | never: it changes nothing | a plan replayed from the model, not stored |

Every command carries an idempotency key. K1–K4 and K6 write a ruling on the session's decision.

## Screens (V)

V1 the boot policy and the next restore (mode, first wave, steered window, cold days, run the plan by itself: never by default, preview K7, run K6). V2 views and filters (last message: any, 24 h, 7 days, older; opened: any, this week, 30 days, older; account; agent). V3 the sessions table, with the model's place. V4 the inspector: the decision, its rule and Jev's readings, the session's events, pins, Restore, Make duty. V5 selection and bulk restore or suspend. V6 events and commands. A timeline of opened and last message is V3's second view in the same release (D14). No flashing or animation anywhere: a medical rule for its main reader.

## Creative Advancement Scenario

Gaia powers off at 16:28. At boot (E7) tide plans under O3 (E8): the mail watch comes back as a duty, and Episode 587's companion and the canvas session are placed in the plan by rule 8. Guillaume opens the Sessions tab on his phone, sees the two names with their rule, and taps Run the plan (K6). Both come back (E9, E1), and the companion receives a briefing because Jev read it as a listener. He pins the companion to "always" (K3), and the next boot brings it back without asking.

## Open

- D13 suspend spends tokens on capture and resume: Guillaume holds it (Jev, revision 3: 0.76).
- D15 every host, not only gaia (O17), touches other hosts' setups (0.66).
- D16 who is an administrator. Recommended: a named list per host (O19).
- D10 whether the plan ever runs by itself (Jev reads the recommendation at 0.41).
- F7 companions read as listeners stay down when nobody steered them for days. Phase 1's open item on companions, now with a lever: a pin, or a rule on `listener`.
