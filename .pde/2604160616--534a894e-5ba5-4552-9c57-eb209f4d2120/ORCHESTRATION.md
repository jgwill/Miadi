# Orchestration Instructions — How to Test, Revise, Ship

> **Read this first.** This is the agent's operating manual for the FOLLOW-UP section of `pde-534a894e-5ba5-4552-9c57-eb209f4d2120.md`. Follow the loop below for *every* item (A–F). Do not skip validation.

## Environment contract

| Thing | Where | Why it matters |
|---|---|---|
| Miadi app | `pnpm dev` running on `http://localhost:3335` | All handlers curl this URL. If dev isn't up, nothing works. |
| Webhook target | `/api/workflow/webhook` routes to `.github-hooks/*` | Edits to hook scripts are picked up on next invocation, no rebuild needed. |
| Next.js hot-reload | `lib/**`, `app/**` | TS edits require the dev server to recompile — first request after an edit is slow. |
| Live test repo | `jgwill/dummass` | Real GitHub webhooks flow here. Milestone #2 is the active fixture. |
| Local workspace mirror | `/src/dummass/` | Where `.coaia/*.jsonl` charts + `.pde/*` trees land. |
| Redis state | Upstash keyed by `pde:milestone:{owner}/{repo}:{N}` | Hot path; ground truth for `childCount` + `status`. |
| Ignition commit | `d054ad6f19ede4085a0fbef23a6926ddd32ec134` | Your baseline — every edit starts from this state. |

## The loop (run this for each FOLLOW-UP item)

```
┌──────────────────────────────────────────────────────────────┐
│  1. SET BASELINE   — git status clean, `pnpm dev` up,        │
│                      chmod +x .github-hooks/* (v0 resets     │
│                      perms and silently breaks webhooks)     │
│  2. CAPTURE STATE  — Redis chain snapshot + chart files      │
│                      (see "State capture" below)             │
│  3. EDIT           — one handler/lib file per commit         │
│  4. REPLAY         — fire the matching fixture (see table)   │
│                      OR trigger via `gh api` for live path   │
│  5. ORACLE         — run the pass/fail block from            │
│                      validation-checklist "Test-Pass B       │
│                      Acceptance Oracle" section              │
│  6. DIAGNOSE       — on FAIL, tail the dev log + webhook-    │
│                      out log, then GOTO 3                    │
│  7. COMMIT         — `git add <edited files only>` +         │
│                      `git commit -m "... #239 Ref:           │
│                      jgwill/Miadi#241"`                      │
│  8. MARK DONE      — edit the FOLLOW-UP section of the       │
│                      parent .md: change `⏳` to `✅` with     │
│                      commit SHA                               │
└──────────────────────────────────────────────────────────────┘
```

## Item-to-fixture map

| FOLLOW-UP item | File to edit | Fixture to replay | Oracle block |
|---|---|---|---|
| A. miaco trigger placement | `.github-hooks/milestone_issue_handler` | `milestoned-new-issue.json` | A |
| B. detach on demilestone | `.github-hooks/milestone_issue_handler` + `lib/pde-redis.ts` (detachChildPde) | `demilestoned-real.json` | B |
| C. observation dedup | `.github-hooks/stc` | `milestoned-new-issue.json` | C |
| D. lifecycle transitions | `.github-hooks/milestone` | `milestone-closed.json` | D |
| E. continuation pointer | `.github-hooks/milestone_issue_handler` | `milestoned-new-issue.json` + `gh issue view` | E |
| F. count/set reconciliation | `lib/pde-redis.ts` | any fixture | F |

The three fixture JSON files live in `webhook-replay-fixtures/`. See that folder's `README.md` for the exact replay commands.

## State capture (use before and after every change)

```bash
# Snapshot Redis chain
snap() {
  local M=$1
  curl -sX POST http://localhost:3335/api/pde/milestone-chain \
    -H 'Content-Type: application/json' \
    -d "{\"action\":\"list-children\",\"repository\":\"jgwill/dummass\",\"milestoneNumber\":$M}" \
    | jq '{childCount: .chain.childCount, status: .chain.status, rootPdeId: .chain.rootPdeId, children: .children}'
}

# Snapshot chart tail (last 3 observations on current_reality)
chart_tail() {
  local M=$1
  jq -c 'select(.entityType=="current_reality") | .observations | .[-3:]' \
    "/src/dummass/.coaia/milestone-${M}-jgwill-dummass.jsonl"
}

# PDE tree inventory
pde_tree() { ls -d /src/dummass/.pde/*/ 2>/dev/null | tail -5; }
```

Store `snap 2`, `chart_tail 2`, `pde_tree` output in your scratch file **before** every change, so FAIL diagnosis is trivial.

## Diagnosis playbook (when an oracle fails)

1. **Hook didn't fire at all**
   - `chmod +x .github-hooks/*` (v0 permission drift)
   - `tail -f /a/src/Miadi-18/.next/dev/logs/next-development.log` while replaying
   - Look for `Executing hook` / `milestone_issue_handler` lines

2. **Hook fired but REST call failed**
   - Instrument the hook: `echo "$ATTACH_RESPONSE" >&2` then replay
   - Stderr from the hook shows up in the dev log

3. **REST returned success but state didn't change**
   - Next.js may be serving a stale compiled route — touch `app/api/pde/milestone-chain/route.ts` to force recompile, wait for `✓ Compiled`, retry

4. **ETL dropped a field**
   - Raw-payload → ETL-payload is in `lib/github-webhook-etl.ts:transform()` — add a `console.log(baseEvent)` next to the `trace("etl.transform.end", ...)` line temporarily

5. **Redis says one thing, chart says another**
   - Redis is authoritative for chain lifecycle. Chart is authoritative for human narrative. If they drift → that's item F (reconciliation) not a per-change failure.

## Commit discipline

- One FOLLOW-UP item = one commit, unless two items share a file edit that can't be split cleanly.
- Commit message format:
  ```
  fix(hooks): <short imperative — what the user sees change>

  <1-3 sentence why, tying to FOLLOW-UP item letter>

  Ref: jgwill/Miadi#239
  Ref: jgwill/Miadi#241
  ```
- Only `git add` files you touched. Never `git add .` or `git add -A`.
- Run `git status` before every commit — if unexpected files are staged, unstage them.

## Done criteria for this whole ceremony

- All six FOLLOW-UP items show `✅` with a commit SHA.
- Running the full acceptance oracle (blocks A–F from the validation checklist "Test-Pass B Acceptance Oracle") on a fresh milestone prints every `PASS-*` line with no `FAIL-*`.
- Post a summary comment on `jgwill/Miadi#241` linking the commits and the PASS output.

## Anti-patterns — do not do these

- **Do not** `git reset --hard` or `git checkout --` without user approval.
- **Do not** add broad error handling "just in case" — the dev log + explicit failure is more useful than silent fallback.
- **Do not** rewrite the PDE tree structure or move decomposition files; extend only.
- **Do not** commit secrets or `.env` contents.
- **Do not** skip the oracle — a green `curl` response is not the same as state being correct.
- **Do not** use `--no-verify` on commits.
