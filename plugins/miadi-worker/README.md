# `miadi-worker`

What the Miadi platform hands to an agent it spawns.

```bash
claude --plugin-dir "$REPO_ROOT/plugins/miadi-worker" …
```

A worker started with this plugin gets two things: its stop is announced to the
platform, and its mail is delivered to it. A worker started without it is
**unobserved by design** — a state the platform declares out loud rather than
mistaking for unfinished work.

## Why the mail is not a keystroke

A `Stop` hook may answer `{"decision":"block","reason":"…"}`, and the client then
continues the agent with `reason` as its input. So mail arrives **in-process, at
the worker's own turn boundary**.

That matters because every steering defect this repository fixed on 2026-07-29 was
a property of delivery-by-keyboard, not of steering itself:

| defect | why it existed |
|---|---|
| a `\n` in a message defeated `submit: false` | a keyboard cannot tell text from Enter |
| TAB survived the first control-character fix | and shift+tab cycles permission modes |
| an unresolved target typed into whatever pane had focus | a keyboard needs *somewhere* to type |
| the reply address had to be *described* by the publisher | it was prose, not an address |

None of them can happen here. There is no pane, no Enter, and no free text
reaching a terminal.

## Self-sufficient, by instruction

> *"we don't use any data from the global. Our plugin would add all hooks needed
> when loading it."* — William, 2026-07-30

This plugin declares its own hooks and the platform reads only what they produce.
It parses nothing from `~/.claude/settings.json` and nothing from
`/a/src/scripts/claude_hooks/`. Those exist on this host and are none of the
platform's business — depending on config the platform does not own is how a
completion path goes quiet without saying so, which is the failure mode behind
every incident of that week.

## Environment the spawner sets

| variable | meaning | absent → |
|---|---|---|
| `MIADI_WORKER_ID` | this worker's inbox address | the hook approves and stays silent |
| `MIADI_WORKER_LAYER` | A2A layer, default `agent` | `agent` |
| `MIADI_WORKER_TOKEN` | writer token for the platform | requests go unauthenticated and fail closed |
| `MIADI_PLATFORM_URL` | default `http://localhost:3335` | localhost |
| `MIADI_BELL_TIMEOUT` | curl budget, seconds, default `5` | `5` |

## Two properties that are not negotiable

**It fails open.** Every error path returns `approve`: an unreachable platform, a
missing token, a malformed reply, a timeout, no `jq`. A hook that can wedge a
worker is worse than no hook, so the worker always keeps the right to stop.

**It rings once per genuine stop.** `stop_hook_active` is true when a `Stop` was
itself produced by a hook's block, and the hook returns `approve` immediately in
that case. Without it, a bell answers its own ring and the worker argues with
itself forever.

## Testing it without restarting anything

Hooks load at session start, so a configuration change needs a new session. The
hook *script* does not — it reads stdin and writes stdout:

```bash
# not a platform worker → approve
echo '{"stop_hook_active":false}' | bash hooks/on-stop.sh

# our own block caused this stop → approve, no second ring
echo '{"stop_hook_active":true}' | MIADI_WORKER_ID=w MIADI_WORKER_TOKEN=$T bash hooks/on-stop.sh

# registered, empty inbox → approve
echo '{"stop_hook_active":false}' | MIADI_WORKER_ID=w MIADI_WORKER_TOKEN=$T bash hooks/on-stop.sh

# with real mail in that inbox → block, carrying the ids
echo '{"stop_hook_active":false}' | MIADI_WORKER_ID=w MIADI_WORKER_TOKEN=$T bash hooks/on-stop.sh | jq .
```

All four verified 2026-07-30 against a live inbox, with a real envelope sent and
acked afterwards so no state was left behind.

## Proven live, 2026-07-30

Not the script in isolation — a real `claude` session with the plugin loaded, mail
waiting, and no keystroke anywhere:

```
mail waiting: 1

$ claude --plugin-dir plugins/miadi-worker --print "Reply with exactly: ready"

/tmp/miadi-bell.log
  10:09:04Z  fired worker=verify.bell.worker
  10:09:04Z  RING count=1 worker=verify.bell.worker
  10:11:42Z  fired worker=verify.bell.worker
  10:11:42Z  approve stop_hook_active-no-second-ring worker=verify.bell.worker

mail after: 0
```

Read that log in order, because it is the whole design in four lines. The hook
fired. It found one message and rang. **The agent continued in-process** — its own
output shows it read the envelope, recognised an `I7 op:status` query for workflow
`bell-live2`, replied `status:"completed"` with a correlated message, and acked it,
which is why the inbox is empty. Then it stopped again, and the second ring did not
happen because `stop_hook_active` was true.

Two things worth naming from that run. **The worker needed no inbox tools** — it
reached the inbox with what it already had, so the tools named below are ergonomics
rather than a prerequisite. And **the first attempt at this test looked like a
failure**: a 180-second timeout with no output. It was the agent doing the work.
The instrumentation exists because that run was unreadable, and one line of trace
turned a mystery into four legible facts.

## Not built yet

- `POST /api/a2a/v2/worker-stopped` — the receipt endpoint. The hook posts to it
  best-effort and tolerates its absence, so it is safe to add later.
- The registry row that distinguishes *has not finished* from *was never carrying
  the plugin*.
- The bounded nudge. An automatic re-steer with no bound is an agent arguing with
  itself, and the bound is not yet chosen.
- Inbox tools for the worker. Today `reason` names the message ids and the worker
  is expected to fetch and ack them with what it already has.
