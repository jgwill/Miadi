# Returning Tide — Master RISE Spec
<!-- Ref: jgwill/Miadi#1183; jgwill/Miadi#1156; jgwill/miadi-orchestration-kit#180; jgwill/Miadi#691; Episode 586 -->

**Version:** 0.3
**Status:** Phase 1 and Phase 2 items 1 to 3 (standing duties, wake-up messages to the leads only, cold
sessions kept down with a recovery list) built on branches `feat/1183-returning-tide` (ironsilk) and
`feat/180-steering-ledger` (miadi-session-observability 0.1.61). Not yet shipped to gaia. Items 4 to 6
held. Where things are and what is next: `STATUS.md`.
**Issue:** jgwill/Miadi#1183, jgwill/Miadi#1156 (the draft phase), jgwill/miadi-orchestration-kit#180
**Episode:** miadi-chronicle://586 (`2026-12-03-episode-586-returning-tide-the-factory-wakes-where-attention-last-rested`)
**Parent:** `rispecs/tide-runtime/15-agent-continuity.spec.md`
**Date:** 2026-12-03

---

## Core Creative Intent

A person turns the workstation back on and the sessions they were working in are the first ones
back, ready for their next message, in the order they last steered them. The other agents return
behind those, without delaying them. Guillaume, 2026-12-03:

> it’s gonna need to be able to look at what were the sessions that we worked on recently and due the restoration backward on which session was actually steered and Used so that we have the sessions restored and ready to work pretty quick.

## Current Reality (measured 2026-12-03 on gaia, three boots)

Sources: `journalctl --list-boots`, `~/.miadi/navigator/restore/hook-261203-*.log` and
`agents-261203-*.jsonl`, `~/.miadi/navigator/drafts/drafts.json` (metadata only, never the words).

| boot | restore began | drafts typed back | first relaunch | last relaunch |
|---|---|---|---|---|
| 08:44:48 | 08:50:21 | 68 | 09:06:59 | 09:14:48, `t8-cockpit-multi-comptes-minuit` |
| 10:33:08 | 10:38:10 | 80 | 11:00:08 | 11:08:02, `t1-tide-reboot-slow-prep-followup-episode` |
| 13:32:37 | 13:37:46 | 95 | 14:06:59 | 14:15:04, `t3-code-mia-with-ava`, steered last (12:47), 48th of 48 |

Two things held the person's sessions back, and Phase 1 resolves both:

1. **The drafts phase was mostly waiting.** One prompt holds one draft, but the store held up to 7
   open drafts per address. The oldest was typed; each newer one waited the full 30 s of
   `wait_for_prompt` for a prompt the first had filled, then was skipped and stayed open. At 13:32:
   52 such waits, 1,567 s, before any agent started (995 s at 08:44, 1,297 s at 10:33). The pile
   grows each boot: the observer reads the screen tmux-resurrect brings back and opens one more copy
   of the pane's draft, the same words under a new id (one digest four times at one address).
2. **The order was machine activity.** Relaunches were ordered by Claude Code's `updatedAt`
   (`~/.claude/sessions/<pid>.json`), which moves when an agent works alone. The order read none of
   the places that record a person's prompt.

A trap in the signals, found while measuring: Claude Code keeps the restore's own briefings ("You
were cut off …", sent as the first prompt of a relaunch) in `~/.claude/history.jsonl` like typed
prompts. 82 were there. Read naively, the six companions the 10:38 restore had briefed at 11:00
outranked every session Guillaume worked in.

## Desired Outcome

- The first sessions back are the ones a person steered most recently, newest first, before the
  drafts and every other agent.
- The rest return behind them, as before.
- A first-wave session's unsent words in its input box return with it.
- Every step of the restore log says when its session was last steered and where that was read.
- `tide agents restore --dry-run --force` shows the order before anything happens.

## Structural Tension

The restore already brought every agent back, but behind half an hour of waiting and in the order of
machine activity, so the session a person was working in came back last. A person's steering is
recorded at each prompt. Phase 1 makes the restore read it.

## Phase 1 — built (2026-12-03)

