#!/bin/bash
# miadi-build-guard.sh — a production build that can only harm itself.
# Sourced by miadi-refresh.sh and miadi-prod-rebuild.sh. Defines two functions:
#
#   miadi_build_preflight          refuses, saying why, when the host cannot give the build its memory
#   miadi_build_guarded <cmd...>   runs <cmd> in a capped scope, first in line for the OOM killer
#
# Why (eury, 2026-11-29). A plain `next build` grew to 17.1 GB while 46 GB of the host's 56 GB of
# swap were in use. The kernel's global OOM killer chose by score, and Chrome and Zoom raise their own
# by 300: it ended Chrome of the account gmusic at 13:00:36, Zoom at 13:08:26, Chrome at 13:09:08,
# and the build (oom_score_adj 0) only at 13:10:17. A person lost their call and their browser to a
# build. Now a build:
#   1. does not start when MemAvailable + SwapFree is below MIADI_BUILD_MEMORY_NEED;
#   2. runs in a transient systemd user scope capped at MIADI_BUILD_MEMORY_MAX of memory and
#      MIADI_BUILD_SWAP_MAX of swap: past them the kernel ends the build inside its own scope;
#   3. runs at oom_score_adj 1000 (choom), so under host-wide pressure the build goes first.
#
# NODE_OPTIONS=--max-old-space-size is not the cap: Turbopack's memory is native, outside V8's heap.
# Measured on eury for mia (cgroup v2, memory delegated to user@1007.service): a scope with
# MemoryMax=200M and MemorySwapMax=0 ended a node holding 600 MB at 203 MB, "Memory cgroup out of
# memory", oom_score_adj 1000, exit 137, and nothing outside the scope.
#
# Settings (environment; sizes as numfmt --from=iec reads them: 512M, 24G):
#   MIADI_BUILD_MEMORY_NEED   memory + free swap the build needs to start      (default 24G)
#   MIADI_BUILD_MEMORY_MAX    the scope's memory cap, MemoryMax                (default 20G)
#   MIADI_BUILD_SWAP_MAX      the scope's swap cap, MemorySwapMax              (default 8G)
#   MIADI_BUILD_ALLOW_UNCAPPED=1   run at score 1000 without the scope where no user manager answers
# The defaults rest on one measure: 17.1 GB when the build was killed, still compiling. Each guarded
# build prints the scope's peak at its end: correct the defaults from those lines.

_miadi_build_bytes() { numfmt --from=iec "$1" 2>/dev/null; }
_miadi_build_human() { numfmt --to=iec --suffix=B "$1" 2>/dev/null || echo "$1 bytes"; }

miadi_build_preflight() {
    local need_s="${MIADI_BUILD_MEMORY_NEED:-24G}" need avail_kb swap_kb have
    need=$(_miadi_build_bytes "$need_s") || { echo "✗ MIADI_BUILD_MEMORY_NEED=${need_s} is not a size (24G, 512M)" >&2; return 2; }
    avail_kb=$(awk '/^MemAvailable:/{print $2}' /proc/meminfo)
    swap_kb=$(awk '/^SwapFree:/{print $2}' /proc/meminfo)
    have=$(( (avail_kb + swap_kb) * 1024 ))
    if (( have < need )); then
        {
            echo "✗ Not building: this host has $(_miadi_build_human $((avail_kb*1024))) of memory available and $(_miadi_build_human $((swap_kb*1024))) of free swap,"
            echo "  $(_miadi_build_human "$have") in all, and the build needs ${need_s} (MIADI_BUILD_MEMORY_NEED)."
            echo "  Started now, it would push other people's programs out of memory."
            echo "  Retry when memory is free, or after adding a swap file (fallocate, mkswap, swapon)."
        } >&2
        return 1
    fi
    echo "✓ Memory for the build: $(_miadi_build_human "$have") available with free swap, ${need_s} needed"
}

miadi_build_guarded() {
    local mem="${MIADI_BUILD_MEMORY_MAX:-20G}" swap="${MIADI_BUILD_SWAP_MAX:-8G}" unit
    _miadi_build_bytes "$mem" >/dev/null || { echo "✗ MIADI_BUILD_MEMORY_MAX=${mem} is not a size" >&2; return 2; }
    _miadi_build_bytes "$swap" >/dev/null || { echo "✗ MIADI_BUILD_SWAP_MAX=${swap} is not a size" >&2; return 2; }
    command -v choom >/dev/null || { echo "✗ choom is missing (util-linux): the build would not be first in line for the OOM killer" >&2; return 2; }
    : "${XDG_RUNTIME_DIR:=/run/user/$(id -u)}"; export XDG_RUNTIME_DIR
    # Inside the scope: the command at score 1000, then the scope's peak, then the command's exit.
    local report='"$@"; rc=$?; cg=$(sed -n "s/^0:://p" /proc/self/cgroup); peak=$(cat "/sys/fs/cgroup${cg}/memory.peak" 2>/dev/null); [ -n "$peak" ] && echo "  build memory peak: $(numfmt --to=iec --suffix=B "$peak") (scope ${cg##*/})" >&2; exit $rc'
    if systemctl --user show-environment >/dev/null 2>&1; then
        unit="miadi-build-$(date +%y%m%d%H%M%S)-$$"
        echo "→ Build in scope ${unit}.scope: MemoryMax=${mem}, MemorySwapMax=${swap}, oom_score_adj 1000"
        systemd-run --user --scope --quiet --collect --unit="$unit" \
            -p MemoryMax="$mem" -p MemorySwapMax="$swap" \
            -- choom -n 1000 -- bash -c "$report" miadi-build "$@"
    elif [[ "${MIADI_BUILD_ALLOW_UNCAPPED:-}" == 1 ]]; then
        echo "⚠ No systemd user manager for $(id -un): building at oom_score_adj 1000 without a memory cap (MIADI_BUILD_ALLOW_UNCAPPED=1)" >&2
        choom -n 1000 -- bash -c "$report" miadi-build "$@"
    else
        echo "✗ Not building: no systemd user manager answers for $(id -un) (XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR}), so the build cannot be capped." >&2
        echo "  sudo loginctl enable-linger $(id -un), or MIADI_BUILD_ALLOW_UNCAPPED=1 to build at score 1000 alone." >&2
        return 2
    fi
}
