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

# Global CLIs are installed as root, then handed to mia below so she can upgrade them.
# allow-git and allow-scripts are set in the global npmrc (not root's ~/.npmrc) so mia inherits
# them. npm 12 blocks install scripts by default; without allow-scripts, an upgrade of
# @anthropic-ai/claude-code skips install.cjs and leaves the stub in place of the native binary.
RUN npm install -g npm@12.0.2 \
    && npm config set allow-git all --global \
    && npm config set allow-scripts @anthropic-ai/claude-code --global \
    && npm install -g --include=optional \
      @github/copilot \
      @earendil-works/pi-coding-agent \
      @openai/codex \
      @anthropic-ai/claude-code \
      passages \
      @miadi/inquiry-weave \
      @miadi/episodic-memory-schema \
      @miadi/hooks-interpreter \
      @miadi/hooks-core \
      @miadi/plan-insight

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

# mia owns the npm global prefix. Without this the CLIs installed above are root-owned and
# every self-update fails with "no write permission to npm prefix" — Claude Code's auto-update,
# `npm install -g` of any of the others, and `npm outdated -g`. /usr/local/etc holds the global
# npmrc, so she can set her own npm config too. The chown is the last root layer, so it covers
# everything the installs left behind, including install.cjs's native binary.
RUN chown -R mia:bears \
      /usr/local/lib/node_modules /usr/local/bin /usr/local/share /usr/local/etc \
    && runuser -u mia -- npm install -g @anthropic-ai/claude-code \
    && runuser -u mia -- claude --version

USER mia
WORKDIR /app
