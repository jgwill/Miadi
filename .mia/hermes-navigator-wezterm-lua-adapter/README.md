# Hermes Navigator WezTerm Lua Adapter Decision

## Context

The staged research CSV
`.mia/deep-search--HCI--proactive-workspace--context-aware-environment-orchestration--2604290849--a3113fdd.perplexity--d2b42ce7-13e4-4ca7-891f-06ab092a944c.Product-Platform-Whatitgivesyou-Price.csv`
names "WezTerm + custom Lua" as a free/OSS Linux + Mac option with built-in
workspaces, Lua scripting, and programmable session restore.

Hermes Navigator already has issue `jgwill/Miadi#294` for a declarative
workspace layout registry and launcher. That issue is the right home for this
research signal.

## Decision

Do not move Hermes Navigator v1 away from its current tmux + desktop-observer
substrate.

Treat WezTerm + custom Lua as the first specific future adapter candidate for
`jgwill/Miadi#294`.

## Why

Official WezTerm docs confirm the relevant primitives:

- `wezterm cli list-clients --format json` reports connected clients, active
  workspaces, and focused pane IDs.
- Workspaces are named groups of `MuxWindow` objects that can be switched and
  pre-defined through startup events.
- `gui-startup` can spawn windows, split panes, assign workspaces, set working
  directories, and send initial text.
- `wezterm.mux` exposes workspace and window operations through Lua.

These primitives map well to Navigator's future workspace registry:

| Navigator Need | WezTerm Primitive |
|---|---|
| list workspace clients | `wezterm cli list-clients --format json` |
| declarative launch/resume | Lua `gui-startup` / `mux.spawn_window` |
| workspace identity | WezTerm workspace labels |
| focused pane discovery | focused pane IDs from `list-clients` |
| cross-platform terminal shell | Linux + Mac support |

## Branch Placement

Start in IronSilk because `runtime/hermes-navigator` and #294 live here.

Do not write this directly into Mighty Eagle now. The Mighty Eagle checkout has
its own staged miadi-agent contract bundle. It should consume this later as a
runtime/operator-workspace capability once the Navigator adapter contract is
accepted.

## Recommended Next Shape

Add a future `wezterm` backend to the workspace registry contract:

```yaml
name: miadi-runtime
universe: miadi
backend: wezterm
roots:
  - /usr/local/src/ironsilk
  - /usr/local/src/mightyeagle
workspace: miadi-runtime
layout:
  lua_module: hermes_navigator_workspace
  panes:
    - name: editor
      cwd: /usr/local/src/ironsilk
    - name: tests
      cwd: /usr/local/src/ironsilk/runtime/hermes-navigator
```

## Not Yet

- Do not implement WezTerm support before the tmux/no-tmux v1 contract is stable.
- Do not make WezTerm a required dependency.
- Do not let Lua launch scripts bypass Navigator approval gates.
- Do not duplicate Mighty Eagle's miadi-agent ACP/operator contract work.

## Decisions Needed From Guillaume

1. Should WezTerm become the preferred cross-platform terminal shell for future
   Navigator workspace restore, or remain one adapter among tmuxp/Zellij?
2. Should workspace recipes live in repo-local files, user-local
   `~/.hermes/workspaces/`, or both?
3. Should the first WezTerm proof launch IronSilk only, Mighty Eagle only, or a
   paired IronSilk + Mighty Eagle operator scene?
