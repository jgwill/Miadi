## Desired outcome

Create one **read-only operator field** for MightyEagle that joins Tide/IronSilk, Herdr, tmux, and the installed `miadi` Hermes plugin so William can see the living production-story field before steering or housekeeping it.

This serves the production purpose held in Episode 294’s SOUTH practice, **“At the Fire: The Platform Learns to Dance”**: developers and agents attend the fire, understand what is active/idle/blocked/expensive, preserve narrative continuity, and retire nothing without consent.

## Current reality (Eury, 2026-07-27)

IronSilk itself can be made healthy:

- upgraded `ironsilk` 0.9.31 → **0.9.32**;
- `tide service install --now` succeeded;
- `tide doctor --release-target 0.9.32` is fully green;
- source tests: **36 passed** (`test_herdr`, `test_herdr_steer`, `test_terminal_inventory`, `test_service`).

But the operator view is fragmented:

- `tide operator terminals`: **8 tmux sessions** only;
- Herdr: **18 workspaces / 53 tabs / 79 panes**;
- Herdr agents: **21** (10 idle, 10 unknown, 1 blocked);
- approximate live process snapshot: 33 Claude processes / 8.4 GiB RSS, Herdr 127 MiB, MCP-related 1.3 GiB;
- Tide checkpoint reports every tmux target as `domain: unknown`, `last_seen: never`;
- `tide context show` fails although this grammar appears in operator habits (`tide context` is the actual command).

The installed Hermes plugin is **not a Tide integration today**. `runtime/hermes-plugins/miadi` provides conductor/API/episode/Yaupon/Herdr-route tools, but no operator-field inventory or housekeeping proposal tool. The plugin is nevertheless the right authenticated edge for exposing this capability to MightyEagle without adding a new core Hermes tool.

## Proposed first contribution

### Runtime

Add a read-only merged inventory, provisional CLI:

```bash
tide operator field --format json
```

It should unite:

- tmux sessions/panes;
- Herdr workspaces/tabs/panes/agent status;
- process age, RSS, and child MCP count;
- lifecycle state: `active | idle | blocked | unknown | shell-only`;
- narrative identity when available: episode, cwd, branch, agent session;
- proposal-only housekeeping state: `observe | checkpoint | candidate-for-closure`.

No automatic session closure.

### Hermes plugin edge

Extend `runtime/hermes-plugins/miadi` with a read-only tool such as:

```text
miadi_operator_field
```

The plugin should call/import the IronSilk operator field, return a bounded summary + evidence paths, and remain available only in the appropriate authenticated/read-only toolset. A future write/controller tool is separate and consent-gated.

### Chronicle / production-story receipt

Allow the operator to write a checkpoint receipt into a named Chronicle/session folder so the day’s technical contribution can become film/story material rather than disappearing as process administration.

## Film-demonstration acceptance story

**Title:** At the Fire: The Platform Learns to Dance

1. **Arrival / Listening to the Field** — Tide shows the joined tmux/Herdr field without mutation.
2. William and a platform developer review active, idle, blocked, and costly relations.
3. A candidate session is checkpointed; its narrative identity and resumption path are visible.
4. Closure remains a human consent gate.
5. **Dance / Return with the Contribution** — the merged field and one consented housekeeping motion become a visual/narrative sequence in the production story.

The two musical segments are structural film movements, not background decoration.

## Acceptance criteria

- Herdr present + tmux present → one joined inventory with source-labelled stable IDs.
- Herdr absent → graceful tmux-only result.
- Read path performs no process/session mutation.
- Cost/status values are live or explicitly `unknown`; no fabricated inference.
- Duplicate shell/agent representations are not double-counted.
- Checkpoint includes episode/cwd/branch/resume evidence when available.
- Plugin tool is service-gated and does not enlarge Hermes core.
- Tests cover status joins, Herdr absence, duplicate identities, and bounded output.
- CLI supports `tide context show` as an alias or docs remove the invalid grammar.
- `doctor` distinguishes `cli_ready` from `observer_daemon_ready`.

## Evidence

- Detailed host receipt: `runtime/tide-runtime/OPERATOR-FEEDBACK-EURY-2026-07-27.md`
- Relevant source: `runtime/tide-runtime/tide_runtime/herdr.py`, `terminal_inventory.py`, `terminal_checkpoint.py`
- Plugin edge: `runtime/hermes-plugins/miadi`
- Chronicle intention: Episode 294 SOUTH practice (lineage of ep083; related film ground ep103)
- Fork migration/session: Herdr `nairobi-setup`, pane `wH:p1`, Claude session `a588f51e-c7be-4f78-a97d-04ab04feb32a`
