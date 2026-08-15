#!/usr/bin/env bash
# Table test for hooks/pnpm-guard.sh. Each row: expected|command
#   BLOCK -> guard must exit 2 and name a pnpm replacement
#   ALLOW -> guard must exit 0 and stay silent
# Run: bash test/run-tests.sh
set -uo pipefail
GUARD="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/hooks/pnpm-guard.sh"

CASES=(
  "BLOCK|npm publish"
  "BLOCK|npm publish --access public"
  "BLOCK|npm install"
  "BLOCK|npm i"
  "BLOCK|npm i -D vitest"
  "BLOCK|npm ci"
  "BLOCK|npm add left-pad"
  "BLOCK|npm uninstall left-pad"
  "BLOCK|npm update"
  "BLOCK|npm -g install passages"
  "BLOCK|npm --prefix packages/voice-mcp install"
  "BLOCK|cd packages/passages && npm publish"
  "BLOCK|sudo npm install -g pnpm"
  "BLOCK|pnpm build && npm publish"
  "BLOCK|npm  publish"
  "ALLOW|pnpm publish"
  "ALLOW|pnpm install"
  "ALLOW|pnpm add left-pad"
  "ALLOW|npm view passages version"
  "ALLOW|npm test"
  "ALLOW|npm run build"
  "ALLOW|npm whoami"
  "ALLOW|npm --version"
  "ALLOW|npm ls --depth=0"
  "ALLOW|npm outdated"
  "ALLOW|npx tsx script.ts"
  "ALLOW|git commit -m 'switch npm install to pnpm install'"
  "ALLOW|git commit -m \"migrate npm publish to pnpm publish\""
  "ALLOW|echo \"run npm install first\""
  "ALLOW|ls -la # remember: npm install is banned"
  "ALLOW|echo hello"
  "BLOCK|bash -c \"npm publish\""
)

pass=0; fail=0
for row in "${CASES[@]}"; do
  want="${row%%|*}"; cmd="${row#*|}"
  payload="$(CMD="$cmd" python3 -c 'import json,os
print(json.dumps({"hook_event_name":"PreToolUse","tool_name":"Bash",
                  "tool_input":{"command":os.environ["CMD"],"description":"t"}}))')"
  out="$(printf '%s' "$payload" | bash "$GUARD" 2>/dev/null)"; code=$?
  got="ALLOW"; [ "$code" -eq 2 ] && got="BLOCK"
  if [ "$got" = "$want" ]; then
    pass=$((pass+1)); printf '  ok   %-5s %s\n' "$got" "$cmd"
  else
    fail=$((fail+1)); printf '  FAIL want=%s got=%s (exit %s) %s\n' "$want" "$got" "$code" "$cmd"
  fi
  if [ "$want" = "BLOCK" ] && [ "$got" = "BLOCK" ]; then
    printf '%s' "$out" | grep -q '"permissionDecision": "deny"' || {
      fail=$((fail+1)); printf '  FAIL no deny JSON for: %s\n' "$cmd"; }
  fi
done

printf '\n%s passed, %s failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