| part | where | what it does |
|---|---|---|
| Steering ledger, writer | kit `claude/miadi-session-observability/hooks/claude_hooks/steering_ledger.sh`, plugin 0.1.61 | each UserPromptSubmit appends to `<sessiondata>/data/steering.jsonl`: `at`, `at_ms`, `session_id`, `event: prompt.submit`, `agent`, tmux pane, `cwd`, `user`, `host`, `prompt_chars`. Never the words. |
| Steering ledger, reader | `tide_runtime/steering.py` | the last steer of each session before the tmux server started, from Claude Code's history (its last 8 MB) and the ledger. The later steer wins and its source is named. |
| What is not a steer | `steering.py`, `interrupted.BRIEFING_OPENING` | in the history: every briefing form, a bare `/plan`, a task notification, a cross-session message. In the ledger: the one prompt nearest (±600 s) each `source: "tide-restore"` line. The restore writes that line for every briefing it sends. |
| First wave | `agent_restore.mark_steered`, `steered_first`, `arrange` | the running sessions steered within 24 h before the snapshot, at most 6, the last steered first. Memory room is kept for them, and a first-wave session cut off keeps its briefing. `--first-wave`, `--steered-within-hours`, `MIADI_TIDE_FIRST_WAVE`, `MIADI_TIDE_STEERED_WITHIN_HOURS`. |
| Order of a restore | `agent_restore.restore`, `run_steps` | closures, the first wave, its agents' input-box drafts (a 60 s wait at most; the rest are retried at the end), shell drafts, the briefed sessions, then the rest by activity |
| One draft per prompt | `agent_restore.plan_drafts`, `superseded_typed`, jgwill/Miadi#1156 | the newest draft at an address by `changed_at` is typed, so the person gets back their latest words. The older ones are skipped at once (`SUPERSEDED`) and dismissed once the newest is typed; where it could not be typed they stay open. This is #1156's desired state. |
| Reasons | `RestoreStep.steered_at`, `steer_source`, `wave` | in each JSONL log line and each `--dry-run` line. The console line reads `[first wave, steered 12-03 12:47 via history]`. |

Verified 2026-12-03:

- ironsilk: `tests/test_steering.py` and `tests/test_returning_tide.py`, 20 checks. The whole
  suite: 618 passed, 37 skipped.
- kit: `tests/steering-ledger.sh`, 15 checks. A line the kit hook wrote from a live tmux pane read
  as a steer by `steering.py`, and a `tide-restore` line 5 s before it cancelled it.
- Replay of the 13:32 boot through the new planner, on the live snapshot, steers and drafts:
  - The six sessions steered last relaunch from +0.2 to +1.1 min after the hook. The one steered
    at 12:47 goes first; on the day it came back at +38 min.
  - 50 of 74 drafts are skipped without waiting.
  - All 48 relaunches end by +8.3 min.

## Phase 2 — from the Codex plan of 2026-11-30

The Codex session `261130-Tide-Design-interactive-session-restore` planned a recovery policy that
Phase 1 leaves room for. Its rollout is `~/.codex/sessions/2026/11/30/rollout-…-01a22dc5-f456-72d2-8ce5-c5524de3d0a2.jsonl`;
the sessiondata root holds no capture of it. Items 1 to 3 are built (variants of the plan, said below); the others are proposals, not decisions:

