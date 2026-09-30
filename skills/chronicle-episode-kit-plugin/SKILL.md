---
name: chronicle-episode-kit-plugin
description: Maintain the miadi-chronicle-episode-kit Claude Code plugin (jgwill/miadi-orchestration-kit, claude/miadi-chronicle-episode-kit) — the one way chronicle agents get the Miadi platform's MCP servers (inquiry-weave, miadi-voice, medicine-wheel-miadi-chronicle) from npm. Load BEFORE publishing @miadi/inquiry-weave, @miadi/voice-mcp or @medicine-wheel/mcp, before editing the plugin's .mcp.json, before changing MWCV or the claudeyolochronicle / miaclaudeyolo aliases, or when an agent lacks chronicle_episode_* / voice_* tools. Triggers on "chronicle plugin", "episode kit", "plugin MCP", "mcp__plugin_miadi-chronicle-episode-kit", "MWCV", "claudeyolochronicle", "voice MCP not connected", "inquiry-weave-mcp".
---

# The chronicle episode kit plugin — how agents reach the platform

Earned 2026-09-30 (jgwill/miadi-orchestration-kit#64, jgwill/Miadi#702, jgwill/Miadi#704).
Before it, each MCP server reached agents through a host config file in `etc/` that ran
`node ${MIADI_SRC}/packages/…/dist`, so a host without a Miadi checkout had no episode verbs,
and one alias named a wheel MCP version that did not exist.

## What it is

`$MIADI_CHRONICLE_EPISODE_KIT_PLUGIN` = `$MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-chronicle-episode-kit`.
It carries the `chronicle-episode` skill (a symlink to the kit root), the mkdir guard hook, two
commands, and `.mcp.json` with three stdio servers started by `npx` from the registry:

| server | package (pin, overridable) | source repo | role in the platform |
|---|---|---|---|
| `inquiry-weave` | `${MIADI_INQUIRY_WEAVE_MCP:-@miadi/inquiry-weave@X}` | this repo, `packages/inquiry-weave` | the episode verbs: mint, status, land, review, lineage, inquiry, register, resolve, attention |
| `miadi-voice` | `${MIADI_VOICE_MCP:-@miadi/voice-mcp@X}` | this repo, `packages/voice-mcp` | an episode's voice; the only sanctioned voice path |
| `medicine-wheel-miadi-chronicle` | `${MWCV:-@medicine-wheel/mcp@X}` | jgwill/medicine-wheel, `mcp/` | the chronicle wheel at `MIADI_CHRONICLE_MW_URL` |

`claudeyolochronicle` (and `…honcho`, `…miacompanion`, built on it) and `miaclaudeyolo` load it with
`--plugin-dir`. Tools arrive as `mcp__plugin_miadi-chronicle-episode-kit_<server>__<tool>`; where MCP
tools are deferred, an agent loads them through ToolSearch.

## The door law it encodes

- `inquiry-weave` runs with `MIADI_EPISODE_DOOR=http`: every episode write goes through this app at
  `MIADI_API_URL`, the same door the episode page uses, so `episode.yaml`, the wheel and the commit
  move together. The attention and kin tools still read `MIADI_CHRONICLE_ROOT` when the host has it.
- Episode relations go through `chronicle_episode_lineage`, never the wheel server's
  `create_relational_edge`, which writes the wheel alone and leaves `episode.yaml` behind.
- A server declared in both the plugin and a loaded `.mcp.json` runs twice under two names. The
  plugin is the home; `/home/mia/workspace/.mcp.json` keeps only what the plugin does not carry.
  `etc/mcp-config-inquiry-weave.json` and `etc/mcp-config-voice.json` stay for launches that name them.

## When a server's package changes — the loop

1. Issue in the repo that owns the package, `#N` in every commit (`medicine-wheel-upstream-delivery`
   for `@medicine-wheel/*`).
2. Publish with `pnpm publish` (`miadi-package-truth`). Bump the package's own `VERSION` constant
   when it prints one (voice-mcp does, `src/index.ts`).
3. Wait for the registry, not the exit code. `npx` answers `ETARGET` for minutes after
   `✅ Published`, and the plugin shows the server as `Failed to connect`:
   ```bash
   curl -s https://registry.npmjs.org/@miadi%2Fvoice-mcp | python3 -c "import json,sys;print('X' in json.load(sys.stdin)['versions'])"
   ```
4. Move the pin in the plugin's `.mcp.json` and the table in its README. For the wheel, move
   `MWCV` in `/opt/binscripts/etc/bash_env_common` too, and only to a version the registry shows:
   a pin to `4.16.20` (never published) stopped every new shell's wheel MCP on 2026-09-30.
5. Prove from a scratch directory, both halves:
   ```bash
   claude --plugin-dir "$MIADI_CHRONICLE_EPISODE_KIT_PLUGIN" mcp list | grep miadi-chronicle-episode-kit
   # all three "✔ Connected"
   P=mcp__plugin_miadi-chronicle-episode-kit
   claude -p "Use ToolSearch with query \"select:${P}_inquiry-weave__chronicle_episode_status\", then call it for episode \"40\". Reply only with done." \
     --plugin-dir "$MIADI_CHRONICLE_EPISODE_KIT_PLUGIN" --model haiku \
     --allowedTools "ToolSearch,${P}_inquiry-weave__chronicle_episode_status" --output-format stream-json --verbose
   # read the tool_result in the stream, not the model's summary of it
   ```
6. Commit the kit with a pathspec and push. Running sessions keep the servers they started with;
   say that a new session (in a new shell, when an env pin moved) picks the change up.

## A published bin must start when run through its symlink

`npx` and global installs run `node_modules/.bin/<bin>`, a symlink. voice-mcp 0.4.3 started only when
`argv[1]` matched `voice-mcp/dist/index.js`, so under npx it exited 0 with no output and Claude Code
reported `CONNECTION_CLOSED`. 0.4.4 compares real paths. Before adding a package's server to the
plugin, pack it and start it the way npx will:

```bash
cd packages/<pkg> && pnpm pack --pack-destination /tmp/x
(printf '%s\n%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"t","version":"0"}}}' '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'; sleep 45) \
  | (cd /tmp/x && npx -y -p ./<tarball>.tgz <bin>)     # must answer id 2 with its tools
```

## Related

- `chronicle-episode` skill S8 names the plugin as what gives an agent the lineage tool.
- `miadi-voice` skill names the plugin as where the voice server is declared.
- `medicine-wheel-upstream-delivery`, `miadi-package-truth`, `pipeline-masks-the-exit`.
