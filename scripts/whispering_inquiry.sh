#!/usr/bin/env bash

set -euo pipefail

REMOTE_HOST="${REMOTE_HOST:-mia@eury}"
REMOTE_QMD="${REMOTE_QMD:-/home/mia/.nvm/versions/node/v22.22.2/bin/qmd}"
DEFAULT_COLLECTIONS="${COLLECTIONS:-wikis-md,GUILLAUME-md,iaip-artefacts-md,miadi-md,llms-txt,mia-code-rispecs-md}"
DEFAULT_LIMIT="${QMD_LIMIT:-8}"

usage() {
  cat <<'USAGE'
Usage:
  scripts/whispering_inquiry.sh <command> [args...]

Commands:
  help
  status
  collections | collection list
  collection add|remove|rename|show ...
  ls [collection[/path]]
  search <query> [qmd options...]
  query <query> [qmd options...]
  vsearch <query> [qmd options...]
  get <file-or-docid> [qmd options...]
  multi-get <pattern> [qmd options...]
  context list
  context add ...
  context rm ...
  raw <qmd args...>

Environment:
  REMOTE_HOST          SSH host, default: mia@eury
  REMOTE_QMD           qmd binary on EURY
  COLLECTIONS          Comma-separated default collection filters
  QMD_LIMIT            Default result limit for search/query/vsearch
  QMD_NO_COLLECTIONS   Set to 1 to omit default collection filters

Examples:
  scripts/whispering_inquiry.sh collections
  scripts/whispering_inquiry.sh search "Tushell" -n 12
  scripts/whispering_inquiry.sh query "How does the context layer preserve provenance?" --no-rerank
  scripts/whispering_inquiry.sh context list
  scripts/whispering_inquiry.sh raw context add --help
USAGE
}

die() {
  printf 'whispering_inquiry: %s\n' "$*" >&2
  exit 64
}

qmd_col_args() {
  if [ "${QMD_NO_COLLECTIONS:-0}" = "1" ]; then
    return 0
  fi

  IFS=, read -r -a cols <<< "$DEFAULT_COLLECTIONS"
  for col in "${cols[@]}"; do
    [ -n "$col" ] && printf '%s\n' "-c" "$col"
  done
}

remote_qmd() {
  ssh -o BatchMode=yes "$REMOTE_HOST" -- "$REMOTE_QMD" "$@"
}

run_search_like() {
  local mode="$1"
  shift
  [ $# -ge 1 ] || die "$mode requires a query"

  local query="$1"
  shift

  local args=("$mode" "$query" "-n" "$DEFAULT_LIMIT")
  mapfile -t col_args < <(qmd_col_args)
  args+=("${col_args[@]}")
  args+=("$@")

  remote_qmd "${args[@]}"
}

main() {
  [ $# -ge 1 ] || {
    usage
    exit 64
  }

  local cmd="$1"
  shift

  case "$cmd" in
    help|-h|--help)
      usage
      ;;
    status)
      remote_qmd status "$@"
      ;;
    collections)
      remote_qmd collection list "$@"
      ;;
    collection)
      [ $# -ge 1 ] || die "collection requires add/list/remove/rename/show"
      remote_qmd collection "$@"
      ;;
    ls)
      remote_qmd ls "$@"
      ;;
    search|query|vsearch)
      run_search_like "$cmd" "$@"
      ;;
    get|multi-get)
      [ $# -ge 1 ] || die "$cmd requires a target"
      remote_qmd "$cmd" "$@"
      ;;
    context)
      [ $# -ge 1 ] || die "context requires add/list/rm"
      remote_qmd context "$@"
      ;;
    raw)
      [ $# -ge 1 ] || die "raw requires qmd arguments"
      remote_qmd "$@"
      ;;
    *)
      die "unknown command: $cmd"
      ;;
  esac
}

main "$@"
