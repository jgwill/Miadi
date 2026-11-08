#!/usr/bin/env bash
# Push the image swarmclaw-swarmclaw-1 runs to Docker Hub, as <swarmclaw version>-<built yyMMddHHmm>
# and as latest. rebuild.sh runs it after miadi-swarm-check passes; it can also run alone.
# Pushing and tagging are the maintaining agent's own acts (AGENTS.md).
#   scripts/push.sh            tag and push
#   scripts/push.sh --dry-run  print the tag only
set -euo pipefail

REPO=jgwill/miadi-swarm
CONTAINER=swarmclaw-swarmclaw-1

image=$(docker inspect "$CONTAINER" --format '{{.Image}}')
upstream=$(docker image inspect "$image" --format '{{index .Config.Labels "org.opencontainers.image.version"}}')
built=$(date -d "$(docker image inspect "$image" --format '{{.Created}}')" +%y%m%d%H%M)
tag=${upstream#v}-$built

echo "$REPO:$tag (image ${image#sha256:}, running in $CONTAINER)"
[ "${1:-}" = --dry-run ] && exit 0
docker tag "$image" "$REPO:$tag"
docker tag "$image" "$REPO:latest"
docker push -q "$REPO:$tag"
docker push -q "$REPO:latest"
