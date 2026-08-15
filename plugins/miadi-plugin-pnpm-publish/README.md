# miadi-plugin-pnpm-publish

A session-scoped Claude Code plugin that holds an agent to **pnpm**.

Two hooks, one rule:

| hook | event | what it does |
|---|---|---|
| `hooks/pnpm-context.sh` | `SessionStart` | injects the pnpm rule as session context, so the guard is a backstop rather than the first time the agent hears it |
| `hooks/pnpm-guard.sh` | `PreToolUse` (matcher `Bash`) | refuses every mutating `npm` verb before it runs, and names the pnpm replacement in the refusal |

## Use it

```bash
claude --plugin-dir /src/Miadi/plugins/miadi-plugin-pnpm-publish
```

Loaded for that session only — nothing is installed, nothing is registered in a
marketplace. Hooks load at session start; edits to this plugin need a restart.

## What is refused

`publish`, `install`, `i`, `add`, `ci`, `clean-install`, `uninstall`, `remove`,
`rm`, `un`, `update`, `up`, `upgrade`, `dedupe`, `link`, `unlink`, `prune`,
`rebuild`, `version` — with the pnpm form named:

```
This workspace is pnpm-managed — 'npm ci' is refused here. Use: pnpm install --frozen-lockfile
npm would write a package-lock.json beside pnpm-lock.yaml, resolve workspace:*
ranges wrong, and (on publish) ship a manifest the registry cannot install.
Rerun with pnpm; do not work around this hook.
```

The guard exits `2` (blocks on every Claude Code build, stderr fed back to the
model) **and** prints the documented `permissionDecision: deny` JSON on stdout
for builds that read the structured decision. Belt and braces on purpose.

## What is deliberately allowed

- **Read-only npm** — `npm view <pkg> version`, `npm ls`, `npm test`,
  `npm run <script>`, `npm whoami`, `npm outdated`, `npm --version`. The Miadi
  docs themselves use `npm view` and `npm test`; breaking them would make the
  guard something to disable rather than something to keep.
- **npm as prose** — `git commit -m 'switch npm install to pnpm'`,
  `echo "run npm install first"`, and `# npm install` comments are stripped
  before matching. Talking about npm is not running it.
- **`npx`** — untouched; use `pnpm dlx` by preference, but this plugin does not
  force it.

## What cannot be routed around

`pnpm publish` is not mistaken for `npm publish` (word boundary excludes a
preceding letter), and `bash -c "npm publish"` is **still blocked** — quoting an
invocation does not make it prose.

## Tests

```bash
bash test/run-tests.sh     # 32 cases, exit 0 when all pass
```

The table covers every blocked verb, the flag forms (`npm -g install`,
`npm --prefix <dir> install`), the compound forms (`cd x && npm publish`,
`sudo npm install`), the `pnpm`-prefix trap, the prose cases, and the
quoted-invocation evasion.

Verified end to end on 2026-08-14 with a live headless session: `npm publish
--dry-run` was refused before execution, `npm view left-pad version` returned
`1.3.0` at exit `0`, and the agent could quote the session-start rule verbatim.

## Portability

The hook scripts need only `bash`, `sed` and `grep`. `jq` / `python3` / `node`
are each tried in turn to read `.tool_input.command`; the structured deny JSON
needs `python3` and is skipped without it — the exit-2 block still fires.
Paths in `hooks/hooks.json` use `${CLAUDE_PLUGIN_ROOT}`, so the plugin directory
can move without editing anything.

## Chronicle

Episode 327 — *mastering the claude-code plugin: a hook that holds the session
to pnpm* — `2026-08-14-episode-327-mastering-the-claude-code-plugin-a-hook-that-holds-the-session-to-pnpm`.
Reference: `jgwill/Miadi#467` (package dependency truth).
