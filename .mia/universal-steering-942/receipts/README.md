# Real-session receipts for jgwill/Miadi#942

Each row is one disposable agent on a private tmux server, in a scratch folder, with a private inbox root, on 2026-11-06. Pi, Copilot and Codex got their adapter from its own installer into a temporary home, and started as the factory runner starts them, with nothing typed but the launch line. Claude Code loaded the adapter by `--plugin-dir`. The correction went through the connector's own `steerSession` and was read back with `readSteerDelivery`, both from this branch's build. Reproduce: `tests/steering/live-probe.mjs` in the kit.

Versions: Claude Code 2.1.319, Pi 1.4.0, GitHub Copilot CLI 1.0.107, Codex 0.166.0.

`restart` on Pi and Copilot drops the file after the kill, because those adapters take an envelope within a second, and the connector refuses a dead session, so no connector answer exists for those two. `no_adapter` passes when the connector refuses, nothing is typed and the work carries on untouched.

Each JSON beside this file holds the steer's id, the session id, each state's time and source, and the next actions.

| provider | case | pass | connector answered | delivery read | the agent's work file |
|---|---|---|---|---|---|
| claude | busy | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| claude | idle | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| claude | no_adapter | yes | `unsupported` | `unsupported` | step-1 step-2 step-3 step-4 step-5 step-6 |
| claude | no_next_tool | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| claude | restart | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 PIVOT-942 |
| claude | two | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| codex | busy | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| codex | idle | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| codex | no_adapter | yes | `unsupported` | `unsupported` | step-1 step-2 step-3 step-4 step-5 step-6 |
| codex | no_next_tool | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| codex | restart | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 PIVOT-942 |
| codex | two | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| copilot | busy | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| copilot | idle | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| copilot | no_adapter | yes | `unsupported` | `unsupported` | step-1 step-2 step-3 step-4 step-5 step-6 |
| copilot | no_next_tool | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| copilot | restart | yes | `(file dropped)` | `-` | step-1 PIVOT-942 |
| copilot | two | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| pi | busy | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |
| pi | idle | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| pi | no_adapter | yes | `unsupported` | `unsupported` | step-1 step-2 step-3 step-4 step-5 step-6 |
| pi | no_next_tool | yes | `queued_at_runtime` | `behavior_adjusted` | begun PIVOT-942 |
| pi | restart | yes | `(file dropped)` | `-` | step-1 PIVOT-942 |
| pi | two | yes | `queued_at_runtime` | `behavior_adjusted` | step-1 step-2 PIVOT-942 |

## What these do not show

- A production-connected case: these ran the branch's code, not the deployed connector. That needs the release.
- Pi's real package path on the host: it ran from this worktree's package through `settings.json`, in a temporary agent folder.
- Pi during compaction, and a person's abort while a correction is queued: the conformance suite covers the adapter's side of both on a fake of Pi's API, and no real session has shown them.
- That the factory runner's own launch opens a steerable seat, end to end, with its receipt: unit tests cover the receipt. The production case does it.
