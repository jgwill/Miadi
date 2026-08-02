# Eury operator feedback — Tide / IronSilk 0.9.32

**Observed:** 2026-07-27  
**Host:** eury  
**Fork target:** `miadisabelle/mightyeagle`  
**Source:** `/usr/local/src/mightyeagle/runtime/tide-runtime`  
**Installed distribution:** `ironsilk==0.9.32`

## Desired outcome

Tide should be the reliable know-before-entering surface for the operator’s real multiplexer field: tmux **and** Herdr, with enough identity, lifecycle, and resource context to decide whether to observe, resume, checkpoint, or ceremonially retire a lane.

## Current reality (live evidence)

### Healthy

- `tide doctor --release-target 0.9.32` passes after `tide service install --now`.
- User service is enabled/running; daemon socket responds.
- Source seam tests pass: `36 passed` across `test_herdr.py`, `test_herdr_steer.py`, `test_terminal_inventory.py`, and `test_service.py`.
- `tide operator checkpoint --write` creates Markdown + JSON receipts.

### Not acceptable yet

1. **Operator inventory is tmux-only while Herdr is the larger field.**
   - `tide operator terminals --format json`: 8 tmux sessions.
   - `herdr workspace list`: 18 workspaces, 53 tabs, 79 panes.
   - `herdr agent list`: 21 detected agents (10 idle, 10 unknown, 1 blocked).
   - Tide 0.9.32 contains a Herdr observer seam for Studio, but the operator checkpoint does not unite the two inventories.

2. **Checkpoint identity is too weak for housekeeping.**
   - Every captured tmux target has `domain: unknown`, `domain_confidence: 0`, `last_seen: never`.
   - The resulting checkpoint cannot distinguish active narrative work from abandoned/expensive sessions.

3. **No cost/lifecycle signal.**
   - Live snapshot: approximately 33 Claude processes using 8.4 GiB RSS, Herdr processes 127 MiB, MCP-related processes 1.3 GiB (classification is approximate).
   - Tide gives no age, RSS, child-MCP count, agent status, waiting-for-human state, or retirement proposal.

4. **CLI discoverability mismatch.**
   - `tide context show` fails: `unexpected extra argument (show)`.
   - Actual command is `tide context [--format ...]`.
   - Add a `show` alias or ensure all operator docs/skills use the real grammar.

5. **Service onboarding is split from readiness.**
   - `doctor` returned `READY` while service and daemon were both warnings/unavailable.
   - This is truthful for CLI-only readiness, but not for standing operator-awareness readiness. Report separate readiness classes: `cli_ready` and `observer_daemon_ready`.

## Proposed first fork contribution

A read-only `tide operator field --format json` (name provisional) that merges:

- tmux terminal inventory;
- Herdr workspace/tab/pane/agent inventory;
- process age + RSS + child MCP count;
- lifecycle classification: `active`, `idle`, `blocked`, `unknown`, `shell-only`;
- a **proposal only** field for housekeeping (`observe`, `checkpoint`, `candidate-for-closure`)—never automatic closure.

Then have `operator checkpoint --write` embed this merged field and produce a human-reviewable retirement list. Closing a pane remains a consented controller action.

## Acceptance sketch

- Herdr running + tmux running → one joined inventory with stable IDs and source labels.
- Herdr absent → degrade to tmux without failure.
- No process mutation from inventory/checkpoint commands.
- Agent status and process cost are real live values or explicitly `unknown`.
- Tests cover duplicate shell/agent representations so totals are not double-counted.
- `doctor` distinguishes CLI readiness from daemon/operator-field readiness.

## Provenance

- Fork migration session: Herdr workspace `nairobi-setup`, pane `wH:p1`, Claude session `a588f51e-c7be-4f78-a97d-04ab04feb32a` (idle after consolidating the fork seed).
- Reflog: `fork/main` fetched 2026-07-27 13:37:28; local `mightyeagle` reset to fork seed at 13:37:57.
- Current Git: `mightyeagle` tracks `fork/main`; `origin` remains `jgwill/Miadi` upstream.
