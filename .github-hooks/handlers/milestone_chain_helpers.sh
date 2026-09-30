#!/usr/bin/env bash
# milestone_chain_helpers.sh
# What runs after a milestone's root decomposition, in episode 549's chain
# (miadi-chronicle 2026-09-30-episode-549-a-milestone-enters-the-circle,
# requirements-draft.md): C10 refuses an empty decomposition, C3 asks the
# medicine wheel's memory about the PDE's open items.
#
# Sourced by .github-hooks/milestone. Ref: jgwill/Miadi#239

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
# "ep 548" or "miadi-chronicle:548". Which episode a milestone belongs to is
# not decided (Q5 in episode 549), so the milestone's own words decide here.
episodes_named_in() {
    local text="$1"
    local root="${MIADI_CHRONICLE_ROOT:-}"
    [ -n "$root" ] && [ -d "$root" ] || return 0
    {
        printf '%s\n' "$text" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}-episode-[0-9]+-[a-z0-9-]*[a-z0-9]' \
          | while read -r name; do [ -d "${root}/${name}" ] && printf '%s\n' "$name"; done
        printf '%s\n' "$text" | grep -oiE '(\bepisode[ -]?|\bep[ -]?|miadi-chronicle:)[0-9]{1,4}\b' \
          | grep -oE '[0-9]+$' | sed 's/^0*//' | sort -un \
          | while read -r n; do
                [ -n "$n" ] || continue
                local hits
                hits=$(find "$root" -maxdepth 1 -type d -regex ".*/[0-9-]*-episode-0*${n}-.*" -printf '%f\n' 2>/dev/null)
                [ "$(printf '%s' "$hits" | grep -c .)" -eq 1 ] && printf '%s\n' "$hits"
            done
    } | sort -u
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
# names, resolve, log the counts.
# Usage: milestone_memory_step <miaco bin> <workspace> <uuid> <description> <log file>
milestone_memory_step() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" description="$4" log_file="$5"
    local within=()
    mapfile -t within < <(episodes_named_in "$description")
    echo "   🪶 Memory resolve for $uuid within: ${within[*]:-no episode named in the description}" | tee -a "$log_file"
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
