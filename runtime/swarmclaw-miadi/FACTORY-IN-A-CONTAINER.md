# The factory in a container: what we learn

The Miadi factory was made for hosts: systemd user units, a person's home, gaia's loopback, `/src`.
This container (`swarmclaw-swarmclaw-1`, image `jgwill/miadi-swarm`) runs it without those. This file
keeps what running it here teaches: what has to change to run it well, what cannot run here and
needs a part on the host, and what belongs upstream in the factory's packages
(jgwill/miadi-orchestration-kit, `packages/miadi/deb`). Issues: jgwill/Miadi#626 (the swarm) and
jgwill/Miadi#1110 (the factory inside it, and the swarm's own working clone, whose design
continues there).

Add to it whenever you meet one of these. An entry says what was seen and how (a command, a path,
a date), what it costs, what to do, and where that change lives. Its status is `open`, `held`
(waiting for a person's decision, named in the entry) or `done` (with the change that did it).
Keep secrets and exploit details out of this file: name the exposure and its fix, and put the
detail with jgwill/Miadi#263.

Where a change lives:

- **container**: this folder (Dockerfile, docker-compose.yml, rootfs/, scripts/).
- **host**: a part that runs on gaia beside the container, because the container cannot do it.
- **kit**: a factory package, so every host and every container gets it from apt.
- **app**: the Miadi web app (jgwill/Miadi), as served on gaia.

## Risks to the host

### P1. Work in the shared checkout reaches production (open)

Seen 2026-11-27. `/a/src/Miadi` is gaia's own checkout, mounted read-write, and the container runs as
the same uid (mia, 1007). It holds the production build port 3335 serves (`.next`, owned by mia,
built 2026-11-27 01:43) and `node_modules`, linked from a pnpm store (`/a/.pnpm-store`) that is not
mounted here. The root AGENTS.md says Next builds from the filesystem, so untracked files under
`app/` and `packages/` ship in the next prod build: an agent's scratch file here ships too. A
`pnpm install` or `next build` from the container would rewrite `node_modules` against another store
and another Node (22.23 here), or replace `.next` under the running service. Only the absence of
pnpm in the image prevents it today. Agents here and on gaia also share one git index.

To do: the container works in its own worktrees, on a container-owned mount at the same path inside
and on gaia, with its own pnpm store; nothing here installs or builds in `/a/src/Miadi`. A worktree
writes into `/a/src/Miadi/.git/worktrees`, so the checkout stays writable for git while the
working tree is left to gaia's sessions. Where: container (mounts, a pnpm that refuses
`/a/src/Miadi`) and the swarm agents' instructions.

### P2. A host secret file is readable from the container (open)

Seen 2026-11-27. The mounted checkout carries the host app's own environment file,
`/a/src/Miadi/.env`, readable by every agent here. The container is meant to carry agent identities
only (AGENTS.md, "Reaching the app"). A launcher sourced it in this container: the Claude session it
started had gaia's loopback addresses (the wheel at `127.0.0.1:8040`, unreachable here) instead of
the container's.

To do: bind an empty file over `/a/src/Miadi/.env` in docker-compose.yml, and the same for any other
mounted checkout that holds one. This also ends the loopback addresses in sessions started that way.
Where: container. Detail: jgwill/Miadi#263.

### P3. The container is no boundary for what it mounts (held)

Seen 2026-11-27. It runs as mia with the groups bears, mia and jgi, `sudo` needs no password, and
`/workspace/repos`, `/b/trading`, `/srv/miadi/episodes`, `/a/src/Miadi` and the episodes bare repo
are mounted read-write. An agent here can do on those files what root can. It is how the container
does its work, but it also means a SwarmClaw agent's mistake is a mistake on gaia's files.

To do: decide which mounts the swarm must write and make the rest `:ro` (`/b/trading` first).
Held for the person who maintains the factory.

## Paths and names that mean something else here

### N1. `/home/mia` is two different folders (held)