1. **Standing duties — built 2026-12-03.** A duty names a session that holds a function of the
   factory, by its exact session id, never by a similar name or a shared folder. Each holds a key,
   purpose, instruction, accountable person or circle, host, agent, its familiar name (display only),
   enabled, and the history of its rebinds. `tide_runtime/duties.py`, `<state root>/duties.json`
   (0600), `tide agents duty list|add|pause|enable|rebind|remove`. `add` and `rebind` refuse an id
   that no binding line names, so a prefix or a guess is refused.
   - At a restore, a running duty comes back before the first wave and takes none of its places, and
     memory room is kept for it first. A claude duty's first prompt is its instruction, then what the
     restore would have told it anyway (its listeners, its request). The opening "You were cut off
     while holding the standing duty" joins `BRIEFING_OPENING`, so it is stripped from the command line
     at the next restore and never read as a steer.
   - A plan or a question waiting for the person keeps its own briefing: a duty never answers for the
     person.
   - A duty whose session had exited is not started, and the log says why and names `tide agents
     resume`. A duty the snapshot does not name, or with no snapshot at all, is reported, not guessed.
   - `tide agents duty list` shows what the last restore did with each duty.
   - Seeded on gaia: `mail-watch`, session `c06e9b53-88c1-4d0b-bf72-90c3ff273c2c`
     (`f1-t6-mailing-and-prep-atelier-jerry`), accountable not yet named. It came back 35 minutes
     after each of the three boots of 2026-12-03. Replayed on the 13:32 boot it relaunches first,
     its briefing opening with the duty and keeping its two listeners ("Listen for answers to the
     circle's turns"; "Wait for the next mail after uid 328").
   - Verified: `tests/test_duties.py`, 17 checks; the suite, 637 passed, 37 skipped.
   - Not built: recovering a duty from its binding line when no snapshot names it, and a duty held by
     an agent kind tide cannot resume.
2. **Wake-up messages only to the duties and the first wave — built 2026-12-03 evening**, a variant of
   the plan's 60-minute threshold. Guillaume, on the Pro plan, that evening: "we are burning lots of
   tokens just when the sessions are resumed and restarted". The line is drawn by the person's steering,
   not model activity: a duty and the first wave keep their message; every other relaunch is silent and
   costs no turn until a person writes to it (`agent_restore.quiet`). Its message is kept in the log as
   `held` (length only). A plan or question waiting for the person keeps a bare `/plan`, the mode its
   session was in, so a bypass session cannot act on an unanswered plan; that this mode switch starts no
   model turn is believed, not verified. A silent session keeps its cut-off marker, so a later restore
   that wakes it still says what it was doing. `--wake-all` (`MIADI_TIDE_WAKE_ALL`) turns it off.
   The plan's 60-minute measure from model activity is not built.
3. **Cold sessions stay down, and a recovery list — built 2026-12-03 evening.** Guillaume: "Sessions
   that have not been sent any message for about a week would not be restored, but we would have a
   place where the user can restore them with a CLI." A session no one sent a message for `--cold-days`
   (7, `MIADI_TIDE_COLD_DAYS`; 0 turns it off) before the cut is not relaunched (`park_cold`). Any
   message counts, a circle's or a seat's too; a restore's own briefing does not
   (`steering.last_steers(any_message=True)`). A duty and the first wave are never cold; a claude session
   with no message on record is; a kind whose messages tide cannot read (hermes, pi) comes back. The
   relaunch becomes the pane note exited agents already get, in state `parked`, so a later restore keeps
   it, and its launch line is never typed back as a draft. `tide agents recovery list` (read-only, parked
   first, last message, `--json`) and `tide agents recovery open <pane|tmux session|session id>…` or
   `--all` (paced, above the memory floor, only into a pane at a shell) read those notes
   (`tide_runtime/recovery.py`). Since 2026-12-20 a person who opens a parked session brings it back
   (`recovery.open_viewed`, jgwill/Miadi#1319): its pane showed an empty prompt and nothing said an agent
   waited there, and Guillaume read it as a session "not restoring since 7 days". Not built: `show`, `continue`, the Recovery view on `/tide`, the
   oldest-first order and the history of each session.
4. **The steering ledger read and written by others.** The cockpit's sends (`app/api/tide/steer`),
   the Codex and hermes hooks, and `@miadi/hooks-core` `prompt.submit` write the same line, so a
   session of any agent kind can join the first wave (Variation V1). An `origin` field (person,
   cockpit, seat, schedule) would let the order weigh a person's own prompt above a seat's.
   Found 2026-12-03: tide resumes no Codex session (`launchers.RESUME_RULES` holds hermes and pi),
   so a Codex session needs a resume rule before its steering can order anything. Codex keeps its
   own prompt history in `~/.codex/history.jsonl` (`session_id`, `ts`, `text`). The 13:31 snapshot
   held no Codex agent, and the Tide-Design session was brought back by hand at 14:08.
5. **Delivery uncertain.** Record decisions per host, boot and session. When tide stops between a
   send and its record, show "delivery uncertain" instead of sending again.
6. **A restore drill.** Replay a saved snapshot on a separate tmux server (`-L`) and time it, before
   each `miadi-tide` release (Variation V5).

## Creative Advancement Scenario

**Creative Advancement Scenario**: Morning after a reboot
**Desired Outcome**: The session Guillaume answered last is the first one ready.
**Current Reality**: 48 agents ran before the reboot. He steered four of them in the last six hours.
**Natural Progression**: tmux restores. The restore reads the steering ledger and the prompt
history, and relaunches those four first, newest first. It types their input-box words back, then
the drafts, then brings back the rest 10 s apart.
**Resolution**: Within two minutes of tmux restoring, the four sessions are at their prompts. The log
says each came first because of its last steer, and from which record.

## Open

- What counts as a person's steer. Today every prompt counts except a briefing, a notification and
  a cross-session message, so a seat's `tide operator send` and a scheduled prompt
  (jgwill/Miadi#1181) count too. Phase 2 item 4 would tell them apart.
- Whose attention orders the return when two accounts share one host (jgwill/Miadi#1163, #1171).
  Each account restores its own tmux server, and the ledger is read only for the session ids of
  that server's snapshot.
- The first wave's size and window (6, 24 h), measured on one day of gaia. Guillaume holds it.
- The cold window (7 days) parks the episode companions whose circles went quiet: replayed on the
  21:13 boot of 2026-12-03, five of the eight sessions woken that night stay down, all companions
  (episodes 44, 120, 257, 550, 580). A companion whose listener must run is a standing duty.
- The observer opens one more draft from the screen tmux-resurrect restores, a copy of words already
  kept. Phase 1 dismisses every older draft of a pane once its newest is typed, so the pile stops
  growing; whether the observer should not open that copy at all has no issue yet.
