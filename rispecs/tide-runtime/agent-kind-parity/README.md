# Agent kind parity in tide's restore

After a reboot, a tmux pane that held Codex, hermes-agent or pi holds the same conversation again, the way a Claude Code pane already does.

**Status:** built on `feat/tide-restore-agent-kinds-261208`, 2026-12-08; not released.
**Issue:** miadisabelle/mightyeagle#46. Kit side: the codex, hermes-agent and pi `miadi-session-observability` plugins and the `miadi-tide` package (jgwill/miadi-orchestration-kit, linked from the PR).
**Episode:** miadi-chronicle://019, ceremony miadi-ceremony://07a125b4-ad86-449d-8a3f-7dd4ea8005de.
**Parent:** `../15-agent-continuity.spec.md` (the restore, and the per-kind rules of 2026-09-28).
**RISE:** 2.5.1.

## Files, in reading order

| file | phase | holds |
|---|---|---|
| `01-reverse-engineer.md` | 1 R | what the restore did with each kind on eury's binding ledger, 2026-12-08 |
| `02-intent.md` | 2 I | the outcome wanted, and what stays out |
| `agent-kind-parity.kin.md` | 2 I | what this came from, relies on, and who holds its decisions |
| `agent-kind-parity.spec.md` | 3 S | the resume rule of each kind, prose another agent can build from |
| `agent-kind-parity.sysdf.json` | 3 S | the system: `pane-agent-restore.smdf.json` (one pane's restore) and `restore-a-codex-pane.sqdf.json` (the reboot scenario) |
| `03-export.md` | 4 E | who takes it up, and where it is recorded |
