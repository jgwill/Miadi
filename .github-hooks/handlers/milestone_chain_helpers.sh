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
# Folders are named <uuid> or YYMMDDHHmm--<uuid>; an issue's child sits inside its root's folder.
pde_json_path() {
    local workspace_path="$1"
    local uuid="$2"
    local dir
    dir=$(find "${workspace_path}/.pde" -maxdepth 4 -type d -name "*${uuid}" 2>/dev/null | head -1)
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

# A8, Q5 and D9 of episode 549, answered 2026-10-28: each milestone has its own
# episode. Mint it through the episode door, whose Root Circle opens held by the
# Factory with the episode's author seated; name the circle's main ceremony on the
# chain so the milestone's turns land there; record the root PDE in the episode's
# manifest, and on the wheel as the node pde:<uuid> with an opening ceremony in the
# Root Circle. Memory leaves that opening out of the PDE's own scope (W11), so the
# decomposition never answers itself. Sets MILESTONE_EPISODE and MILESTONE_CIRCLE.
# Usage: milestone_episode_step <workspace> <uuid> <owner/repo> <number> <title> <description> <log file>
milestone_episode_step() {
    local workspace_path="$1" uuid="$2" repo="$3" number="$4" title="$5" description="$6" log_file="$7"
    local api="${MIADI_API:-http://localhost:3335}" wheel="${MIADI_CHRONICLE_MW_URL:-}"
    local auth="Authorization: Bearer ${MIADI_API_TOKEN_WRITER:-}"
    local url="https://github.com/${repo}/milestone/${number}"
    local goal="${description:-The milestone ${title} of ${repo} is decomposed, resolved from memory and worked in this episode.}"
    MILESTONE_EPISODE="" MILESTONE_CIRCLE=""
    local minted ceremony
    minted=$(curl -s -m 110 -X POST "${api}/api/chronicle/episodes" -H "Content-Type: application/json" -H "$auth" \
        -d "$(jq -n --arg title "$title" --arg goal "$(printf '%s' "$goal" | head -c 1200)" --arg ref "$url" \
            '{title: $title, goal: $goal, references: [$ref]}')")
    MILESTONE_EPISODE=$(printf '%s' "$minted" | jq -r '.identity.name // empty' 2>/dev/null)
    if [ -z "$MILESTONE_EPISODE" ]; then
        echo "   ⚠️  Milestone episode not minted: $(printf '%s' "$minted" | jq -r '.message // .error // .' 2>/dev/null | head -c 300)" | tee -a "$log_file"
        return 1
    fi
    MILESTONE_CIRCLE=$(printf '%s' "$minted" | jq -r '.mainCircle.circle.id // empty')
    ceremony=$(printf '%s' "$minted" | jq -r '.mainCircle.ceremony.id // empty')
    echo "   📖 Milestone episode: miadi-chronicle://$(printf '%s' "$minted" | jq -r '.identity.number // "?"') ($MILESTONE_EPISODE), Root Circle ${MILESTONE_CIRCLE:-owed: $(printf '%s' "$minted" | jq -r '.mainCircle.reason // "no reason given"')}" | tee -a "$log_file"

    if [ -n "$ceremony" ]; then
        local named
        named=$(curl -s -X POST "${api}/api/pde/milestone-chain" -H "Content-Type: application/json" -H "$auth" \
            -d "$(jq -n --arg r "$repo" --argjson n "$number" --arg c "$ceremony" --arg k "$MILESTONE_CIRCLE" \
                '{action: "name-circle", repository: $r, milestoneNumber: $n, ceremonyId: $c, circleId: $k}')")
        [ "$(printf '%s' "$named" | jq -r '.success // false' 2>/dev/null)" = "true" ] \
            || echo "   ⚠️  name-circle: $(printf '%s' "$named" | jq -r '.message // .error // .' 2>/dev/null | head -c 300)" | tee -a "$log_file"
    fi

    milestone_pde_record_step "$workspace_path" "$uuid" "$repo" "$number" "$title" "$MILESTONE_EPISODE" "$MILESTONE_CIRCLE" "$log_file"
    return 0
}

# C1 and C6. Record a PDE of the milestone (its root, or an issue's child) in the
# milestone's episode manifest, and on the wheel as the node pde:<uuid> with an
# opening ceremony in the milestone's circle. Memory leaves that opening out of
# the PDE's own scope (W11), so the decomposition never answers itself.
# Usage: milestone_pde_record_step <workspace> <uuid> <owner/repo> <number> <title> <episode dir> <circle id> <log file>
milestone_pde_record_step() {
    local workspace_path="$1" uuid="$2" repo="$3" number="$4" title="$5" episode="$6" circle="$7" log_file="$8"
    local api="${MIADI_API:-http://localhost:3335}" wheel="${MIADI_CHRONICLE_MW_URL:-}"
    local auth="Authorization: Bearer ${MIADI_API_TOKEN_WRITER:-}"
    local url="https://github.com/${repo}/milestone/${number}"
    local json folder attached
    json=$(pde_json_path "$workspace_path" "$uuid")
    folder="${json#"$workspace_path"/}"
    folder="${folder%/*}"
    if [ -n "$episode" ]; then
        attached=$(curl -s -m 110 -X POST "${api}/api/chronicle/episodes/${episode}/pdes" -H "Content-Type: application/json" -H "$auth" \
            -d "$(jq -n --arg p "$uuid" --arg r "$repo" --arg path "$folder" --arg t "$title" '{pde: $p, repo: $r, path: $path, title: $t}')")
        printf '%s' "$attached" | jq -e '.error' >/dev/null 2>&1 \
            && echo "   ⚠️  PDE not recorded in the episode: $(printf '%s' "$attached" | jq -r '.message // .error' | head -c 300)" | tee -a "$log_file"
    fi
    [ -n "$wheel" ] || return 0
    local node="pde:${uuid}" node_uri
    node_uri=$(jq -rn --arg n "$node" '$n | @uri')
    if ! curl -sf "${wheel}/api/nodes/${node_uri}" >/dev/null; then
        curl -sf -X POST "${wheel}/api/nodes" -H "Content-Type: application/json" \
            -d "$(jq -n --arg id "$node" --arg u "$uuid" --arg t "$title" --arg r "$repo" --argjson n "$number" --arg path "$folder" --arg e "$episode" \
                '{id: $id, name: ("PDE — " + $t), type: "knowledge", direction: "east",
                  metadata: {kind: "miadi_pde", pde_id: $u, repository: $r, path: $path, milestone: $n, episode_path: $e}}')" >/dev/null \
            || echo "   ⚠️  The wheel refused the node $node" | tee -a "$log_file"
    fi
    if [ -n "$circle" ]; then
        local opened circle_uri
        circle_uri=$(jq -rn --arg c "$circle" '$c | @uri')
        opened=$(curl -s -X POST "${api}/api/circles/${circle_uri}/ceremonies" -H "Content-Type: application/json" -H "$auth" \
            -d "$(jq -n --arg t "$title" --arg url "$url" --arg e "$episode" --arg s "$node" \
                '{type: "opening", direction: "east", intention: ("The decomposition of " + $t + " (" + $url + ")"), subject_id: $s} + (if $e == "" then {} else {episode_path: $e} end)')")
        echo "   📌 PDE on the wheel: $node, opening ceremony $(printf '%s' "$opened" | jq -r '.ceremony.id // .id // ("not opened: " + (.error // "unknown"))' 2>/dev/null)" | tee -a "$log_file"
    fi
}

