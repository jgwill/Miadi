# Blocker: 60-second recency scan race condition

**Severity:** Medium  
**Status:** Known gap — unblocked in loop 3+  
**Ref:** jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245

---

## Problem

In `.github-hooks/milestone_issue_handler` STEP 4b, when child miaco output lacks a UUID,
the handler scans `$WORKSPACE_PATH/.pde/` for any PDE directory created within the last 60
seconds and steers that session. If two GitHub issue events arrive within 60 seconds of each
other (e.g. rapid bulk milestoning, GitHub retry of a timed-out delivery, or two concurrent
hooks on the same server), the scan can return a directory created by the *other* event's
miaco call. The handler then steers the wrong session, silently corrupting the chain by
resolving the wrong UUID to this issue's synthetic child slot.

**Why it can't be fixed cleanly in this loop:**

The only reliable fix is to correlate the PDE directory with this specific miaco invocation —
either by capturing the PDE ID from miaco's exit state before JSON parsing fails (requires
miaco to emit a machine-readable session line before the body), or by passing a deterministic
`--session-tag` that miaco stamps on the directory (not yet a supported flag as of miaco
0.7.x). Both require upstream miaco changes or a process-substitution approach that would
significantly increase hook complexity and the risk of regression.

---

## Unblock Strategy (loop 3+)

**Option A — miaco `--session-tag` flag (preferred)**  
Propose adding a `--session-tag <value>` flag to `miaco decompose run` and `miaco steer`.
When set, miaco writes the tag into the PDE directory as `.pde/<uuid>/session-tag`.
The hook can then scan for `--session-tag <issue>-<milestone>-<repo>-<timestamp>` and
match with certainty.

**Option B — Parse miaco's first-line session announcement**  
miaco 0.7.x often emits a `📁 Session: <uuid>` or `[pde] created <uuid>` line to stderr
before the body. Capture stderr separately and extract the UUID there before checking stdout
JSON. This does not require any miaco API change, only a `2>/tmp/miaco_stderr` pattern (or
process substitution) in the hook. Feasibility: high if stderr format is stable.

**Option C — Serialize hook execution with flock**  
Wrap the steer-recovery block in `flock -x -w 5 $WORKSPACE_PATH/.pde/.scan.lock` so only
one invocation scans the directory at a time. This makes the race window smaller but does
not eliminate it if two events land more than 60s apart.

**Recommended path:** Implement Option B first (low-risk, no miaco changes), then Option A
when the miaco `--session-tag` proposal is accepted.

---

## Test to verify fix

Once Option A or B is implemented:
```bash
# Trigger two issues into the same milestone within 5 seconds
MIACO_FORCE_MALFORMED=1 \
  cat webhook-replay-fixtures/milestoned-broken-json.json \
  | ./.github-hooks/milestone_issue_handler &
MIACO_FORCE_MALFORMED=1 \
  cat webhook-replay-fixtures/milestoned-broken-json-alt-issue.json \
  | ./.github-hooks/milestone_issue_handler &
wait
# Both log entries must reference distinct STEER_PDE_UUIDs and distinct recovered UUIDs.
```
