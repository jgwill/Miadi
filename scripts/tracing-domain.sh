#!/usr/bin/env bash
# tracing-domain.sh — run a coaia command against one tracing domain's Langfuse project.
#
#   scripts/tracing-domain.sh ceremony fuse projects
#   scripts/tracing-domain.sh creative fuse prompts list
#   scripts/tracing-domain.sh eng fuse traces list --limit 5
#
# The Factory keeps one Langfuse project per domain, with keys named
# <DOMAIN>_LANGFUSE_PUBLIC_KEY, <DOMAIN>_LANGFUSE_SECRET_KEY and
# <DOMAIN>_LANGFUSE_BASE_URL. coaiajs reads only LANGFUSE_PUBLIC_KEY,
# LANGFUSE_SECRET_KEY and LANGFUSE_BASE_URL, so this script exports the
# domain's three values under those names in a subshell and runs coaia there.
# It reads each name from the environment first, then from one literal line of
# the first file that has it: $MIADI_TRACING_ENV, ~/.config/miadi/tracing.env
# (the per-user home of these keys since 2026-11-12, jgwill/Miadi#824), then
# $MIADI_ENV_FILE or $MIADI_SRC/.env (default /a/src/Miadi/.env). It prints no
# value. `npx @miadi/llmops env <domain> -- coaia …` does the same on any host.
# Ref: jgwill/Miadi#769 (A3).
set -euo pipefail

domain="${1:-}"
case "$domain" in
  ceremony|creative|eng) ;;
  *) echo "usage: $(basename "$0") <ceremony|creative|eng> <coaia args…>" >&2; exit 2 ;;
esac
shift
if [ $# -eq 0 ]; then echo "usage: $(basename "$0") <ceremony|creative|eng> <coaia args…>" >&2; exit 2; fi

prefix="$(printf '%s' "$domain" | tr '[:lower:]' '[:upper:]')_LANGFUSE_"
repo_env="${MIADI_ENV_FILE:-${MIADI_SRC:+$MIADI_SRC/.env}}"
env_files=("${MIADI_TRACING_ENV:-}" "${XDG_CONFIG_HOME:-$HOME/.config}/miadi/tracing.env" "${repo_env:-/a/src/Miadi/.env}")
env_file="${env_files[*]}"

value_of() {
  # The environment wins; otherwise one literal line of the first file that has it, never sourced.
  local name="$1" value="" f
  value="$(printenv "$name" 2>/dev/null || true)"
  for f in "${env_files[@]}"; do
    [ -n "$value" ] && break
    [ -n "$f" ] && [ -r "$f" ] || continue
    value="$(grep -E "^(export )?${name}=" "$f" | head -1 | cut -d= -f2- | sed -e "s/^['\"]//" -e "s/['\"]$//")"
  done
  printf '%s' "$value"
}

public_key="$(value_of "${prefix}PUBLIC_KEY")"
secret_key="$(value_of "${prefix}SECRET_KEY")"
base_url="$(value_of "${prefix}BASE_URL")"

if [ -z "$public_key" ] || [ -z "$secret_key" ]; then
  echo "tracing-domain: ${prefix}PUBLIC_KEY or ${prefix}SECRET_KEY is not set (environment or $env_file)" >&2
  exit 1
fi

(
  export LANGFUSE_PUBLIC_KEY="$public_key" LANGFUSE_SECRET_KEY="$secret_key"
  if [ -n "$base_url" ]; then export LANGFUSE_BASE_URL="$base_url"; else unset LANGFUSE_BASE_URL; fi
  unset LANGFUSE_HOST
  exec coaia "$@"
)
