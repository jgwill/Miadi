FROM ghcr.io/swarmclawai/swarmclaw:latest

USER root

# Host identity on gaia:
#   mia:x:1007:1008:Mia D.Isabelle,,,:/home/mia:/bin/bash
#   jgi:x:1000:1000:Jean Guillaume Isabelle,,,:/home/jgi:/bin/bash
#   bears:x:1111:...,jgi,mia,...
# The ids are fixed, not arbitrary. Every bind mount in docker-compose.yml is mia:bears 0770
# (and /home/mia/.hermes/skills is mia:mia 0700), so uid 1007 / gid 1008 / gid 1111 must match
# the host exactly for the container to read and write them. Running as this user is also what
# lets the Claude CLI use --dangerously-skip-permissions, which it refuses under root.
ARG MIA_UID=1007
ARG MIA_GID=1008
ARG BEARS_GID=1111
ARG JGI_UID=1000
ARG JGI_GID=1000

# The second half of the list is what a person or an agent needs in a shell here: network
# diagnostics (ping, dig, traceroute, mtr, ss, nc, socat, tcpdump, wget, rsync), editors (vim,
# nano) and terminal tools, and openssh-server for the sshd miadi-swarm-entrypoint starts.
# tmux is not listed: miadi-tmux, from the factory below, is the tmux here, and it conflicts with
# the distribution's.
RUN apt-get update \
    && apt-get install -y \
      git \
      curl \
      unzip \
      ca-certificates \
      openssh-client \
      jq \
      sqlite3 \
      procps \
      iproute2 \
      netcat-openbsd \
      gh \
      sudo \
      python3 \
      make \
      g++ \
      iputils-ping \
      dnsutils \
      net-tools \
      traceroute \
      mtr-tiny \
      socat \
      tcpdump \
      telnet \
      wget \
      rsync \
      vim \
      nano \
      less \
      htop \
      tree \
      file \
      lsof \
      ripgrep \
      zip \
      xz-utils \
      bash-completion \
      ncurses-term \
      man-db \
      openssh-server \
    && rm -rf /var/lib/apt/lists/*

# The base image (node:22-slim) ships node:x:1000:1000, which is exactly jgi's host uid/gid.
# Nothing here runs as node, so the ids are freed first — otherwise useradd fails
# "UID 1000 is not unique" and the build stops.
#
# Primary group is bears, not mia: the mounts are mia:bears 0770, so everything the agents
# author has to land as mia:bears for the other bears members on the host to reach it.
# The mia group (1008) is kept as a supplementary group to match the host account.
#
# jgi (1000) is declared for name resolution only — the container never runs as jgi, and the
# entry grants no access. It exists so the 37799 jgi-owned files under /workspace/repos and
# the jgi:jgi subtrees under /b/trading render as names instead of bare uids. No home is
# created; /home/jgi/.hermes/skills is a bind mount the daemon makes.
RUN if id -u node >/dev/null 2>&1; then userdel node; fi \
    && if getent group node >/dev/null 2>&1; then groupdel node; fi \
    && rm -rf /home/node \
    && groupadd -g "${MIA_GID}" mia \
    && groupadd -g "${BEARS_GID}" bears \
    && useradd -u "${MIA_UID}" -g bears -G mia \
         -d /home/mia -s /bin/bash -c 'Mia D.Isabelle,,,' -m mia \
    && groupadd -g "${JGI_GID}" jgi \
    && useradd -u "${JGI_UID}" -g jgi -G bears \
         -d /home/jgi -s /bin/bash -c 'Jean Guillaume Isabelle,,,' -M jgi

# The Miadi factory, from the apt repository the kit publishes to (jgwill/miadi-orchestration-kit,
# packages/miadi/deb): the host settings, tide and the review loop, tmux 3.7c, the chronicle's
# host services, and the chronicle's commands and MCP servers. This is the same
# `apt install miadi` a new host runs. FACTORY_REFRESH changes nothing in the image; pass a new
# value (rebuild.sh passes the repository's Packages hash) to take a newly published version.
# Without --no-install-recommends, xdg-utils (a miadi-terminal dependency) brings X11 and Mesa.
# miadi-kit gives `miadi-kit update`, which moves the kit's plugins in every harness here (claude,
# codex, copilot, pi). python3-venv is miadi-tide's: its postinst builds the tide runtime's venv.
#
# MIADI_SESSIONDATA_ROOT is set in /etc/miadi/miadi.env because env.sh's default is /src/_sessiondata
# when /src exists and ~/_sessiondata otherwise, and the container has no /src. The shared capture
# is mounted at /a/src/_sessiondata (docker-compose.yml). Without it, any shell that loads env.sh
# without the env file's value (a login shell from `env -i`, a launcher that sources env.sh again)
# captures its sessions into the swarm's own home, where gaia's tools and tide's bindings never
# look. On 2026-11-27 a Claude session here had MIADI_SESSIONDATA_ROOT=/home/mia/_sessiondata.
ARG FACTORY_REFRESH=
RUN curl -fsSL https://apt.sanctuaireagentique.com/sanctuaire-agentique.gpg \
      -o /usr/share/keyrings/sanctuaire-agentique.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/sanctuaire-agentique.gpg] https://apt.sanctuaireagentique.com stable main" \
      > /etc/apt/sources.list.d/sanctuaire-agentique.list \
    && echo "factory refresh: ${FACTORY_REFRESH:-none}" \
    && apt-get update \
    && apt-get install -y --no-install-recommends python3-venv miadi miadi-chronicle-client miadi-kit \
    && miadi-config set MIADI_SESSIONDATA_ROOT /a/src/_sessiondata \
    && rm -rf /var/lib/apt/lists/*

# The tmux plugins session continuity loads (miadi-terminal's session-continuity.conf):
# tmux-resurrect saves and restores the sessions, tmux-continuum restores at server start, tpm
# loads them. On a host `miadi-terminal enable restore` clones them into ~/.tmux/plugins; here the
# home is a mount, so the image holds them, pinned, and miadi-swarm-tmux links them into the home.
# tmux-resurrect's commit is the one repair-save.sh was written against (upstream master cff343c).
ARG TPM_COMMIT=e261deb1b47614eed3400089ce7197dc68acc4eb
ARG TMUX_RESURRECT_COMMIT=cff343cf9e81983d3da0c8562b01616f12e8d548
ARG TMUX_CONTINUUM_COMMIT=0698e8f4b17d6454c71bf5212895ec055c578da0
RUN set -e; d=/usr/share/miadi-swarm/tmux-plugins; mkdir -p "$d"; \
    for p in "tpm $TPM_COMMIT" "tmux-resurrect $TMUX_RESURRECT_COMMIT" "tmux-continuum $TMUX_CONTINUUM_COMMIT"; do \
      set -- $p; \
      git -c init.defaultBranch=main init -q "$d/$1"; \
      git -C "$d/$1" fetch -q --depth 1 "https://github.com/tmux-plugins/$1" "$2"; \
      git -C "$d/$1" checkout -q FETCH_HEAD; \
      echo "$1 https://github.com/tmux-plugins/$1 $2" >> "$d/SOURCE"; \
    done; \
    test -x "$d/tmux-resurrect/scripts/save.sh" && test -x "$d/tpm/tpm"

# Global CLIs are installed as root, then handed to mia below so she can upgrade them.
# allow-git and allow-scripts are set in the global npmrc (not root's ~/.npmrc) so mia inherits
# them. npm 12 blocks install scripts by default; without allow-scripts, an upgrade of
# @anthropic-ai/claude-code skips install.cjs and leaves the stub in place of the native binary.
# passages, @miadi/inquiry-weave, @miadi/hooks-core, @miadi/hooks-interpreter and
# @miadi/plan-insight come from the factory above (miadi-chronicle-client and -server), at the
# kit's pins. An npm -g copy here would sit earlier on PATH and run instead.
# @miadi/chronicle-tui is not in the factory: it gives `miadi-chronicle` and `mct` (miadi-chronicle
# teams), which start an agent seat as a named tmux session on a team, the seats tide brings back
# after a restore. Its own @miadi/* dependencies stay nested and put nothing on PATH.
RUN npm install -g npm@12.0.2 \
    && npm config set allow-git all --global \
    && npm config set allow-scripts @anthropic-ai/claude-code --global \
    && npm install -g --include=optional \
      @github/copilot \
      @earendil-works/pi-coding-agent \
      @openai/codex \
      @anthropic-ai/claude-code \
      @miadi/episodic-memory-schema \
      @miadi/chronicle-tui

# From here the image belongs to mia. Set after the root npm layers so root's npm cache does
# not land in mia's home.
ENV HOME=/home/mia
ENV PATH="/home/mia/.local/bin:${PATH}"

# /app must be chowned recursively, not just at the top: the base image leaves paths such as
# /app/public/branding unreadable to anyone but root, and the app scandirs them on boot.
RUN mkdir -p /app/data /home/mia/.local/bin \
    && chown -R mia:bears /app \
    && chown -R mia:bears /home/mia

# @anthropic-ai/claude-code is a stub; install.cjs fetches the platform-native binary into
# $HOME/.local/bin. Run it as mia so the launcher belongs to the user that runs the app.
# @anthropic-ai/claude-code is a stub: npm links /usr/local/bin/claude to the package's own
# bin/claude.exe, and install.cjs replaces that file with the platform-native binary. It must
# run as root (it writes inside /usr/local), and the npm link must be left alone. Verified as
# mia, since that is the user the app runs as.
RUN node "$(npm root -g)/@anthropic-ai/claude-code/install.cjs" \
    && chown -R mia:bears /home/mia \
    && runuser -u mia -- claude --version

# mia becomes root without a password. The container runs as uid 1007, so installing an apt
# package, editing a file under /etc or fixing a root-owned path otherwise needs a rebuild or a
# `docker exec -u 0` from the host. sudo keeps that inside the container, where the agents work.
RUN printf 'mia ALL=(ALL:ALL) NOPASSWD: ALL\nDefaults:mia !requiretty\n' > /etc/sudoers.d/mia \
    && chmod 0440 /etc/sudoers.d/mia \
    && visudo -c -q \
    && runuser -u mia -- sudo -n id -u

# Legacy-path safety net. Everything the app stored while it ran as root holds absolute
# /root/... paths (session.cwd, task dirs, codex session homes). mia's home is the mounted
# one, so /root becomes a symlink to it and every one of those paths resolves instead of
# throwing "Directory not found". Nothing runs as real root at runtime.
RUN rm -rf /root && ln -s /home/mia /root

# /src is /a/src, as on the factory's hosts (binscripts' bash_env_common says so of Eury). A shell
# that loads /opt/binscripts chooses the capture root only by whether /src exists, over any value
# already set, so without the link its sessions captured into ~/_sessiondata (2026-11-27). Only the
# mounted parts of /a/src are here; a /src path for anything else resolves to nothing, as before.
RUN ln -s /a/src /src

# mia owns the npm global prefix. Without this the CLIs installed above are root-owned and
# every self-update fails with "no write permission to npm prefix" — Claude Code's auto-update,
# `npm install -g` of any of the others, and `npm outdated -g`. /usr/local/etc holds the global
# npmrc, so she can set her own npm config too. The chown is the last root layer, so it covers
# everything the installs left behind, including install.cjs's native binary.
RUN chown -R mia:bears \
      /usr/local/lib/node_modules /usr/local/bin /usr/local/share /usr/local/etc \
    && runuser -u mia -- npm install -g @anthropic-ai/claude-code \
    && runuser -u mia -- claude --version

# sshd runs as mia on MIADI_SWARM_SSH_PORT (2222), started by miadi-swarm-entrypoint before the
# upstream entrypoint. miadi-swarm-tmux is session continuity without systemd: the entrypoint
# runs its supervise at start and its save on stop. miadi-swarm-check is the check rebuild.sh
# runs: the tools, the sshd, the factory and session continuity. /etc/profile.d/miadi-swarm.sh
# gives an ssh login the container's environment.
# File by file: copying the rootfs/ tree would give /usr, /etc and /usr/local/bin the checkout's
# directory modes (0770 on gaia) and leave them closed to every other user.
COPY --chmod=0755 rootfs/usr/local/bin/miadi-swarm-entrypoint rootfs/usr/local/bin/miadi-swarm-check \
     rootfs/usr/local/bin/miadi-swarm-tmux /usr/local/bin/
COPY --chmod=0644 rootfs/etc/ssh/miadi-swarm.sshd_config /etc/ssh/
COPY --chmod=0644 rootfs/etc/profile.d/miadi-swarm.sh /etc/profile.d/

USER mia
WORKDIR /app
EXPOSE 2222
ENTRYPOINT ["miadi-swarm-entrypoint"]
# Setting ENTRYPOINT clears the base image's CMD, so it is stated again.
CMD ["node", "server.js"]
