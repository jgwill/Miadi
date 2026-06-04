#!/bin/bash
# .github-hooks/handlers/root_decompose_helpers.sh
# Shared helpers for caller-owned root PDE UUID management in the milestone hook.
#
# Provides:
#   is_synthetic_root_pde_id <id>
#       Returns 0 if the ID is a synthetic placeholder (milestone-root-*).
#       Returns 1 if the ID looks like a real miaco UUID.
#
#   check_pde_materialized <workspace_path> <uuid>
#       Returns 0 if <workspace_path>/.pde/<uuid>/ directory exists.
#       Returns 1 otherwise.
#
#   mint_uuid_v4
#       Prints a lowercase v4 UUID to stdout.
#       Uses uuidgen if available, falls back to /proc/sys/kernel/random/uuid.
#
#   should_skip_root_decomposition <existing_root_pde_id>
#       Returns 0 (skip) when the existing root PDE ID is already a real UUID,
#       meaning a prior decomposition succeeded — don't re-run on replay.
#       Returns 1 (proceed) when the ID is synthetic or empty.

# Returns 0 (true) if the given ID is a synthetic milestone-root placeholder.
is_synthetic_root_pde_id() {
    local id="$1"
    case "$id" in
        milestone-root-*) return 0 ;;
        *) return 1 ;;
    esac
}

# Returns 0 if the PDE directory for <uuid> exists in <workspace_path>/.pde/.
# Accepts either an exact match (<uuid>/) or any dir whose name contains the
# UUID — Miadi typically creates dirs as YYMMDDHHMM--<uuid>.
check_pde_materialized() {
    local workspace_path="$1"
    local uuid="$2"
    local pde_dir="${workspace_path}/.pde"
    # Fast path: exact match
    [ -d "${pde_dir}/${uuid}" ] && return 0
    # Slow path: any subdir whose name contains the UUID (e.g. timestamp-prefixed)
    local found
    found=$(find "${pde_dir}" -maxdepth 1 -type d -name "*${uuid}*" 2>/dev/null | head -1)
    [ -n "$found" ]
}

# Prints a lowercase v4 UUID. Prefers uuidgen; falls back through kernel random,
# python3, python, then a pure od+awk last resort (no sed — sed back-refs > \9
# are implementation-defined and broken on most platforms for this pattern).
mint_uuid_v4() {
    if command -v uuidgen >/dev/null 2>&1; then
        uuidgen | tr '[:upper:]' '[:lower:]'
    elif [ -r /proc/sys/kernel/random/uuid ]; then
        cat /proc/sys/kernel/random/uuid
    elif command -v python3 >/dev/null 2>&1; then
        python3 -c 'import uuid; print(uuid.uuid4())'
    elif command -v python >/dev/null 2>&1; then
        python -c 'import uuid; print(uuid.uuid4())'
    else
        # True last resort: od from /dev/urandom, formatted with awk.
        # Sets version nibble to 4 (char 13→'4') and variant to 1 (char 17→'8').
        # POSIX awk substr is used — no GNU extensions required.
        od -An -N16 -tx1 /dev/urandom 2>/dev/null \
          | tr -d ' \t\n' \
          | awk '{ h = $0; print substr(h,1,8) "-" substr(h,9,4) "-4" substr(h,14,3) "-8" substr(h,18,3) "-" substr(h,21,12) }'
    fi
}

# Returns 0 (skip decomposition) if existing_root_pde_id is a real miaco UUID.
# Returns 1 (proceed) if it's synthetic or empty.
should_skip_root_decomposition() {
    local existing_root_pde_id="$1"
    if [ -z "$existing_root_pde_id" ]; then
        return 1
    fi
    if is_synthetic_root_pde_id "$existing_root_pde_id"; then
        return 1
    fi
    return 0
}
