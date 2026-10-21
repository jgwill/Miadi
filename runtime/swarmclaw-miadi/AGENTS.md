# runtime/swarmclaw-miadi: agent notes

Miadi's SwarmClaw container, `swarmclaw-swarmclaw-1`, image `jgwill/miadi-swarm` on Docker Hub.
The upstream app is the submodule `runtime/swarmclaw`; this folder holds only what Miadi adds.
State and secrets live in `/srv/miadi/swarmclaw` and are never committed. Issue: jgwill/Miadi#626.

## Maintaining and deploying it is your act

William, 2026-10-20: "I'm expecting more agency over the maintenance and the deployment of such
Docker container." Rebuilding, recreating, tagging and pushing the image are the maintaining
agent's own acts. Do them and report what was pushed. Do not ask first.

- `scripts/rebuild.sh` checks, builds, recreates, runs `miadi-swarm-check`, then pushes.
- `scripts/push.sh` tags the running image `<swarmclaw version>-<built yyMMddHHmm>` and `latest`,
  and pushes both. Every pushed version keeps its own tag.
- The one stop: `rebuild.sh` refuses while agent runs are queued or running. Wait for them.

## What the container offers

1. Web app on :3456 (swarm.sanctuaireagentique.com): Home, Agents, Org Chart, Inbox, Chatrooms, Sessions, Projects, Feed, Marketplace.
2. Work menus: Tasks, Missions, Schedules, Runs, Quality, Memory.
3. Building blocks: Knowledge, Skills, Connectors, Webhooks, MCP Servers, Extensions.
4. Administration: Secrets, Wallets, Providers, Usage, Activity, Autonomy, Logs. ⌘K searches all of it.
5. Agent CLIs the swarm's agents run: claude, codex, copilot, pi.
6. SSH: `ssh -p 2222 mia@gaia`, with a key in `/srv/miadi/swarmclaw/home/.ssh/authorized_keys`.
7. The Miadi factory from apt: miadi-config, tmux 3.7c, tide and its daemon, tan, inquiry-weave, passages, mkepisode, the chronicle MCP servers.
8. Shell tools: vim, nano, htop, ripgrep, dig, ping, traceroute, mtr, socat, tcpdump, rsync.
9. Mounted: the Miadi checkout (`/a/src/Miadi`), the chronicle episodes, `/workspace/repos`, the Twine stories, `/opt/binscripts`.
10. `miadi-swarm-check`, run inside the container, lists what it holds, one line per check.
