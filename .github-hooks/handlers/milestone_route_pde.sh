#!/usr/bin/env bash
# milestone_route_pde.sh <PDE folder>
# The router `miaco memory loop --route-cmd` runs on one PDE folder: Jev's routing of the
# folder's memory-resolution.json (milestone_routing.mjs, jgwill/Miadi#770), which writes
# memory-routing.json beside it. With no key, no decider or no resolution (exit 3, 4 or 5)
# there is nothing to route: it writes nothing and exits 0, so the pass goes on without
# routing, as milestone_routing_step logs it skipped. Reads MILESTONE_TITLE and
# MILESTONE_DESCRIPTION.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
folder="${1:?usage: milestone_route_pde.sh <PDE folder>}"
"${MIADI_NODE_BIN:-node}" "$here/milestone_routing.mjs" --resolution "$folder/memory-resolution.json"
rc=$?
case "$rc" in
    3|4|5) echo "routing skipped (exit $rc)" >&2; exit 0 ;;
    *) exit "$rc" ;;
esac
