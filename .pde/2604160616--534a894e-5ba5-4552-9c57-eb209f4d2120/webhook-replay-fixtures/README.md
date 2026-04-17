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
```

## Using with jgwill/dummass live state

The fixtures target `jgwill/dummass` and real milestones (#2) / issues (#19, #20) so you can observe effects in the same Redis keys (`pde:milestone:jgwill/dummass:2`) and subchart files (`/src/dummass/.coaia/milestone-2-jgwill-dummass.jsonl`) that live webhooks write to. Adjust `issue.number`, `milestone.number`, or `repository.fullName` to hit different targets — nothing else needs to change.

## What each fixture proves

| File | Drives | Validates |
|---|---|---|
| `demilestoned-real.json` | `issues.demilestoned` | FOLLOW-UP item B (detach decrement) + stc demilestone routing |
| `milestoned-new-issue.json` | `issues.milestoned` | FOLLOW-UP item A (miaco trigger on first real child) + idempotent attach |
| `milestone-closed.json` | `milestone.closed` | FOLLOW-UP item D (status → completed) |

## Shape notes

- `repository.fullName` is a string (e.g. `"jgwill/dummass"`) — that's the ETL'd shape, not the raw GitHub `repository.full_name`. Hooks read this via `jq -r '.repository.fullName'`.
- Top-level `.milestone` is preserved by the ETL fix in commit `d054ad6` so `issues.demilestoned` can route to the leaving milestone. Older fixtures that only carried `.changes.milestone.from` will still work because the handlers read both.
- `action` is always present at top level.
