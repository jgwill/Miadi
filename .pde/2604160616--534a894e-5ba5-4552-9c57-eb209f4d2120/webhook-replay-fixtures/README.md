# Webhook Replay Fixtures

Minimal, ETL-shaped payloads for driving `.github-hooks/*` handlers locally without waiting on GitHub round-trips. Each fixture is the **post-ETL** shape the hooks actually receive on stdin (see `lib/github-webhook-etl.ts`), so you can pipe them straight in.

## Quick replay

```bash
# from /a/src/Miadi-18
FIX=.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/webhook-replay-fixtures

# Demilestone leaves issue — expected: detach from M#2 chain, observation into milestone-2 subchart
cat $FIX/demilestoned-real.json | WEBHOOK_EVENT_TYPE=issues ./.github-hooks/milestone_issue_handler
cat $FIX/demilestoned-real.json | WEBHOOK_EVENT_TYPE=issues ./.github-hooks/stc

# New issue joins milestone — expected: attach to chain, observation into subchart, (first issue) miaco trigger
cat $FIX/milestoned-new-issue.json | WEBHOOK_EVENT_TYPE=issues ./.github-hooks/milestone_issue_handler
cat $FIX/milestoned-new-issue.json | WEBHOOK_EVENT_TYPE=issues ./.github-hooks/stc

# Milestone closed — expected: chain.status transitions to 'completed'
cat $FIX/milestone-closed.json | WEBHOOK_EVENT_TYPE=milestone ./.github-hooks/milestone

# ── AA: Adversarial broken-JSON recovery (jgwill/Miadi#239, #241, #245) ──
# MIACO_FORCE_MALFORMED=1 instructs the handler to:
#   1. Create a synthetic PDE directory (mtime >= MIACO_CALL_TS) so the STEP 4b
#      mtime-anchor scan finds a candidate — miaco itself is NOT called (avoids
#      live API calls), but the side-effect (dir creation) is simulated.
#   2. Set CHILD_OUTPUT to a malformed string so UUID extraction fails.
#   3. STEP 4b fires, finds the synthetic dir, and attempts miaco steer into it.
#
# Pass path (steer succeeds and emits a UUID):
#   tail -f /src/logs-webhook-output.log | grep -E '(Steer|STEER|recovery)'
#   expected: "✅ Steer recovery succeeded: recovered UUID=<uuid>"
#
# Fail path (steer also produces no UUID — miaco unavailable or steer fails on synthetic dir):
#   expected: "❌ STEER RECOVERY FAILED" and a structured JSON line in /a/src/logs.miadi.log
#   with label "hook.milestone_issue_handler.steer_recovery.failed"
#   guaranteed NOT silent — child stays synthetic but failure is logged explicitly.
#
# In either case, the steer-recovery BRANCH is now genuinely reached (fixed loop-3
# regression: previously no PDE dir existed → STEER_PDE_UUID="" → branch was dead code).
MIACO_FORCE_MALFORMED=1 WEBHOOK_ACTION=milestoned WEBHOOK_EVENT_TYPE=issues \
  cat $FIX/milestoned-broken-json.json | ./.github-hooks/milestone_issue_handler
```

## Using with jgwill/dummass live state

The fixtures target `jgwill/dummass` and real milestones (#2) / issues (#19, #20) so you can observe effects in the same Redis keys (`pde:milestone:jgwill/dummass:2`) and subchart files (`/src/dummass/.coaia/milestone-2-jgwill-dummass.jsonl`) that live webhooks write to. Adjust `issue.number`, `milestone.number`, or `repository.fullName` to hit different targets — nothing else needs to change.

## What each fixture proves

| File | Drives | Validates |
|---|---|---|
| `demilestoned-real.json` | `issues.demilestoned` | FOLLOW-UP item B (detach decrement) + stc demilestone routing |
| `milestoned-new-issue.json` | `issues.milestoned` | FOLLOW-UP item A (miaco trigger on first real child) + idempotent attach |
| `milestone-closed.json` | `milestone.closed` | FOLLOW-UP item D (status → completed) |
| `milestoned-broken-json.json` | `issues.milestoned` + `MIACO_FORCE_MALFORMED=1` | **AA** — invalid-JSON steer recovery path: first miaco emission malformed → steer fires → recovered UUID visible, or failure is explicit (never silent). |

## Shape notes

- `repository.fullName` is a string (e.g. `"jgwill/dummass"`) — that's the ETL'd shape, not the raw GitHub `repository.full_name`. Hooks read this via `jq -r '.repository.fullName'`.
- Top-level `.milestone` is preserved by the ETL fix in commit `d054ad6` so `issues.demilestoned` can route to the leaving milestone. Older fixtures that only carried `.changes.milestone.from` will still work because the handlers read both.
- `action` is always present at top level.