Seen 2026-11-27. Inside, `/home/mia` is `/srv/miadi/swarmclaw/home`; on gaia it is gaia's mia. Every
other mount keeps its path (`/a/src`, `/workspace/repos`, `/srv/miadi/episodes`), so records written
here resolve on gaia. A home path does not: a binding line's `transcript_path`, a session's `cwd`
under the home, or a path SwarmClaw stores sends gaia's tools into gaia mia's home, which holds other
files. The capture's binding lines already name `/home/mia/...` 358 times in their last 300 lines,
all from gaia.

To do: run the container with `HOME=/srv/miadi/swarmclaw/home` (the same-path rule), and keep
`/home/mia` inside as a link to it so the paths already stored keep resolving, as `/root` does today.
Held: it moves where SwarmClaw and every CLI keep their state, so it is a planned change, with a
check that the stored paths still resolve.

### N2. The host name changes at every recreate (open)

Seen 2026-11-27. `hostname -s` here is the container id, `ae08df4233f4`, and after the rebuild
`58bab3c0dd51`: a binding line written here carries it (N4).
The capture's binding lines record it (`terminal_binding.sh:290` in miadi-session-observability),
and the hosts the factory knows are gaia, eury and ilex.

To do: `hostname: gaia-swarm` in docker-compose.yml. Not `gaia`: its files are not gaia's (N1).
Where: container.

### N3. The capture root fell back to the swarm's home (done)

Seen 2026-11-27. env.sh chooses `/src/_sessiondata` where `/src` exists and `~/_sessiondata`
otherwise. The container has no `/src`, so a shell without the env file's value captured into the
swarm's home, where gaia's tools and tide never look. Done in the build of 2026-11-27:
`/etc/miadi/miadi.env` sets `MIADI_SESSIONDATA_ROOT=/a/src/_sessiondata`, and miadi-swarm-check
verifies it. Upstream: K2.

### N4. A shell that loads gaia's binscripts takes gaia's values (done)

Seen 2026-11-27. A person's shell here loads `/opt/binscripts/load.sh` (from `~/.bashrc`) and starts
Claude with `miadia2`. binscripts' `etc/bash_env_common` chose the capture root only by whether
`/src` exists, and set forgewright to gaia's loopback, over the container's values. The first
session after the rebuild wrote its binding line into `~/_sessiondata`, with host `58bab3c0dd51`
and no tmux pane. A pane tmux opens is a login shell, and the swarm's home had no `~/.profile`, so
it never read `~/.bashrc` and knew neither `miadia2` nor `claudeyolochronicle`.

Done 2026-11-28. `/src` links to `/a/src`, as on the hosts. binscripts' forgewright line keeps a
value already set, as the wheel's line above it does (jgwill/binscripts). The entrypoint gives the
home the skeleton a host's adduser gives (`.profile`, `.bashrc`, `.bash_logout`, never replacing
one). A new pane now knows the launchers, reaches forgewright on the tailnet, and captures into the
shared folder. `scripts/shell.sh` with no argument opens the tmux seat `swarm`.

## What cannot run here: parts for the host

### H1. The container cannot rebuild itself (open)

There is no Docker in the container, and mounting the Docker socket would make every agent root on
gaia. Yet AGENTS.md makes rebuilding the maintaining agent's own act.

To do: a host part. One way is an ssh key in gaia mia's `authorized_keys` whose forced command
starts `scripts/rebuild.sh` detached (`systemd-run --user`), because the recreate ends the session
that asked. The log goes where the container can read it (the logs are in `/srv/miadi/swarmclaw/logs`,
which is not mounted). Where: host.

### H2. phone-capture inside is unreachable (open)

Seen 2026-11-27. The mia-episode-companion's phone-capture runs here on `127.0.0.1:8771`, the
container's own loopback. Neither the phone nor gaia reaches it, though the session's start message
offers that address. Takes land in the episode's `captures/`, which is mounted on both sides, so the
recorder can run on gaia for a session that runs here.

To do: run phone-capture on gaia (or publish it to gaia's loopback and let gaia's tailscale serve
it), and have the hint name an address that answers. Where: host, kit (K4).

