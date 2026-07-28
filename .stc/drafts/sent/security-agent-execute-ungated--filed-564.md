# DRAFT ISSUE — for a human to file. Not created by the seat.

Repo: `jgwill/Miadi` · suggested labels: `security`, `urgent`
Blocks: `jgwill/Miadi#472` (do not fix that one's PATH problem before this)

---

**Title:** `POST /api/agent/execute` is unauthenticated, publicly tunnelled, and spawns a process with caller-controlled input

**Body:**

`app/api/agent/execute/route.ts` has no authentication of any kind — a grep for `ITERAX_TOKEN_WRITER`, `THREEWAY_TOKEN`, and `authorization` in that file returns zero matches. It reaches `spawn('claude', ['--print', …, task])` in `lib/claude-code-executor.ts` with a caller-controlled `task` and caller-controlled `allowedTools`.

Port 3335 is published off-host through an ngrok tunnel; three other endpoints on it were confirmed answering from outside the loopback.

The endpoint is inert today for one accidental reason: `claude` is not on the Next server's `PATH`. That same accident is what makes every herdr route return `spawn herdr ENOENT`.

**This is why it is filed ahead of #472.** The obvious way to unblock the herdr read adapter is to broaden the server's `PATH` — which would arm this endpoint in the same commit. Use `TIDE_HERDR_BIN=/home/mia/.local/bin/herdr` instead, and gate this route before anything about the server's `PATH` changes.

**Asks**
1. Gate `POST /api/agent/execute` with the writer-token pattern already used by `/api/stc/steer` and `/api/tide/steer`, enforced in production.
2. Constrain `allowedTools` server-side rather than accepting it from the caller.
3. Never broaden the server `PATH` as a fix for a missing-binary error; point at the binary.

**Also unauthenticated on the same tunnelled port** (lower severity, disclosure rather than execution):
- `GET /api/tide/peek` and `GET /api/tide/herdr` — working directories, pane labels, agent status, scrollback.
- `POST /api/stc/workspaces` — a 27-row registry of real repository paths including `/a/src` and `/b/trading`, writable.

Verified against the running server on 2026-07-27, not read from documentation.
