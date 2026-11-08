#!/usr/bin/env bash
# Give a repository's existing GitHub issues their charts.
#
#   scripts/stc-backfill-issue-charts.sh <owner/repo> [--state open|closed|all] [--limit N] [--dry-run]
#
# New issue events are recorded as they arrive (.github-hooks/issues → the
# issue-event action of /api/stc/charts → coaia-narrative/writer). Issues opened
# before that only exist on GitHub; this walks them once, oldest first, through
# the same action, so they land in the same file the same way:
#   <workspace>/.coaia/<owner>-<repo>.issues.coaia-narrative.jsonl
# An issue that already has its chart is left as it is (the writer finds it by
# its link). A closed issue is recorded as opened, then closed.
#
# Needs: gh (authenticated), jq, a running Miadi on :3335, MIADI_API_TOKEN_WRITER.
# jgwill/Miadi#679

set -euo pipefail

REPO="${1:?usage: $0 <owner/repo> [--state open|closed|all] [--limit N] [--dry-run]}"
shift
STATE="all"; LIMIT=200; DRY=false
while [ $# -gt 0 ]; do
  case "$1" in
    --state) STATE="$2"; shift 2 ;;
    --limit) LIMIT="$2"; shift 2 ;;
    --dry-run) DRY=true; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
: "${MIADI_API_TOKEN_WRITER:?MIADI_API_TOKEN_WRITER must be set}"
API="${MIADI_API_URL_LOCAL:-http://localhost:3335}/api/stc/charts"

EXISTS=$(curl -s "${MIADI_API_URL_LOCAL:-http://localhost:3335}/api/stc/workspaces?repository=${REPO}" | jq -r '.exists // false')
[ "$EXISTS" = "true" ] || { echo "no STC workspace for $REPO" >&2; exit 1; }

# Issues only (the REST list includes pull requests), oldest first.
ISSUES=$(gh api --paginate "repos/${REPO}/issues?state=${STATE}&per_page=100&direction=asc&sort=created" \
  | jq -c '.[] | select(.pull_request | not)' | head -n "$LIMIT")
COUNT=$(printf '%s\n' "$ISSUES" | grep -c . || true)
echo "$REPO: $COUNT issue(s), state=$STATE$( $DRY && echo ', dry run')"

send() { # $1 action, $2 issue json
  local body
  body=$(jq -n --arg repo "$REPO" --arg act "$1" --argjson issue "$2" \
    '{action: "issue-event", repository: $repo, eventAction: $act,
      payload: {action: $act, repository: {full_name: $repo},
                # Who closed it is only known when GitHub says so; otherwise the chart says someone did.
                sender: (if $act == "closed" then (if $issue.closed_by then {login: $issue.closed_by.login} else null end) else {login: $issue.user.login} end),
                # A closing is dated by when it happened, not by the last update of the issue.
                issue: (if $act == "closed" and $issue.closed_at then $issue + {updated_at: $issue.closed_at} else $issue end)}}')
  if $DRY; then echo "  would record $1 #$(jq -r .number <<<"$2")"; return; fi
  curl -s -X POST "$API" -H "Authorization: Bearer ${MIADI_API_TOKEN_WRITER}" \
    -H "Content-Type: application/json" --data-binary "$body" | jq -c '{chartId, created, changes, error}'
}

while IFS= read -r issue; do
  [ -n "$issue" ] || continue
  n=$(jq -r .number <<<"$issue")
  printf '#%s opened  ' "$n"; send opened "$issue"
  if [ "$(jq -r .state <<<"$issue")" = "closed" ]; then
    printf '#%s closed  ' "$n"; send closed "$issue"
  fi
done <<<"$ISSUES"
