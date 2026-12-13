---
name: chronicle-medicine-wheel
description: The chronicle data roots, the one medicine wheel and its two decoys, misrouted-write repair, and episode/artefact relation rules. Load BEFORE writing or verifying any episode node, ceremony, or inquiry-weave; when touching MIADI_CHRONICLE_ROOT, MW_API_URL, or .mw/store/*.jsonl; or when a medicine-wheel write seems to have vanished or failed. Triggers on "medicine wheel", "chronicle episode", "mkepisode", "inquiry-weave", "MW_API_URL", "mw.tail3b11eb", ".mw/store".
---

# Chronicle & medicine wheel — one wheel, two decoys, relate don't copy

Extracted whole from `AGENTS.md` (*Data roots* / *The chronicle medicine wheel*
/ *inquiry-weave*) and `CLAUDE.md` (*Data roots (do not conflate)*) on
2026-08-03.

## Data roots — two roots, two purposes, never conflated

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — the episode
  ledger. Episodes are born and live here (defined in `.env`; global definition
  planned).
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts only: board
  snapshots and TerminalEventContract JSONL per session. The ep141 herd
  round-trip receipts live in `/src/_sessiondata/ep141/`; that path is **not**
  an episode, and this root is not an episode store.

## The chronicle medicine wheel — one wheel, named explicitly

Episode nodes, ceremonies, and inquiry-weaves belong to **one** medicine wheel:

- `MIADI_CHRONICLE_MW_URL=http://100.122.84.81:8040` — the ilex wheel, read
  directly over the tailnet, set in `/etc/miadi/miadi.env` (jgwill/Miadi#1279).
  `127.0.0.1:8040` is a fallback forward from jgwill/eury `scripts/gaia/`
  (jgwill/eury#25), not an SSH tunnel anymore. Never write the wheel as
  `ilex.tail3b11eb.ts.net`: the closing guards refuse `tail3b11eb`. `MW_API_URL`
  defaults to it; set both when spawning a lane so a missing env cannot
  silently redirect a write.
- On eury, Jerry's machine, the fork's factory reaches the same ilex wheel through
  its own ssh forward on 127.0.0.1:8040. It keeps its own chronicle clone and its
  own token store (`skills/miadi-hosts`, measured 2026-11-25).

### Two decoys exist and are NOT the chronicle wheel

1. **The docker wheel** `mw-miadi` / `mw.tail3b11eb.ts.net` driven from
   `/src/Miadi/.mw` (the `MW_*` vars in this repo's `.env` describe *that*
   container — image, cert dir, tailscale host — not a write target). **Offline
   since 2026-07-29:** the container is exited and there is no `tailscale
   serve` config, so that hostname answers nothing. A run that still inherits
   it now fails loudly instead of quietly writing to the wrong wheel — an
   improvement, but the failures look like broken code, so fix the env rather
   than the test. Long-running processes (herdr, tmux panes, MCP stdio servers)
   started before the cutover still carry
   `MW_API_URL=https://mw.tail3b11eb.ts.net` in their inherited environment;
   `bash_env_common` no longer exports it, but only a relaunch picks that up.
   Check with `tr '\0' '\n' < /proc/<pid>/environ | grep MW_API_URL` before
   blaming a repo. If you find that address in a config, an env var, or a test
   fixture, it is stale: the chronicle wheel is ilex:8040.

2. **`.mw/store/*.jsonl` inside this repo.** That is the jsonl storage provider
   catching writes when a process inherits no `MW_API_URL`. Episode nodes
   appearing in a `git diff` of `.mw/store/nodes.jsonl` are misrouted writes,
   not records. **Never write episode nodes to `.mw/store/*.jsonl` in this
   repo.** If `git diff .mw/store/nodes.jsonl` shows a `chronicle:*` node,
   that is a misrouted write: re-POST it to `$MIADI_CHRONICLE_MW_URL/api/nodes`,
   then revert the file — and check what the rewrite silently dropped (a store
   rewrite there can drop an unrelated node on its way in).

### Verify before claiming a registration landed

```bash
curl -s "$MIADI_CHRONICLE_MW_URL/api/nodes/chronicle:<episode-folder>" | head -c 200
```

## inquiry-weave — relate, do not copy

Episode ↔ artefact ↔ issue relations are authored with the `inquiry-weave` CLI,
never by hand-editing yaml or by pasting content between vessels:

```bash
inquiry-weave status   --episode <num>                  # what is woven, what is stale
inquiry-weave relate   --artefact <name|path> --episode <num> --issue owner/repo#N
inquiry-weave register --episode <num> [--dry-run]      # push weaves to the chronicle wheel
inquiry-weave lineage  --from <num> --to <num> --relation "<sentence>" --reverse --dry-run
```

Every episode carrying a `source_issue` should reach `register`. A lineage
relation sentence must read true from **both** doorways, and the proof is the
link rendering on the `/chronicle` surface — not the yaml edit.

The fuller teaching (episode birth sequence, artefact vessels, lineage
dialects) lives in the user-level `inquiry-weave` skill
(`~/.claude/skills/inquiry-weave`) — load it rather than duplicating it here.
