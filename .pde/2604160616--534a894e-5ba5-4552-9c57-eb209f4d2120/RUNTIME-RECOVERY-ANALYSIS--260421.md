# Runtime Recovery Analysis — 2026-04-21

**Session:** `534a894e-5ba5-4552-9c57-eb209f4d2120`  
**Issues:** `jgwill/Miadi#239`, `jgwill/Miadi#241`, `jgwill/Miadi#245`  
**Branch / HEAD:** `v0/jgwill-0e639099` @ `672ab84`

## Failure map

### F1 — `spawn codex ENOENT` (critical)

**Where:** `.github-hooks/milestone_issue_handler` during root decomposition and steer recovery.

**Why it is happening:**
1. `codex` is not a registered engine in `miadi-code/src/engines/runner.ts`.
2. The webhook server process does not inherit the nvm-managed PATH, so even valid engine binaries are invisible unless resolved explicitly.

### F2 — `spawn copilot ENOENT` (critical)

**Where:** `miadi-code/src/engines/runner.ts` via the fallback engine path.

**Why it is happening:**
1. `DEFAULT_CONFIG` still uses bare binary names such as `copilot`.
2. The Next.js webhook runtime cannot find those binaries from its current PATH.

### F3 — `refs/heads/v0/jgwill-c67c1984` missing (moderate)

**Where:** repo update / resume automation.

**Why it is happening:**
1. The ref does not exist on `origin`.
2. Something in the automation is still pointing at a dead or mistyped `v0/` branch.

### F4 — loop ledger drift (low)

`loop-state.md` still presents Loop 6 as pending even though the branch head moved to `672ab84`. This is orientation debt for the next wave, not the runtime outage itself.

## Urgent plan

### 1. Recover engine bootstrap first

Fix the engine-launch path so the milestone handler can invoke a real engine from the webhook server context.

Recommended direction:
- stop using `--engine codex` until the engine is actually supported end-to-end
- resolve engine binaries explicitly for the server runtime instead of relying on PATH
- make the hook and the runtime share the same resolution strategy

### 2. Fix config-level binary defaults

Patch the runtime config so `copilot` / `claude` are not assumed to be discoverable by bare name in daemonized contexts.

### 3. Triage the dead `v0/jgwill-c67c1984` ref

Find every remaining reference to that branch and either replace it with the live target or remove it.

### 4. Repair the loop ledger after the outage path is understood

Update `loop-state.md` only after the urgent runtime slice is under control, so the next agents inherit an accurate state.

## Recommended agent wave

1. **engine-path-fixer** — implement runtime engine resolution and remove `codex` dependence from the failing hook path.
2. **engine-reviewer** — review the recovery diff for correctness and operator-visible failure behavior.
3. **engine-validator** — replay the milestone path and confirm the webhook server can actually spawn the chosen engine.
4. **branch-ref-triager** — locate and map every remaining `v0/jgwill-c67c1984` reference.
5. **ledger-updater** — repair `loop-state.md` once the urgent runtime slice is no longer ambiguous.

## Commit discipline

This analysis artifact is safe to commit independently as PDE-local steering.

**Commit refs:** `Ref: jgwill/Miadi#239`

## Immediate next mission

Restore engine launch reliability in the webhook server context before any more milestone-created orchestration is trusted.
