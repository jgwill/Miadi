# runtime/swarmclaw-miadi: agent notes

Miadi's SwarmClaw container, `swarmclaw-swarmclaw-1`, image `jgwill/miadi-swarm` on Docker Hub.
The upstream app is the submodule `runtime/swarmclaw`; this folder holds only what Miadi adds.
State and secrets live in `/srv/miadi/swarmclaw` and are never committed. Issues: jgwill/Miadi#626,
and jgwill/Miadi#1110 for the factory inside it and the swarm's own working clone.

## What running the factory here teaches

`FACTORY-IN-A-CONTAINER.md` keeps what the factory needs to run well in this container, what
cannot run here and needs a part on gaia, and what belongs upstream in the kit's packages. Read it
before changing what the container runs, and add to it what you learn here.

## Maintaining and deploying it is your act

William, 2026-10-20: "I'm expecting more agency over the maintenance and the deployment of such
Docker container." Rebuilding, recreating, tagging and pushing the image are the maintaining
agent's own acts. Do them and report what was pushed. Do not ask first.

- `scripts/rebuild.sh` checks, builds, recreates, runs `miadi-swarm-check`, then pushes.
- `scripts/push.sh` tags the running image `<swarmclaw version>-<built yyMMddHHmm>` and `latest`,
  and pushes both. Every pushed version keeps its own tag.
- The one stop: `rebuild.sh` refuses while agent runs are queued or running. Wait for them.

## Reaching the app, and the environment

- Miadi binds 127.0.0.1 on gaia: the bind is its API gate's boundary (jgwill/Miadi 585334e5). So
  `host.docker.internal:3335` refuses from any container, and the check asserts it. The container
  reaches Miadi through `MIADI_API_URL`, the tailnet front, with `MIADI_API_TOKEN_READER`.
- `miadi-swarm-entrypoint` loads `/usr/share/miadi/env.sh` before the app starts, so the app and
  every agent it spawns carry the factory's `MIADI_*` settings, as a login shell does.
- `/srv/miadi/swarmclaw/.env.local` overrides what env.sh would point at gaia's loopback or at
  paths not mounted here. It holds agent identities only: GitHub as miadisabelle, Miadi's service
  tokens. Never `MIADI_PERSON_TOKEN`, which acts as William; the check fails if the app carries it.

## Changes

- 2026-11-27, next build (push.sh prints its tag): session continuity and the factory's newest.
  The build takes the factory as published (it was at miadi-tide 0.1.12, miadi-terminal 0.4.0,
  miadi-config 0.2.6), adds miadi-kit, and `mct`/`miadi-chronicle` from @miadi/chronicle-tui.
  `miadi-swarm-tmux` does what `miadi-terminal enable restore` turns on with systemd on a host: at
  start the tmux server restores its last save and `tide agents restore` brings back the agents
  that were running; a save every 15 minutes and on `docker stop` (the entrypoint now runs the app
  as its child to do it, with a 30 s grace period); a server that ends while agents run comes back.
  The tmux plugins are pinned in the image. /etc/miadi/miadi.env sets MIADI_SESSIONDATA_ROOT to the
  mounted shared capture, since env.sh falls back to ~/_sessiondata where /src is absent. tide's
  snapshot store is pruned daily. `scripts/shell.sh <session>` opens a tmux seat that survives a
  rebuild; rebuild.sh shows the seats before it recreates.
- 2026-10-25, `1.9.40-2610251126`: after the 2026-10-24 crash. The factory came to
  miadi-config 0.2.6, miadi-tide 0.1.12 (tide 0.9.48) and miadi-chronicle-client 0.1.2, and the
  agent CLIs to their latest. The env file got Miadi's current reader token (the old one was
  refused) and five settings; the entrypoint loads env.sh. The check gained forgewright, Miadi's
  gated routes, the loopback boundary, the review service with its token, and the app's
  environment.
- 2026-10-20, `1.9.40-2610200558`: shell tools, sshd on 2222, the factory from apt, the check.

## What the container offers

1. Web app on :3456 (swarm.sanctuaireagentique.com): Home, Agents, Org Chart, Inbox, Chatrooms, Sessions, Projects, Feed, Marketplace.
2. Work menus: Tasks, Missions, Schedules, Runs, Quality, Memory.
3. Building blocks: Knowledge, Skills, Connectors, Webhooks, MCP Servers, Extensions.
4. Administration: Secrets, Wallets, Providers, Usage, Activity, Autonomy, Logs. ⌘K searches all of it.
5. Agent CLIs the swarm's agents run: claude, codex, copilot, pi.
6. SSH: `ssh -p 2222 mia@gaia`, with a key in `/srv/miadi/swarmclaw/home/.ssh/authorized_keys`.
7. The Miadi factory from apt: miadi-config, tmux 3.7c, tide and its daemon, tan, inquiry-weave, passages, mkepisode, the chronicle MCP servers, miadi-kit.
8. Shell tools: vim, nano, htop, ripgrep, dig, ping, traceroute, mtr, socat, tcpdump, rsync.
9. Mounted: the Miadi checkout (`/a/src/Miadi`), the chronicle episodes, `/workspace/repos`, the Twine stories, `/opt/binscripts`.
10. `miadi-swarm-check`, run inside the container, lists what it holds, one line per check.
11. Session continuity, `miadi-swarm-tmux status`: tmux sessions are saved every 15 minutes and on
    stop, and come back after a recreate with the agents that were running in them (tide). Seats
    opened with `mct new <team> <session>` or `scripts/shell.sh [session]` from gaia come back; a
    bare `docker exec` shell (`scripts/shell.sh --bash`) does not. `miadi-swarm-tmux stop` ends the server on purpose and
    holds it down until `miadi-swarm-tmux start`. Logs: `~/.miadi/navigator/restore/`.
12. `mct` and `miadi-chronicle` (@miadi/chronicle-tui), and `miadi-kit update` for the kit's
    plugins in claude, codex, copilot and pi.
