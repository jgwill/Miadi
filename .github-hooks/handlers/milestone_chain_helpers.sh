#!/usr/bin/env bash
# milestone_chain_helpers.sh
# What runs after a milestone's root decomposition, in episode 549's chain
# (miadi-chronicle 2026-09-30-episode-549-a-milestone-enters-the-circle,
# requirements-draft.md): C10 refuses an empty decomposition, C3 asks the
# medicine wheel's memory about the PDE's open items.
#
# Sourced by .github-hooks/milestone. Ref: jgwill/Miadi#239, jgwill/Miadi#770

MILESTONE_CHAIN_HELPERS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Print the path of a PDE's JSON record, or nothing when it is not on disk.
# Folders are named <uuid> or YYMMDDHHmm--<uuid>.
pde_json_path() {
    local workspace_path="$1"
    local uuid="$2"
    local dir
    dir=$(find "${workspace_path}/.pde" -maxdepth 1 -type d -name "*${uuid}" 2>/dev/null | head -1)
    [ -n "$dir" ] && [ -f "${dir}/pde-${uuid}.json" ] && printf '%s\n' "${dir}/pde-${uuid}.json"
}

# C10. Return 0 when the PDE holds something: at least one item in a
# direction or in the action stack. An empty record, a missing record or an
# unreadable one returns 1. miaco can exit 0 on an empty decomposition
# (mia-co 0.18.2 on milestone 1's 7996-byte prompt, 2026-09-30), so neither
# the exit code nor the folder is proof.
pde_has_content() {
    local json
    json=$(pde_json_path "$1" "$2") || return 1
    [ -n "$json" ] || return 1
    local count
    count=$(jq -r '
      (.result // {}) as $r
      | ([($r.directions // {})[]? | length] | add // 0) + (($r.actionStack // []) | length)
    ' "$json" 2>/dev/null) || return 1
    [ -n "$count" ] && [ "$count" -gt 0 ] 2>/dev/null
}

# Print the chronicle episodes a text names, one directory name per line.
# A name counts when it resolves to exactly one folder under
# MIADI_CHRONICLE_ROOT: a full folder name, "episode 548", "ep548",
# "ep 548", "miadi-chronicle:548" or the address "miadi-chronicle://548".
# Which episode a milestone belongs to is not decided (Q5 in episode 549),
# so the milestone's own words decide here.
episodes_named_in() {
    local text="$1"
    local root="${MIADI_CHRONICLE_ROOT:-}"
    [ -n "$root" ] && [ -d "$root" ] || return 0
    {
        printf '%s\n' "$text" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}-episode-[0-9]+-[a-z0-9-]*[a-z0-9]' \
          | while read -r name; do [ -d "${root}/${name}" ] && printf '%s\n' "$name"; done
        printf '%s\n' "$text" | grep -oiE '(\bepisode[ -]?|\bep[ -]?|miadi-chronicle:(//)?)[0-9]{1,4}\b' \
          | grep -oE '[0-9]+$' | sed 's/^0*//' | sort -un \
          | while read -r n; do
                [ -n "$n" ] || continue
                local hits
                hits=$(find "$root" -maxdepth 1 -type d -regex ".*/[0-9-]*-episode-0*${n}-.*" -printf '%f\n' 2>/dev/null)
                [ "$(printf '%s' "$hits" | grep -c .)" -eq 1 ] && printf '%s\n' "$hits"
            done
    } | sort -u
}

# C12. Print the chronicle episodes whose manifest names what a text names, one
# directory name per line: issue references (owner/repo#N), repositories (owner/repo,
# when the chronicle already references that owner), npm packages (@scope/name), PyPI
# projects and UUIDs such as a review's. The milestone's own repository is left out as
# a bare name, since most episodes about its work name it. Episodes are ranked by how
# many distinct names they share with the text, newest first on a tie, and at most
# MILESTONE_SCOPE_MAX (default 8) are printed. A milestone's own circle is new and holds
# nothing about its subject, so this is where the subject's memory is found.
# Usage: episodes_about <text> [own owner/repo]
episodes_about() {
    local text="$1" own_repo="${2:-}"
    local root="${MIADI_CHRONICLE_ROOT:-}"
    [ -n "$root" ] && [ -d "$root" ] || return 0
    local max="${MILESTONE_SCOPE_MAX:-8}"
    local owners names
    owners=$(cat "$root"/*/episode.yaml 2>/dev/null \
        | grep -oE '[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+#[0-9]+' | cut -d/ -f1 | sort -u)
    names=$(
        {
            printf '%s\n' "$text" | grep -oE '[A-Za-z0-9_-]+/[A-Za-z0-9_.-]*[A-Za-z0-9_-](#[0-9]+)?' \
              | while IFS= read -r ref; do
                    case "$ref" in
                        *#*) printf '%s\n' "$ref" ;;
                        *) printf '%s\n' "$owners" | grep -qxF "${ref%%/*}" && printf '%s\n' "$ref" ;;
                    esac
                done
            printf '%s\n' "$text" | grep -oE '@[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._-]*[a-z0-9]'
            printf '%s\n' "$text" | grep -oE 'pypi\.org/project/[A-Za-z0-9._-]*[A-Za-z0-9]' | sed 's#.*/##'
            printf '%s\n' "$text" | grep -oiE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
        } | sort -u | grep -vixF -- "${own_repo:-/}"
    )
    [ -n "$names" ] || return 0
    printf '%s\n' "$names" | while IFS= read -r name; do
        local pattern
        pattern=$(printf '%s' "$name" | sed 's/[.]/\\./g')
        grep -liE "(^|[^A-Za-z0-9_.@/-])${pattern}([^A-Za-z0-9_-]|$)" "$root"/*/episode.yaml 2>/dev/null \
          | while IFS= read -r f; do basename "$(dirname "$f")"; done
    done | sort | uniq -c | sort -k1,1nr -k2,2r | head -n "$max" | awk '{print $2}'
}

# C3. Ask the wheel about each open item of a PDE. miaco reads MW_API_URL,
# Miadi's environment names the chronicle wheel MIADI_CHRONICLE_MW_URL, so it
# is handed over on this one command and never exported.
# Usage: run_pde_memory_resolve <miaco bin> <workspace> <uuid> [within...]
run_pde_memory_resolve() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3"
    shift 3
    local wheel="${MIADI_CHRONICLE_MW_URL:-}"
    if [ -z "$wheel" ]; then
        echo "MIADI_CHRONICLE_MW_URL is not set" >&2
        return 2
    fi
    local args=(memory resolve --pde "$uuid" -e claude -w "$workspace_path")
    [ "$#" -gt 0 ] && args+=(--within "$@")
    (cd "$workspace_path" && MW_API_URL="$wheel" "$miaco_bin" "${args[@]}")
}

# Print "answered=N inferred=N open=N" from a PDE's memory-resolution.json.
pde_memory_counts() {
    local json
    json=$(pde_json_path "$1" "$2") || return 1
    [ -n "$json" ] || return 1
    local resolution
    resolution="$(dirname "$json")/memory-resolution.json"
    [ -f "$resolution" ] || return 1
    jq -r '
      [.items[]?.status] as $s
      | "answered=\([$s[] | select(. == "answered")] | length) inferred=\([$s[] | select(. == "inferred")] | length) open=\([$s[] | select(. == "open")] | length)"
    ' "$resolution"
}

# C3 as the milestone hook runs it after "✅ Root PDE", and as anyone can run
# it by hand on an existing root: scope from the episodes the description
# names and (C12) the episodes about what it names, resolve, log the counts.
# Usage: milestone_memory_step <miaco bin> <workspace> <uuid> <description> <log file> [own owner/repo]
milestone_memory_step() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" description="$4" log_file="$5" own_repo="${6:-}"
    local named=() about=() within=()
    mapfile -t named < <(episodes_named_in "$description")
    mapfile -t about < <(episodes_about "$description" "$own_repo")
    mapfile -t within < <(printf '%s\n' "${named[@]}" "${about[@]}" | grep . | awk '!seen[$0]++')
    echo "   🪶 Memory resolve for $uuid within: ${named[*]:-no episode named in the description}" | tee -a "$log_file"
    echo "   🪶 Scope widened (C12) with episodes about what it names: ${about[*]:-none found}" | tee -a "$log_file"
    local out rc counts
    out=$(run_pde_memory_resolve "$miaco_bin" "$workspace_path" "$uuid" "${within[@]}" 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ] && counts=$(pde_memory_counts "$workspace_path" "$uuid"); then
        echo "   🪶 Memory resolve: $counts ($(dirname "$(pde_json_path "$workspace_path" "$uuid")")/memory-resolution.md)" | tee -a "$log_file"
        return 0
    fi
    echo "   ⚠️  Memory resolve failed for $uuid (exit $rc)" | tee -a "$log_file"
    echo "   📄 miaco output: $out" >> "$log_file"
    return 1
}

# C3b. Ask Jev who can settle each inferred or open item of a PDE's memory
# resolution (author, circle or agent) and whether each inference is about the
# milestone's subject. milestone_routing.mjs writes memory-routing.json beside
# memory-resolution.json; with no key, no decider or no resolution it writes
# nothing and the step is logged as skipped. Ref: jgwill/Miadi#770
# Usage: milestone_routing_step <workspace> <uuid> <title> <description> <log file>
milestone_routing_step() {
    local workspace_path="$1" uuid="$2" title="$3" description="$4" log_file="$5"
    local json resolution out rc
    json=$(pde_json_path "$workspace_path" "$uuid")
    resolution="${json:+$(dirname "$json")/memory-resolution.json}"
    out=$(MILESTONE_TITLE="$title" MILESTONE_DESCRIPTION="$description" \
        "${MIADI_NODE_BIN:-node}" "$MILESTONE_CHAIN_HELPERS_DIR/milestone_routing.mjs" \
        --resolution "${resolution:-none}" 2>&1)
    rc=$?
    case "$rc" in
        0) echo "   🧭 Routing for $uuid: $out" ;;
        3|4|5) echo "   ⏭️  Routing for $uuid $out" ;;
        *) echo "   ⚠️  Routing failed for $uuid (exit $rc): $out" ;;
    esac | tee -a "$log_file"
    return "$rc"
}