# The milestone's circle and episode, from the chain (name-circle) and the circle's node.
# Sets MILESTONE_CIRCLE and MILESTONE_EPISODE, empty when the chain names no circle.
# Usage: milestone_circle_of <owner/repo> <number>
milestone_circle_of() {
    local repo="$1" number="$2" api="${MIADI_API:-http://localhost:3335}" wheel="${MIADI_CHRONICLE_MW_URL:-}"
    MILESTONE_CIRCLE=$(curl -s "${api}/api/pde/milestone-chain?repo=${repo}&milestone=${number}" -H "Authorization: Bearer ${MIADI_API_TOKEN_WRITER:-}" \
        | jq -r '.chain.circleId // empty' 2>/dev/null)
    MILESTONE_EPISODE=""
    [ -n "$MILESTONE_CIRCLE" ] && [ -n "$wheel" ] || return 0
    MILESTONE_EPISODE=$(curl -s "${wheel}/api/nodes/$(jq -rn --arg c "$MILESTONE_CIRCLE" '$c | @uri')" \
        | jq -r '(.node // .) | .metadata.episode_path // empty' 2>/dev/null)
}

# A9. The episodes Jev finds about the milestone's subject, one directory name per
# line (milestone_scope.mjs, level 9 of miadisabelle/ten-levels-of-jev). Its count
# and best scores go to the log. Prints nothing without a title, a key or a decider.
# Usage: episodes_jev_about <title> <description> <log file> [exclude episode dir]
episodes_jev_about() {
    local title="$1" description="$2" log_file="$3" exclude="${4:-}"
    [ -n "$title" ] || return 0
    local err
    err=$(mktemp)
    MILESTONE_TITLE="$title" MILESTONE_DESCRIPTION="$description" \
        "${MIADI_NODE_BIN:-node}" "$MILESTONE_CHAIN_HELPERS_DIR/milestone_scope.mjs" ${exclude:+--exclude "$exclude"} 2>"$err"
    echo "   🪶 Scope by subject (A9, Jev): $(tail -1 "$err")" >> "$log_file"
    rm -f "$err"
}

