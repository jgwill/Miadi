---
name: miadi-kit-mcp-delivery
description: Keep the MCP servers that the jgwill/miadi-orchestration-kit plugins start from npm on the versions the registry serves (miadi-chronicle-episode-kit runs inquiry-weave, miadi-voice and medicine-wheel-miadi-chronicle, miadi-stateloom runs stateloom). After a publish, run the kit's scripts/kit-mcp-upgrade.sh. It moves the pins, bumps the plugin's version, proves the servers connect, commits by path and pushes. Load AFTER publishing any @miadi/* or @medicine-wheel/* version, as the last step of a packages/ publish round and of medicine-wheel-upstream-delivery, and whenever a plugin server runs an older version than npm. Triggers on "pnpm publish", "published @miadi/", "@medicine-wheel/mcp", "kit pin", "plugin .mcp.json", "bump the plugin", "kit-mcp-upgrade".
---

# The kit's MCP servers: published means pinned

Earned 2026-10-04 (jgwill/miadi-orchestration-kit#64). Between 2026-09-30 and 2026-10-04,
`@medicine-wheel/mcp` was published five times, 4.17.0 to 4.17.4. `MWCV` in
`/opt/binscripts/etc/bash_env_common` reached 4.17.4. The episode kit's `.mcp.json` stayed at 4.17.0, and
`marketplace.json` listed the plugin at 0.1.0 while its `plugin.json` said 0.3.0. On gaia the
variable hid the stale pin. Any launch without `MWCV` started a wheel server four patches old. Each
publish loop ended at the registry or at ilex, and none of them moved the kit's pin.

`medicine-wheel-upstream-delivery` ends with `mw-fw-upgrade.sh` on ilex, and `gmtermux-ilex-delivery`
ends with `gmtermux-upgrade.sh`. This skill is the same last step for the kit plugins. A publish of a
package that a kit server runs is finished when the kit pins it.

## Facts

- `$MIADI_ORCHESTRATION_KIT_ROOT/scripts/kit-mcp-upgrade.sh` reads every `claude/*/.mcp.json`. On
  2026-10-04 that is `miadi-chronicle-episode-kit` (`@miadi/inquiry-weave`, `@miadi/voice-mcp`,
  `@medicine-wheel/mcp`) and `miadi-stateloom` (`@miadi/stateloom-mcp`, built in jgwill/smcraft).
- A pin has the form `${VAR:-@scope/pkg@X.Y.Z}`. An exported `VAR` replaces the pin on that host,
  so that host's own sessions never show a stale default. The script proves with every pin variable unset.
- `npx` keeps one install per spec under `~/.npm/_npx/`. When a dependency of a server package gets a
  new version (for example `@miadi/episodic-memory-schema` under inquiry-weave), agents receive it
  only when the server package itself is released again. `node scripts/ops/verify-published-deps.mjs`
  reports that drift. Release the server package, then run this loop.

## The loop

**1. Publish by the owner's rules.** For `@miadi/*`, follow `packages/AGENTS.md` (`pnpm publish`, then
`verify-published-deps.mjs`). For `@medicine-wheel/*`, follow `medicine-wheel-upstream-delivery`.
Wait until `npm view <pkg> version` shows the new version. A successful exit code is not enough.

**2. Dry run.**

```bash
$MIADI_ORCHESTRATION_KIT_ROOT/scripts/kit-mcp-upgrade.sh --dry-run
```

Each line gives the plugin, the server, the pin, and either `current` or `moves -> X`.
- An `env VAR=…` line names a host override. When it says the value is not X, move it in the file
  the line names (jgwill/binscripts, with its own commit). Move it only to a version the registry shows.
- A pin newer than the registry stops the run. Publish that version, or move the pin back by hand.

**3. Run it with the issues the work carries.**

```bash
$MIADI_ORCHESTRATION_KIT_ROOT/scripts/kit-mcp-upgrade.sh \
  --ref jgwill/miadi-orchestration-kit#64 --ref jgwill/Miadi#N > $LOG 2>&1; echo exit=$?
```

The script does these steps in order:
1. Merges origin/main.
2. Refuses if the files it would edit already hold someone's changes.
3. Moves the pins in `.mcp.json` and the README.
4. Bumps the plugin's patch version in `plugin.json` and `marketplace.json`.
5. Runs `claude --plugin-dir … mcp list` from a scratch directory with the pin variables unset. It
   tries three times, 30 s apart, in case the registry is still serving the old version.
6. Commits those files by path and pushes.

If the proof fails, it restores the files and exits 1 with the server lines. Done means the log ends
with `pushed origin/main <sha>` and `Upgrade complete`. Every kit commit needs an issue (kit
`AGENTS.md`). kit#64 is the plugin carrying the servers. Add the issue the publish was for.

**4. Prove the change, not the connection.** A connected server only proves that it starts. Call the
tool the new version changed, from a fresh headless session, with the probe in
`chronicle-episode-kit-plugin` step 5. Read the `tool_result` in the stream, not the model's summary of it.

**5. Close the publish's issue** with the kit commit and the probe's answer. Sessions already running
keep the servers they started with. Say that a new session picks up the new pins, in a new shell
when an env pin moved.

## What this does not cover

- What the episode kit is, its door law, and a bin that must start through its symlink: `chronicle-episode-kit-plugin`.
- Publishing: `packages/AGENTS.md`, `miadi-package-truth`, `medicine-wheel-upstream-delivery`.
- Adding a server to a plugin: write it into `.mcp.json` by hand in the pin form above. The script keeps it current from then on.
