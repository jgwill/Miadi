# CLAUDE.md

This file gives working guidance for agents operating in `/usr/local/src/mightyeagle`.

## Current branch mission

**Primary active line:** `feat/miadi-agent-runtime-250`

This branch is about shaping **Hermes-agent** into the runtime that becomes **Miadi-Agent** inside Miadi.

### Core intent
- starting body: `hermes-agent`
- target service / product identity: `miadi-agent`
- technical runtime boundary: `runtime/hermes-agent`
- architectural bias: **thin Miadi adapter, isolated runtime**
- baseline: capability parity with **Miadi-Code**
- main goal: define and stabilize the runtime boundary, launch contract, and ownership split needed for Hermes-agent to become Miadi-Agent
- orchestration direction: support a provider-neutral contract for tools like `claude-code`, `gemini`, `copilot`, and `ava-pi-coding-agent`
- A2A material exists as **reference / failed prior exploration**, not as assumed working substrate

## Branch-specific architectural guidance

When working on this branch, prefer the direction established in:
- `.hermes/plans/2026-04-25_141152-miadi-runtime-fork-session-brief.md`
- `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md`

### Working decisions for now
1. Keep the runtime boundary at `runtime/hermes-agent` until contracts stabilize.
2. Treat `miadi-agent` as the target identity emerging from that runtime boundary.
3. Prefer **submodule or pinned checkout** over full vendoring/import.
4. Keep Miadi-owned code in a **thin adapter / launcher / config layer**.
5. Focus first on the runtime boundary, launch contract, and execution model.
6. Do **not** assume prior A2A work is production-valid; treat it as exploratory history unless revalidated.
7. Keep orchestration contracts narrow and provider-neutral.
8. Do not rename `runtime/hermes-agent` to `runtime/miadi-agent` until the launch contract and fork policy are stable.

## Responsibility split

### Miadi platform owns
- orchestration entrypoints
- routing and service integration
- issue/spec traceability
- persistence and product concerns
- launch policy and adapter selection

### `runtime/hermes-agent` owns
- runtime bootstrap
- task execution lifecycle
- session continuity
- provider dispatch shim
- logs, traces, and runtime artifacts

### `miadi-orchestration-kit` directionally owns
- reusable orchestration plugins/recipes
- cross-provider workflow composition
- parity rules across supported coding agents
- contribution and maintenance flows around orchestration

## A2A caution

A2A in this repo should currently be read as:
- useful design vocabulary
- historical exploration
- not proven runtime infrastructure

Do not build new work on the assumption that the prior A2A path already worked.
If A2A is reused later, it must be re-specified and revalidated from reality.

## Minimal contracts to preserve

### Launch contract
- task payload
- workspace path
- session/thread context
- config profile
- success/failure/continuation result
- artifact/log locations

### Orchestration contract
- provider identity
- common task envelope
- common lifecycle states
- transcript/artifact layout
- escalation / needs-human path

## Multi-host branch strategy

Use host-local working branches, then consolidate into the canonical branch.

### Host branches
- `gaia` → `feat/miadi-agent-runtime-250-gaia`
- `as` → `feat/miadi-agent-runtime-250-as`
- `eury` → `feat/miadi-agent-runtime-250-eury`

### Canonical integration branch
- `feat/miadi-agent-runtime-250`

### Integration role
The agent on **`as`** is the consolidator:
- fetch all host branches
- review/rebase/merge them into `feat/miadi-agent-runtime-250`
- resolve conflicts there
- push the consolidated branch upstream

This is the preferred strategy because it avoids multiple hosts pushing directly to the same active branch.

## Git discipline for this branch

### Commit discipline
Always reference the related GitHub issue in commits.

Format:
- subject contains `#<number>`
- and/or body contains `Ref: jgwill/Miadi#<number>`

No commit should land without issue traceability.

### Practical sync discipline
On host branches:
1. work on the host-specific branch
2. commit locally with issue reference
3. push that host branch
4. let `as` consolidate into `feat/miadi-agent-runtime-250`

Avoid doing parallel work from multiple hosts directly on `feat/miadi-agent-runtime-250`.

### Fetch config
Normal fetch config should include all branches:

```bash
git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
```

## What to avoid
- do not collapse runtime code into random app folders
- do not full-import upstream runtime unless explicitly decided
- do not let adapter logic become the hidden runtime
- do not rename the runtime boundary too early
- do not treat old broad repo prose as more authoritative than the active rispecs and branch plans

## Current practical reading order

When unsure, read in this order:
1. `CLAUDE.md`
2. `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
3. `rispecs/miadi-code/miadi-agent/SPEC.md`
4. `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
5. `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` *(historical / cautionary, not assumed working)*

## Short status

This repo contains old material. For this branch, treat the **runtime rispecs + branch plans** as the active source of truth.