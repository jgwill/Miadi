# Loop 2 Implementation Notes — AA Invalid-JSON Recovery

**Date:** 2026-04-20  
**Issues:** `jgwill/Miadi#239`, `jgwill/Miadi#241`, `jgwill/Miadi#245`  
**Phase:** IMPLEMENT loop 2

---

## Files Changed

### 1. `.github-hooks/milestone_issue_handler`

**What changed:** STEP 4 child-decomposition block.

Added two capabilities:

**Test hook (`MIACO_FORCE_MALFORMED=1`):**  
When this env var is set, the handler injects a malformed-JSON string as the `CHILD_OUTPUT` instead of calling miaco. This exercises the steer-recovery path in CI/local replay without a live model call.

**Steer recovery (STEP 4b):**  
When `CHILD_UUID` is still empty after both JSON-parse and regex extraction, the handler:
1. Scans `$WORKSPACE_PATH/.pde/` for the most recently created directory (< 60s old) whose name contains a UUID.
2. If found, calls `miaco steer --pde <uuid> -p "..." --engine codex -w <workdir> --json`.
3. Applies the same two-pass UUID extraction to steer output.
4. If steer yields a UUID → resolves child normally via `resolve-child` API.
5. If steer fails → writes **explicit** ❌ lines to both `WEBHOOK_OUTPUT_FILE` and structured JSON to `LOG_FILE`. Includes the manual repair command in the output. **No silent drop.**

**Known constraint:** The steer block is inside the `$ATTACH_NEW_CHILD = true && $ROOT_IS_SYNTHETIC = false` guard. This is intentional — cannot thread `--parent` on a synthetic root, so steer recovery only fires when there is a real parent PDE. If root is still synthetic when child arrives, the pre-existing guard fires and that failure path is logged separately.

### 2. `app/api/pde/milestone-chain/route.ts`

**What changed:** Added `retry-child-decomposition` action.

- Validates chain exists in Redis.
- If `workdir` is missing or `childPdeId` is synthetic: returns `retryDeferred: true` with the exact steer/decompose command to run manually.
- If `workdir` + real UUID provided: executes `miaco steer` via `child_process.execSync` (60s timeout), extracts UUID from output, calls `resolveChildPde` on success.
- All exec errors traced via `trace()`.

### 3. `webhook-replay-fixtures/milestoned-broken-json.json`

New adversarial fixture targeting issue #21 on `jgwill/dummass` milestone #2.

### 4. `webhook-replay-fixtures/README.md`

Updated with AA replay command and fixture table row.

---

## Replay Validation

**Pass path** (requires real root PDE):
```bash
WEBHOOK_ACTION=milestoned WEBHOOK_EVENT_TYPE=issues MIACO_FORCE_MALFORMED=1 \
  cat $FIX/milestoned-broken-json.json | ./.github-hooks/milestone_issue_handler
# Expected: "✅ Steer recovery succeeded: recovered UUID=..."
# OR: "❌ STEER RECOVERY FAILED ... steerCandidate:<uuid>" (explicit, not silent)
```

**Fail path** (same command, steer also returns no UUID):  
Produces structured log entry with label `hook.milestone_issue_handler.steer_recovery.failed` in `/a/src/logs.miadi.log`. Never silent.

**Test env constraint:** The test environment has a synthetic root (`milestone-root-jgwill-dummass-2`), so the decomp block is skipped by the pre-existing root-synthetic guard. To fully exercise steer recovery, run after a `reset-root` call that installs a real miaco UUID.

---

## Known Gaps for Loop 3+

1. **Route exec requires miaco in PATH** — the `retry-child-decomposition` route action calls `miaco` via `execSync`. If the Next.js process PATH doesn't include the nvm-managed miaco bin, this will fail. A future loop should add the same `resolve_miaco_bin` discovery logic (bash subshell or env injection) to the route.

2. **Steer recovery time window is 60s** — if the webhook delivery is delayed (GitHub retries), the 60s window may miss the PDE dir. Could be extended to 5min or driven by a timestamp in the chain state.

3. **`MilestoneChainStatus` type does not include a `steer-failed` state** — failures are currently signaled via log only, not via chain status. A future loop could add `steer-failed` to the union type and update `update-status` call accordingly.

4. **`retry-child-decomposition` Neon shadow** — the route action does not mirror the resolved child to Neon after exec. Add `shadow("resolveChild", neon.resolveChild(...))` in a future loop.