### H3. Everything that needs root, systemd, tailscale or a desktop

- `miadi-perms.timer` (root, every 4 hours) gives the group write on the shared capture. Only gaia
  runs it, which serves the container too, since the capture is the same folder.
- systemd user units: done here by `miadi-swarm-tmux` and the entrypoint (D1). Any unit a future
  package adds needs the same treatment.
- tailscale: outbound tailnet traffic works through gaia's routing. Serving on the tailnet
  (`tailscale serve`, the operator miadi-config checks) is gaia's.
- The Miadi app on 3335, the delivery sweep (`scripts/ops/miadi-delivery.sh`), apt and npm
  publishing and the ilex upgrades run on gaia, with gaia's tokens.
- No display, notifications, audio or camera: miadi-film, the desktop half of miadi-terminal and
  the deepdiver's browser do not belong in this image.

## Seeing the swarm from gaia

### V1. gaia's Tide cockpit does not see the swarm's seats (open)

The app reads tide from its own user's navigator (`app/api/tide/health/route.ts:151`,
`${MIADI_HOME|~/.miadi/navigator}`). The container's tide state is on gaia at
`/srv/miadi/swarmclaw/home/.miadi/navigator`, including the daemon's socket (a unix socket works
across a bind mount).

To do: the app reads a second navigator, the swarm's, and names its seats as the swarm's. Where:
app.

### V2. The swarm's tmux is reachable only through the container (open)

The server's socket is in the container's `/tmp`. Today a seat is reached with
`scripts/shell.sh <session>` or `ssh -p 2222 mia@gaia`.

To do: put `TMUX_TMPDIR` on a mount, so that gaia's mia (same uid, same tmux 3.7c from miadi-tmux)
can attach to it directly; and give `miadi-tmux://` links an address for the swarm (an ssh host
entry `gaia-swarm` with port 2222). Where: container and host.

## SwarmClaw and the factory

### S1. SwarmClaw's wheel MCP server points where nothing answers (open)

Seen 2026-11-27. SwarmClaw's `medicine-wheel-miadi-chronicle` MCP server runs
`npx -y @medicine-wheel/mcp` with `MW_API_URL=http://host.docker.internal:8040`. Nothing answers
there: the wheel is on ilex, at `MIADI_CHRONICLE_MW_URL`.

To do: point it at the container's `MIADI_CHRONICLE_MW_URL`, and run the factory's
`/usr/bin/medicine-wheel-mcp`. Where: SwarmClaw's data (MCP Servers page), so not the image.

### S2. SwarmClaw's own agent runs are not seats (open)

SwarmClaw runs claude-cli and codex-cli as child processes of the app, not in tmux. tide cannot see
them, cannot restore them, and with no capture plugin they write no binding line.

To do: a SwarmClaw agent whose work runs in a seat started with `mct new <team> <session>`. Where:
SwarmClaw's agents. The capture half is done: `miadi-session-observability` was installed for this
account on 2026-11-27 (D2), so every Claude run here, SwarmClaw's included, writes its binding line.

## Running it well

### E1. Each Claude session starts its own MCP servers through npx (open)

Seen 2026-11-27. One Claude session here holds four `npm exec` wrappers (87 to 132 MB each) and the
four servers under them (56 to 82 MB): about 750 MB for its MCP servers. They are resolved through
npx at every start: the voice server started 18 seconds after its wrapper. The factory's own copies in
`/usr/bin` (apt) are unused, and at other versions: the episode kit's plugin pins
`@medicine-wheel/mcp` 4.27.17, miadi-chronicle-client 0.1.7 carries 4.27.14, and this image had
4.26.2. SwarmClaw's MCP servers use `npx -y` too.

To do: the kit plugin's `.mcp.json` runs the installed binary when it is the pinned version, npx
otherwise, and apt's pins follow the plugin's. Where: kit (the `chronicle-episode-kit-plugin` skill
owns it).

### E2. The services run as bash loops with no supervisor (open)

