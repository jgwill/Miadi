# `@miadi/webweave` in relation to `miadi-webweave-mcp`

Three packages carry the name. They are not three versions of one thing — they are three
layers, and only one of them is what an agent talks to.

| Layer | Package | Language | Who calls it |
|---|---|---|---|
| Engine | `miadi-webweave` 0.7.1 | Python | everything below it, via the `miadi-webweave` CLI on `PATH` |
| Agent surface | `miadi-webweave-mcp` 0.3.2 | Python | **other agents**, over MCP stdio — 35 tools |
| Platform surface | `@miadi/webweave` 0.1.0 | TypeScript | the Miadi platform, in-process |

## The engine

Simplenote has no public API. `miadi-webweave` drives a real Chrome over CDP/Playwright and
reads and writes notes as if there were one. A note becomes *an address that follows you to
every device* — the cheapest shared surface between a human at a terminal, a human on a
phone, and an agent.

Its sessions are **directory-based**: a session is a `.miadi/webweave/session.json` found by
walking up from the current directory, then `$HOME`. That file is the whole shared state.

## The agent surface

`miadi-webweave-mcp` is how **other agents interact with your Simplenote**. It exposes 35
tools over MCP stdio: 18 session verbs (`webweave_session_start/write/read/publish/…`), 3
collaboration, 4 reflection/wisdom, core `webweave_init/write/read`, session fork and
genealogy, 7 A2A tools (`webweave_send_message`, `webweave_wait_for_mentions`,
`webweave_broadcast`, checkpoints, continuations), and 4 browser-profile tools.

Every one of those tools is a `subprocess.run(["miadi-webweave", …])`. The MCP server holds
no logic of its own — it is a protocol jacket around the CLI. That single fact drives the
whole runtime configuration below.

## The platform surface — what this package is

`@miadi/webweave` is **not** a TypeScript port of the MCP, and not a competitor to it. It
wraps exactly one operation: *resolving the active session for a directory* — reading the
same `session.json`, typed, in-process, with no subprocess and no browser.

The two surfaces meet at that file and nowhere else:

```
                    .miadi/webweave/session.json
                       ▲                    ▲
        writes (via CLI)│                    │reads (direct, typed)
                        │                    │
          miadi-webweave-mcp          @miadi/webweave
          "do something to the note"  "is there a session here, and what is it?"
                        │                    │
                    agents               Miadi platform
```

An agent needs to *act on* a note, and pays for a subprocess and a browser to do it. A
platform surface needs to *know whether a session exists* before it can render, route, or
bind anything — hundreds of times, on every request. Paying for Chrome to answer that would
be absurd; so the facade answers it from the state file directly.

**What the facade deliberately refuses:** no `read`, no `write`. Those need note-id → URL
resolution, which the Python layer does not implement — a stored `weave_id` of bare 32-hex
is not an address the engine accepts. That constraint lives in the engine, so it reaches the
MCP tools too: `webweave_write` requires a `note_url` and passes it straight through to the
CLI. Fixing it in a facade would repair one consumer and leave the CLI, the 35 MCP tools,
and every future caller broken. Tracked in `jgwill/Miadi#562`.

A facade with one working verb is a package. A facade with five unproven ones is a promise.

## Runtime as configured (2026-07-29, gaia)

The server is registered **in the Python package's own repo**, project-scoped, at
`/workspace/repos/miadisabelle/simexp/.mcp.json`:

```json
{
  "mcpServers": {
    "miadi-webweave": {
      "command": "/home/jgi/.venvs/miadi-webweave/bin/miadi-webweave-mcp",
      "args": [],
      "env": { "PATH": "/home/jgi/.venvs/miadi-webweave/bin:${PATH}" }
    }
  }
}
```

It lives beside the code it serves, so it is findable from the package and reaches no other
repo. Nothing is registered at user scope, and nothing is registered in `jgwill/Miadi`.

Four traps, all hit and all resolved:

1. **`PATH` must carry the venv.** The server shells out to a *bare* `miadi-webweave`.
   Launching the venv binary directly does not put the venv's `bin/` on `PATH`, so all 35
   tools die with `FileNotFoundError`. The entry **prepends** rather than replaces, because
   the engine still needs the real `PATH` to find Chrome.
2. **mcp 2.x breaks the server — fixed upstream in 0.3.2.** `miadi-webweave-mcp` declared
   `mcp>=1.0.0` unbounded; mcp 2.0.0 removed the `@server.list_tools()` decorator the server
   is written against, so any fresh install crashed at import with `AttributeError: 'Server'
   object has no attribute 'list_tools'`. This was never a local quirk — `pip install
   miadi-webweave-mcp` produced a dead server for anyone from the day 2.0.0 landed. The
   constraint is now `mcp>=1.0.0,<2` **in the package metadata**, so no manual pin is needed
   at install time. Lifting the bound requires porting `server.py` to the 2.x API.
3. **The venv must not be rooted in a conda env.** The first build used
   `/home/jgi/anaconda3/envs/jgtsd/bin/python3.12` as its base; that venv runs fine without
   conda activated, but dies if the conda env is ever rebuilt or removed. Rebuilt on
   `/usr/bin/python3.12` (same 3.12.13), so `pyvenv.cfg` reads `home = /usr/bin` and the
   server has no conda dependency at all.
4. **Project scope resolves against the *session's* project root — not any repo you happen
   to `cd` into.** A first attempt put the entry in `/a/src/Miadi-18/.mcp.json` and
   "verified" it with `cd /a/src/Miadi-18 && claude mcp list`, which reported `✔ Connected`
   because that CLI call took *that* directory as its project root. A session rooted
   anywhere else saw no server at all. **Checking from a directory other than the session's
   project root produces a false pass.** The config now sits in the project the session
   actually starts in, and is verified from there.

### Rebuild

```bash
uv venv --python /usr/bin/python3.12 ~/.venvs/miadi-webweave
uv pip install --python ~/.venvs/miadi-webweave/bin/python \
  /workspace/repos/miadisabelle/simexp/dist/miadi_webweave-0.7.1-py3-none-any.whl \
  /workspace/repos/miadisabelle/simexp/miadi_webweave_mcp/dist/miadi_webweave_mcp-0.3.2-py3-none-any.whl
```

The `mcp<2` bound now arrives with the wheel — nothing extra to remember.

### Verified

- 35 tools registered; full MCP stdio handshake (`initialize` → `tools/list` → `tools/call`)
  completes, and `webweave_session_info` round-trips to the CLI and back.
- `claude mcp list` from `/workspace/repos/miadisabelle/simexp` lists the server; from an
  unrelated directory it is correctly **absent** — the registration is scoped to this
  package and leaks nowhere.
- Imports under `env -i` — no conda, no `PATH`, no `CONDA_PREFIX`.
- Resolver picks `mcp 1.29.0` from metadata alone, with no pin supplied at install time.
- Facade built; 8/8 tests pass against the installed CLI — typed read and CLI exit status
  agree on a directory with a session, a nested directory, and a directory without one.

### Not yet done

No Simplenote authentication has been performed in this venv. Session verbs that touch a
note need `webweave_init` or `webweave_session_browser` first, against a CDP profile.
