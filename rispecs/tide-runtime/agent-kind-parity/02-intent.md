# 02 · Intent

## Desired outcome

A person on a Miadi host works with Claude Code, Codex, hermes-agent and pi in tmux panes. After a reboot or a crash, each pane that held one of them holds the same conversation again, started by the resume command of its kind, with the flags that loaded its model and tools. William, 2026-12-08: tide-runtime "will be capable to restore agent type: codex, hermes-agent and pi-coding".

## Current reality

Claude Code, pi and hermes started through `bin/hermes` come back. Codex does not: no rule. hermes started through its 2026-12 launcher stub does not: the rule cannot find the program.

## Structural tension

The capture plugins of these kinds already record which session each pane held, and the restore turned only some of those records back into a running conversation.

## What stays out

- The interrupted-work briefing (`interrupted.py`) reads Claude Code transcripts. A codex, hermes or pi session comes back without being told what it was doing. Named in the spec's Open.
- Kinds with no rule (gemini, copilot) stay skipped.
- No new binding fields: the rules work from the lines the plugins write today.
