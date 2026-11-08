#!/usr/bin/env bash
# PreToolUse(Bash) guard: this workspace is pnpm-managed.
#
# Refuses every npm verb that installs, mutates or publishes, and names the
# pnpm equivalent in the refusal so the agent can retry correctly in one step.
# Read-only npm verbs (view, ls, search, whoami, ping, outdated, config get,
# npm test, npm run) are deliberately left alone -- the repo's own docs use
# `npm view <pkg> version` and `cd packages/<pkg> && npm test`.
#
# Blocking contract: emits the documented PreToolUse deny JSON on stdout AND a
# human-readable reason on stderr, then exits 2. Exit 2 blocks the tool on every
# Claude Code build; the JSON carries the structured reason where it is parsed.
set -uo pipefail

payload="$(cat)"

# --- extract .tool_input.command, whichever interpreter this host actually has
extract_command() {
  local out
  if command -v jq >/dev/null 2>&1; then
    out="$(printf '%s' "$payload" | jq -r '.tool_input.command // empty' 2>/dev/null)" && {
      printf '%s' "$out"; return 0; }
  fi
  if command -v python3 >/dev/null 2>&1; then
    out="$(printf '%s' "$payload" | python3 -c 'import json,sys
try: print(json.load(sys.stdin).get("tool_input",{}).get("command","") or "", end="")
except Exception: pass' 2>/dev/null)" && { printf '%s' "$out"; return 0; }
  fi
  if command -v node >/dev/null 2>&1; then
    out="$(printf '%s' "$payload" | node -e '
let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
  try{process.stdout.write((JSON.parse(s).tool_input||{}).command||"")}catch(e){}
});' 2>/dev/null)" && { printf '%s' "$out"; return 0; }
  fi
  # last resort: scan the raw payload rather than fail open silently
  printf '%s' "$payload"
}

command_text="$(extract_command)"
[ -n "$command_text" ] || exit 0

# --- blank out places where "npm install" is prose, not an invocation: shell
#     comments, -m/--message style flag values, and echo/printf arguments.
#     `bash -c "npm publish"` is deliberately NOT stripped -- that is an
#     invocation wearing quotes, and it stays blocked.
sanitize() {
  printf '%s' "$1" \
    | sed -E 's/(^|[[:space:]])#.*$//' \
    | sed -E "s/(-m|--message|-b|--body|--desc|--description|--reason|--title)[[:space:]]+'[^']*'//g" \
    | sed -E 's/(-m|--message|-b|--body|--desc|--description|--reason|--title)[[:space:]]+"[^"]*"//g' \
    | sed -E 's/(^|[^[:alnum:]._/-])(echo|printf)[[:space:]]+[^;&|]*//g'
}
scan_text="$(sanitize "$command_text")"
[ -n "$scan_text" ] || exit 0

# --- verbs that have a pnpm equivalent and must never run as npm here
#     `(^|[^[:alnum:]._/-])` is the word boundary that keeps `pnpm publish`,
#     `npm-run-all` and `./node_modules/.bin/npm-foo` out of the match.
BOUNDARY='(^|[^[:alnum:]._/-])'
BLOCKED='publish|install|i|isntall|add|ci|clean-install|install-clean|uninstall|unlink|remove|rm|un|update|up|upgrade|dedupe|link|prune|rebuild|install-test|version'

if ! printf '%s' "$scan_text" \
  | grep -Eq "${BOUNDARY}npm([[:space:]]+(-[^[:space:]]+|--[^[:space:]]+[[:space:]]+[^[:space:]]+))*[[:space:]]+(${BLOCKED})([^[:alnum:]_-]|$)"; then
  exit 0
fi

# --- name the exact verb and its pnpm form (read it off the match, not off the
#     raw text, so leading flags like `npm -g install` cannot be mistaken for it)
verb="$(printf '%s' "$scan_text" \
  | grep -Eo "${BOUNDARY}npm([[:space:]]+(-[^[:space:]]+|--[^[:space:]]+[[:space:]]+[^[:space:]]+))*[[:space:]]+(${BLOCKED})([^[:alnum:]_-]|$)" \
  | head -1 | sed -E 's/[^[:alnum:]-]+$//' | grep -Eo '[[:alnum:]-]+$')"
case "$verb" in
  publish)                      suggestion="pnpm publish" ;;
  i|install|isntall|add)        suggestion="pnpm install   (or 'pnpm add <pkg>' for a new dependency)" ;;
  ci|clean-install|install-clean) suggestion="pnpm install --frozen-lockfile" ;;
  un|rm|remove|uninstall)       suggestion="pnpm remove <pkg>" ;;
  up|update|upgrade)            suggestion="pnpm update" ;;
  link)                         suggestion="pnpm link" ;;
  unlink)                       suggestion="pnpm unlink" ;;
  dedupe)                       suggestion="pnpm dedupe" ;;
  prune)                        suggestion="pnpm prune" ;;
  rebuild)                      suggestion="pnpm rebuild" ;;
  version)                      suggestion="pnpm version" ;;
  *)                            suggestion="pnpm ${verb:-<verb>}" ;;
esac

reason="This workspace is pnpm-managed — 'npm ${verb}' is refused here. Use: ${suggestion}
npm would write a package-lock.json beside pnpm-lock.yaml, resolve workspace:* ranges wrong, and (on publish) ship a manifest the registry cannot install. Rerun with pnpm; do not work around this hook."

printf '%s' "$reason" >&2

# structured form for builds that read the PreToolUse decision JSON
if command -v python3 >/dev/null 2>&1; then
  REASON="$reason" python3 -c 'import json,os
print(json.dumps({
 "hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",
                       "permissionDecisionReason":os.environ["REASON"]},
 "decision":"block","reason":os.environ["REASON"],
 "systemMessage":os.environ["REASON"]}))'
fi

exit 2