# The wheel person a GitHub login names (metadata.github_handle, jgwill/Miadi#874),
# else the episode author MIADI_EPISODE_AUTHOR by name. Prints the node id or nothing.
# Usage: milestone_person_node [github login]
milestone_person_node() {
    local login="${1:-}" wheel="${MIADI_CHRONICLE_MW_URL:-}"
    [ -n "$wheel" ] || return 0
    curl -s "${wheel}/api/nodes?type=human&limit=all" | jq -r --arg l "$login" --arg a "${MIADI_EPISODE_AUTHOR:-}" '
      (if type == "array" then . else (.nodes // .items // []) end) as $people
      | ([$people[] | select($l != "" and ((.metadata.github_handle // "") | ascii_downcase) == ($l | ascii_downcase))][0]
         // [$people[] | select($a != "" and (.name | ascii_downcase) == ($a | ascii_downcase))][0]
         // empty) | .id' 2>/dev/null
}

# The memory scope of a milestone's PDE, one entry per line on stdout: the episodes the
# description names, (C12) the episodes about what it names, (A9) the episodes Jev finds
# about its subject, and what the caller adds; the person who opened the milestone when
# none of the first three finds an episode. How it was found goes to the log and stderr.
# Usage: milestone_memory_scope <uuid> <description> <log file> [own owner/repo] [extra scope...]
#   MILESTONE_TITLE, MILESTONE_EPISODE and MILESTONE_SENDER are read when set.
milestone_memory_scope() {
    local uuid="$1" description="$2" log_file="$3" own_repo="${4:-}"
    shift 4 2>/dev/null || shift "$#"
    local named=() about=() jev=() person=""
    mapfile -t named < <(episodes_named_in "$description")
    mapfile -t about < <(episodes_about "$description" "$own_repo")
    mapfile -t jev < <(episodes_jev_about "${MILESTONE_TITLE:-}" "$description" "$log_file" "${MILESTONE_EPISODE:-}")
    if [ "${#named[@]}" -eq 0 ] && [ "${#about[@]}" -eq 0 ] && [ "${#jev[@]}" -eq 0 ]; then
        person=$(milestone_person_node "${MILESTONE_SENDER:-}")
    fi
    {
        echo "   🪶 Memory resolve for $uuid within: ${named[*]:-no episode named in the description}"
        echo "   🪶 Scope widened (C12) with episodes about what it names: ${about[*]:-none found}"
        echo "   🪶 Scope widened (A9) with episodes Jev finds about its subject: ${jev[*]:-none kept}"
        [ -n "$person" ] && echo "   🪶 Scope widened with the ceremonies of the person who opened it: $person"
    } | tee -a "$log_file" >&2
    printf '%s\n' "${named[@]}" "${about[@]}" "${jev[@]}" "$@" "$person" | grep . | awk '!seen[$0]++'
    return 0
}

# C3 as the milestone hook runs it after "✅ Root PDE", and as anyone can run
# it by hand on an existing root: scope from the episodes the description
# names, (C12) the episodes about what it names, (A9) the episodes Jev finds
# about its subject, and what the caller adds (the milestone's circle and
# episode). When none of the first three finds an episode, the person who
# opened the milestone is added, so a description in plain words still reaches
# what that person has said. Resolve, log the counts.
# Usage: milestone_memory_step <miaco bin> <workspace> <uuid> <description> <log file> [own owner/repo] [extra scope...]
#   MILESTONE_TITLE, MILESTONE_EPISODE and MILESTONE_SENDER are read when set.
milestone_memory_step() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" description="$4" log_file="$5" own_repo="${6:-}"
    shift 6 2>/dev/null || shift "$#"
    local within=()
    mapfile -t within < <(milestone_memory_scope "$uuid" "$description" "$log_file" "$own_repo" "$@")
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

# C3c. An agent settles from the files what memory left open and routing did
# not send to the author (jgwill/mia-code#95): read only, the workspace and the
# factory's sources (MIADI_SETTLE_DIRS, default the Miadi checkout), each item
# settled with the paths that show it or left open. Writes agent-settlement.json.
# Usage: milestone_settle_step <miaco bin> <workspace> <uuid> <log file>
milestone_settle_step() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" log_file="$4"
    local dirs=() out rc
    read -r -a dirs <<< "${MIADI_SETTLE_DIRS:-${MIADI_SRC:-/a/src/Miadi}}"
    out=$(cd "$workspace_path" && "$miaco_bin" memory settle --pde "$uuid" -w "$workspace_path" -e claude ${dirs[@]:+--add-dir "${dirs[@]}"} 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ]; then
        echo "   🔎 Settled by an agent (C3c): $(printf '%s\n' "$out" | grep -E 'Settled from the files|Nothing to settle' | sed 's/^ *//')" | tee -a "$log_file"
    else
        echo "   ⚠️  memory settle failed for $uuid (exit $rc): $(printf '%s\n' "$out" | tail -1)" | tee -a "$log_file"
    fi
    return "$rc"
}

# C15. What memory resolved revises the PDE (jgwill/mia-code#95): answered
# ambiguities become assumptions, answered actions are completed, and the PDE's
# markdown ends with a Memory section naming who each open item went to.
# Usage: milestone_apply_step <miaco bin> <workspace> <uuid> <log file>
milestone_apply_step() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" log_file="$4"
    local out rc
    out=$(cd "$workspace_path" && "$miaco_bin" memory apply --pde "$uuid" -w "$workspace_path" 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ]; then
        echo "   🪶 PDE revised from memory (C15): $(printf '%s\n' "$out" | grep -E 'Settled:|Already applied' | sed 's/^ *//' | tr '\n' ' ')" | tee -a "$log_file"
    else
        echo "   ⚠️  memory apply failed for $uuid (exit $rc): $(printf '%s\n' "$out" | tail -1)" | tee -a "$log_file"
    fi
    return "$rc"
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

# C3d. The memory chain as one loop (jgwill/mia-code feat/decomposition-loop,
# rispecs/miaco/decomposition-loop/SPEC.md): `miaco memory loop` resolves within the
# scope above, routes with Jev (milestone_route_pde.sh), settles from the files and
# applies, and also checks each assumption and implicit intent of the PDE. When the
# files or memory contradict one, it decomposes the PDE again as a refinement child with
# the corrections stated and runs the same pass on it, until no premise changes or
# MILESTONE_LOOP_DEPTH (default 2). loop.json beside the PDE says how deep it went, why
# it stopped and what only the person can answer. A miaco with no `memory loop` runs the
# four steps as before.
# Usage: milestone_memory_chain <miaco bin> <workspace> <uuid> <description> <log file> <title> [own owner/repo] [extra scope...]
milestone_memory_chain() {
    local miaco_bin="$1" workspace_path="$2" uuid="$3" description="$4" log_file="$5" title="$6" own_repo="${7:-}"
    shift 7 2>/dev/null || shift "$#"
    if ! "$miaco_bin" memory loop --help >/dev/null 2>&1; then
        milestone_memory_step "$miaco_bin" "$workspace_path" "$uuid" "$description" "$log_file" "$own_repo" "$@" || return 1
        milestone_routing_step "$workspace_path" "$uuid" "$title" "$description" "$log_file"
        milestone_settle_step "$miaco_bin" "$workspace_path" "$uuid" "$log_file"
        milestone_apply_step "$miaco_bin" "$workspace_path" "$uuid" "$log_file"
        return "$?"
    fi
    local wheel="${MIADI_CHRONICLE_MW_URL:-}"
    if [ -z "$wheel" ]; then
        echo "   ⚠️  Memory loop for $uuid not run: MIADI_CHRONICLE_MW_URL is not set" | tee -a "$log_file"
        return 2
    fi
    local within=() dirs=() out rc json loop_file
    mapfile -t within < <(milestone_memory_scope "$uuid" "$description" "$log_file" "$own_repo" "$@")
    read -r -a dirs <<< "${MIADI_SETTLE_DIRS:-${MIADI_SRC:-/a/src/Miadi}}"
    out=$(cd "$workspace_path" && MW_API_URL="$wheel" MILESTONE_TITLE="$title" MILESTONE_DESCRIPTION="$description" \
        "$miaco_bin" memory loop --pde "$uuid" -w "$workspace_path" -e claude \
        ${within[@]:+--within "${within[@]}"} ${dirs[@]:+--add-dir "${dirs[@]}"} \
        --route-cmd "$MILESTONE_CHAIN_HELPERS_DIR/milestone_route_pde.sh" \
        --max-depth "${MILESTONE_LOOP_DEPTH:-2}" 2>&1)
    rc=$?
    json=$(pde_json_path "$workspace_path" "$uuid")
    loop_file="${json:+$(dirname "$json")/loop.json}"
    if [ -n "$loop_file" ] && [ -f "$loop_file" ]; then
        echo "   🔁 Memory loop for $uuid (C3d): $(jq -r '"stopped: \(.stop.reason) at depth \(.depth // 0); premise changes: \([.passes[].premise_changes | length] | add // 0); for the person: \(.for_the_person | length)"' "$loop_file" 2>/dev/null) ($loop_file)" | tee -a "$log_file"
    fi
    if [ "$rc" -ne 0 ]; then
        echo "   ⚠️  memory loop failed for $uuid (exit $rc): $(printf '%s\n' "$out" | tail -1)" | tee -a "$log_file"
    fi
    return "$rc"
}