The tide daemon, the prune and `miadi-swarm-tmux supervise` are background loops of the entrypoint.
The healthcheck covers only the app. A loop that dies is restarted by nothing, and reported only by
miadi-swarm-check.

To do: a supervisor in the image, such as s6-overlay (`runtime/hermes-agent` documents one:
`website/docs/user-guide/skills/optional/devops/devops-hermes-s6-container-supervision.md`), with
one service for each unit a host would run, and a healthcheck that covers them. Where: container.

### E3. No resource bounds, and tide measures gaia's memory (open)

On a host, systemd caps the tide daemon (`CPUQuota=15%`, `MemoryMax=512M`). Here it is only niced.
The container has no memory limit (`memory.max` is `max`), and tide's restore reads
`/proc/meminfo`, gaia's 64 GB, to decide how many agents fit above its floor. With a compose limit,
tide would count memory the container cannot use.

To do: before adding limits, tide reads the cgroup's `memory.max`. Where: kit (tide), then
container.

### E4. Each apt publish rebuilds every later layer (open)

`FACTORY_REFRESH` changes with every apt publish: miadi-tide alone went from 0.1.12 to 0.1.44
between 2026-10-25 and 2026-11-27. Each time, every layer after
it is rebuilt: the tmux plugins, the four agent CLIs, the chown of `/usr/local`.

To do: move the CLI layer before the factory, with its own refresh argument. Where: container.

### E5. Updates made inside are lost at a recreate (open)

Seen 2026-11-27. `claude update` here wrote Claude Code 2.1.332 into the container's own layer. A
`docker compose up --force-recreate` without a build goes back to the image's version.
`scripts/rebuild.sh` builds with the latest, so this only matters for a recreate without it.

To do: recreate only through `rebuild.sh`. Where: AGENTS.md.

## Upstream in the factory's packages

- **K1.** miadi-terminal's restore needs systemd. `present()` only looks for `systemctl`, which the
  image has, with no systemd running, so `enable restore` would fail at its units. A no-systemd mode
  doing what `miadi-swarm-tmux` does would serve every container.
- **K2.** env.sh decides the capture root on whether `/src` exists (N3).
- **K3.** Two tmux-resurrect saves in the same second, with nothing changed between them, remove the
  only save and leave `last` naming nothing. Seen in `miadi-swarm-tmux`'s test, 2026-11-27.
  tmux-server.service's save at stop and tmux-save.timer can meet that way on a host.
- **K4.** phone-capture's start message names `127.0.0.1` even where that loopback is not the
  person's (H2).
- **K5.** tide's memory floor reads the machine's memory, not the cgroup's (E3).
- **K6.** The MCP servers through npx (E1).
- **K7.** tide guesses a launcher that sets a variable. A restore relaunches a session by its
  `launch_alias`, but tide cannot follow `claudeyolochronicle` (an alias over the function
  `claudeyolo`). It then takes the first launcher whose words begin the command line:
  `claudeissue`, whose words are only `claude`, so it matches every Claude session. It would retype
  this session as `claudeissue … --resume <id>`, which sets `MIADI_SESSION_ISSUE=1`, the opt-in of
  the miadi-session-issue plugin's GitHub issue. Harmless here, where that plugin is not installed;
  not on a host that has it. Seen 2026-11-28 with ironsilk 0.9.91 (`tide_runtime.launchers.resume_argv`).

## Done

- **D1.** 2026-11-27 build: session continuity without systemd. `miadi-swarm-tmux` restores the
  tmux sessions at start, and tide brings the agents back. It saves every 15 minutes and on
  `docker stop`, and restarts a server that ends while agents run. The tide snapshot store is
  pruned daily. The image carries the tmux plugins, miadi-kit and `mct`, and fixes the capture root
  (N3).
- **D2.** 2026-11-27, the account (mounted home, so it outlives rebuilds): the kit's marketplace
  (`claude plugin marketplace add jgwill/miadi-orchestration-kit`) and `miadi-session-observability`
  at user scope. Its hooks need jq, perl and python3, all in the image.
