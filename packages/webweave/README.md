# `@miadi/webweave`

TypeScript facade over **Miadi Webweave** — the terminal↔Simplenote bridge.

Miadi Webweave puts Simplenote notes under terminal control. Simplenote has no public API, so the Python package drives a real Chrome over CDP/Playwright and reads and writes notes as if there were one. A note becomes an *address that follows you to every device* — the cheapest shared surface between a human at a terminal, a human on a phone, and an agent.

This package is the typed boundary. The implementation is [`miadi-webweave`](https://pypi.org/project/miadi-webweave/) on PyPI.

## What it wraps

**One operation: resolving the active session.**

Webweave sessions are directory-based. The CLI finds the active session by looking for `.miadi/webweave/session.json` in the current directory, then walking up through parents, then `$HOME`. Every platform surface needs that answer — *is there a session here, and what is it?* — before it can do anything with a note.

```ts
import { resolveSession, sessionInfo, hasSession } from "@miadi/webweave"

// Typed read, no subprocess, no browser.
const resolved = resolveSession(process.cwd())
if (resolved) {
  console.log(resolved.session.session_id, resolved.sessionRoot)
}

// Defer to the installed CLI for the verdict, get typed data alongside it.
const info = await sessionInfo({ cwd: process.cwd() })
console.log(info.ok, info.session?.session_id)
```

| Export | Purpose |
|---|---|
| `resolveSession(dir?)` | Walk up for `session.json`; returns `ResolvedSession \| null` |
| `hasSession(dir?)` | Boolean form |
| `sessionInfo(opts?)` | Runs `miadi-webweave session info`; returns its verdict **and** the typed record |
| `sessionSearchPath(dir?)` | The candidate paths, nearest first — useful for diagnostics |
| `WebweaveSession` | The record as written by the Python package |

### Design notes

- **Field names stay snake_case.** They are read verbatim from `session.json`; renaming them here would silently diverge from the file on disk. Unknown keys are preserved, so a newer Python version passing through does not lose data.
- **`session info` has no `--json` flag**, so its stdout is returned unparsed rather than scraped. Screen-scraping a human-formatted banner breaks on the next cosmetic change. The CLI supplies the verdict; the state file supplies the typed data. When they disagree, both are reported rather than reconciled.
- **A missing binary throws** instead of reporting "no session" — a setup fault and an empty directory are different conditions.
- **A malformed or unreadable `session.json` throws.** Only a genuine absence returns `null`.

## What it does not wrap, and why

**No `read`, no `write`.** Those need note-id → URL resolution, which does not exist in the Python package yet.

Our records store a note address as a bare 32-hex id (e.g. `weave_id: a2c4150ced044cffaa0cd1ab58c516b2`) or as `simplenote://note/<id>`. The Python side accepts neither: every call site either hardcodes `https://app.simplenote.com/` or expects the `/p/<token>` *publish* form. Passing a bare id to `read` reaches Chrome and then fails with `Cannot navigate to invalid URL`, and `https://app.simplenote.com/note/<id>` returns **404** — so the resolution is a lookup nobody has written.

The identifier we store is not an identifier the tool consumes. That belongs in `miadi_webweave`, not here: fixing it in a facade would repair it for one consumer and leave the CLI, the 35 MCP tools, and every future caller broken. Tracked in `jgwill/Miadi#562`.

A facade with one working verb is a package. A facade with five unproven ones is a promise.

## Requirements

- Node ≥ 20
- `miadi-webweave >= 0.7.0` for `sessionInfo()` — `pip install "miadi-webweave>=0.7.0"`

`resolveSession()` and `hasSession()` need no Python at all; they read the state file directly.

## Build and test

```bash
npm run build
npm test
```

Verified against the published `miadi-webweave 0.7.0` installed from PyPI: the facade's typed read and the CLI's exit status agree on a directory with a session, on a nested directory (both walk up to the same root), and on a directory without one.
