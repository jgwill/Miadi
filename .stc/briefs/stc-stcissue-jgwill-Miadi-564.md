# Work brief — jgwill/Miadi#564 · gate `POST /api/agent/execute`

You are working in a git worktree at `/a/ws/jgwill/Miadi-gate-agent-execute-564`,
on branch `feat/gate-agent-execute-564`, based on `origin/main` at `0b2c5593`.
`node_modules` is symlinked to `/a/src/Miadi-18/node_modules` — do not reinstall.

Issue: https://github.com/jgwill/Miadi/issues/564 (private repo)
Spec context: `rispecs/stc-delegation/SPEC.md` §S5

## What is true, verified 2026-07-27 against the running server

- `app/api/agent/execute/route.ts` has **no auth**. Grep it for
  `ITERAX_TOKEN_WRITER`, `THREEWAY_TOKEN`, `authorization` → zero matches.
- It reaches `spawn('claude', ['--print', …, task])` in
  `lib/claude-code-executor.ts:205`, with caller-controlled `task` **and**
  caller-controlled `allowedTools`.
- Port 3335 is published off-host: `https://heartily-optimum-bobcat.ngrok-free.app`.
  Confirmed live.
- It is inert **only** because `claude` is missing from the Next server's `PATH`
  — the same accident that makes every herdr route return `spawn herdr ENOENT`.

Verify each of these yourself before acting. They were true when written and
this brief may have aged.

## Your task

1. **Gate the route.** Copy the writer-token pattern from
   `app/api/stc/steer/route.ts` — read the bearer, accept
   `ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN`, enforce in production, and check
   **before the request body is read**. Return 401 with `WWW-Authenticate: Bearer`.
   Match that file's shape rather than inventing a new one; two auth styles in
   one codebase is how the next gap opens.
2. **Constrain `allowedTools` server-side.** A caller choosing their own
   permissions is not a permission system. Decide a server-side allowlist or
   drop the field from the request contract entirely — and say in the PR which
   you chose and why.
3. **Do not broaden the server's `PATH`.** If you touch binary resolution at
   all, use `TIDE_HERDR_BIN`. Widening `PATH` arms this endpoint at the moment
   it revives the herdr routes; that is the whole reason this issue blocks #472.
4. **The three lower-severity routes** named in #564 — `GET /api/tide/peek`,
   `GET /api/tide/herdr`, `POST /api/stc/workspaces` — are in scope only if
   gating them does not grow the diff past reviewable. If you leave them, say so
   explicitly in the PR body rather than silently.

## How to verify — the gate that matters

A typecheck is not evidence. This repo's standing rule:

```
pnpm build && systemctl --user restart miadi-server
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:3335/api/agent/execute \
  -H 'Content-Type: application/json' -d '{"agentType":"x","task":"probe"}'      # expect 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:3335/api/agent/execute \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" -H 'Content-Type: application/json' \
  -d '{"agentType":"x","task":"probe"}'                                          # expect not-401
```

**Be careful restarting `miadi-server`** — it is a live service taking GitHub
webhooks, and another agent seat is working against it. Restart once, at the
end, when you are ready to verify. Say in the PR that you did.

## Boundaries

- Draft GitHub text freely; **a human sends it.** Do not comment on or close
  issues yourself. Opening your own PR is fine.
- If a claim in this brief no longer holds, say so plainly and stop rather than
  working around it. A stale premise reported is worth more than work done on it.
- Do not touch `config/stc-steering.json`, `.github-hooks/`, or anything under
  `lib/stc/` — another seat is actively changing those.

## When you are done

Push the branch and open a PR against `main`.

**Then, in the PR body, write this line so the goal keeper picks it up:**

> @stcgoal integrate this branch as a major upgrade — the ungated process-spawn
> route is closed, and #472's `PATH` unblock is now safe to do.

Then record what changed:

```
/a/src/Miadi-18/scripts/stc-triage-key.sh 'stc:triage:jgwill-Miadi:stcissue:564:done' \
  '{"verdict":"executed","what_changed":…,"verified_by":…,"open":…,"pr":…}'
```

Report the key and the PR number.
