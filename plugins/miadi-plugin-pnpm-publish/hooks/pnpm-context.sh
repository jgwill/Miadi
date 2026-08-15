#!/usr/bin/env bash
# SessionStart: say the rule once, up front, so the guard is a backstop and not
# the first time the agent hears it.
set -uo pipefail

read -r -d '' CONTEXT <<'EOF' || true
Package manager for this workspace: **pnpm** (never npm).

- publish with `pnpm publish` — never `npm publish`
- install with `pnpm install` — never `npm install` / `npm ci` / `npm i`
- add / remove / update: `pnpm add <pkg>`, `pnpm remove <pkg>`, `pnpm update`
- workspace ranges are `workspace:*`; npm resolves them wrong and would ship a
  manifest the registry cannot install
- npm would also write package-lock.json beside pnpm-lock.yaml

Read-only npm is fine (`npm view <pkg> version`, `npm test`, `npm run <script>`).
A PreToolUse hook refuses the mutating npm verbs outright — treat the refusal as
the rule, not an obstacle to route around.
EOF

if command -v python3 >/dev/null 2>&1; then
  CONTEXT="$CONTEXT" python3 -c 'import json,os
print(json.dumps({"hookSpecificOutput":{"hookEventName":"SessionStart",
                                        "additionalContext":os.environ["CONTEXT"]}}))'
else
  printf '%s\n' "$CONTEXT"
fi

exit 0
