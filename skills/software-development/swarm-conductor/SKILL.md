---
name: swarm-conductor
description: Coordinate a multi-pane agent swarm (claude/codex/copilot/pi across herdr+tmux, local and remote hosts) to a sealed, traceable outcome — capture-before-send, per-CLI composer quirks, watchers and drift tripwires, guardrails, limit-continue nudges, and the contract→register→render delegation shape. Use when conducting parallel agent sessions toward one platform result.
---

# Swarm Conductor

Forged from the ep130→ep122 arc (2026-07-15) that shipped @miadi/inquiry-weave,
@miadi/passages, medicine-wheel /api/inquiry-weaves, and forgewright episode
visibility with 5+ concurrent agents. Anchor example: jgwill/Miadi#483.

## Identity first
- Run `herdr pane list`; pin YOUR pane before touching any other. A pane
  replaying your exact output is you (a fork/mirror), not a twin.
- Forks inherit history claiming the parent's identity — the label
  `fork-of-<id>` that mirrors you IS you.

## Checkpoint gate: capture before send
- An unsent prompt in a pane is the user's work. `tmux capture-pane` /
  `herdr pane read` it FIRST; assess; append an addendum naming the desired
  outcome (thin v0, deferred decisions, prior art to cite not re-derive);
  only then submit.

## Per-CLI composer quirks (all verified)
- claude: digit selects dialog option, Enter activates; paste with
  `tmux load-buffer` + `paste-buffer -p` (bracketed, no premature submit).
- codex: first Enter after send-text becomes a newline — send Enter twice.
- copilot: text sent during boot banner is EATEN (wait for the AIC bar,
  re-send); `send-keys Enter` may silently not submit — always verify with
  `herdr wait output <pane> --match "Working|Thinking"`; after two failures
  ask the human to press Enter. Session near 100 AIC used = budget-dead.
- pi: mid-run messages queue as "Steering:"; guardrails land live.

## Watchers, not polling
- Background loops ≤ ~560s (28×20s), exit-code echo (`DIALOG|IDLE|BLOCKED|
  STILL_RUNNING`), re-arm on timeout. Completion re-invokes the conductor.
- Add a DRIFT TRIPWIRE for easily-drifting agents: grep the visible pane for
  forbidden patterns (e.g. `find /a/src`) and exit early to wake the steer.
- Limit-stopped Claude panes park idle at reset — they need an explicit
  `continue` + remaining-steps message. Nothing auto-resumes.

## Guardrails and steers
- Steer with coordinates, not vibes: exact file paths, exact spec filenames,
  repo conventions (numbered vs unnumbered rispecs), "SPEC ONLY there",
  "if inaccessible write locally with a MOVE-TO note".
- Name the reading surface exhaustively when an agent over-explores; forbid
  repo-wide find/grep explicitly.
- Relational accountability: every satellite commit is path-limited (never
  `git add` all; never sweep STC.md/STCISSUE.md/.coaia), carries
  `Ref: <owner/repo>#<anchor>`, and rebases before push.

## The delegation shape that works
- One anchor issue (structural pattern: Context / Desired State / Action
  Steps / Structural Tension / Related) — every commit, spec, and evidence
  comment points at it.
- contract → register → render: producer package owns the record contract;
  medicine-wheel stores/serves it (upsert by id); forgewright renders it.
  Reuse this pipeline; cross-reference sibling specs in all three repos.
- Generation vs carriage seam: packages carry/register/render; narrative or
  inquiry CONTENT stays a human or invoked-LLM act (the mystery boundary,
  enforceable as a test).

## Seal state — the coordinator's exit criterion
- Done means: tested, committed (path-limited, issue-ref'd), pushed,
  published if a package, documented (README + package index row), evidenced
  on the anchor issue. No parked deliverables "awaiting permission" unless
  the human explicitly holds that decision.
- Record environment debts (symlinks, config dodges) on the anchor issue as
  planning notes, not silent hacks.
