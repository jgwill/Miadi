# KUbuntu Environment-Wide Context Orchestration Prototype

## Purpose
Define the infrastructure layer that can detect **which terminal/editor windows are open**, infer their project/task context, and let a local orchestrator (for example `openclaw` or `hermes-agent`) launch or rehydrate a workspace scene on KUbuntu.

Issue anchors: jgwill/Miadi#250, jgwill/Miadi#252, jgwill/Miadi#254.

## Short answer to your question
The layer you are describing is typically called a:

- **Context Orchestration Runtime** (control plane)
- backed by a **Desktop Telemetry/Activity Bus** (observation plane)
- and a **Workspace Scene Manager** (actuation plane)

In this prototype, we name this combined layer the **Environment Context Fabric (ECF)**.

## Why this matters for Miadi-Agent
This keeps runtime concerns inside a replaceable boundary (`runtime/hermes-agent`) while preserving Miadi product-level routing and memory responsibilities.

## Prototype architecture (KUbuntu)

### 1) Observation plane (what is open now?)
Components:
- `kwin-introspector`: uses KWin/Plasma and D-Bus data to enumerate windows, desktop/activity, PID, WM class, title.
- `proc-enricher`: maps PID -> cwd, executable, command line, parent process.
- `terminal-context-adapter`: classifies terminals by shell cwd, git root, tmux session/pane metadata.
- `editor-context-adapter`: classifies code editors by workspace/project path and active file.

Output schema (event):
- `timestamp`
- `window_id`
- `app`
- `title`
- `pid`
- `cwd`
- `repo_root`
- `activity_id`
- `desktop_id`
- `focus_state`
- `context_confidence`

### 2) Context graph plane (what does it mean?)
A local graph/state store that links:
- windows -> processes -> repos -> issues/specs -> active plan
- terminal/editor pairs that belong to same project
- human intent labels ("review", "implement", "debug", "research")

Minimal storage options:
- SQLite for durable snapshots/events
- lightweight graph edges in tables (`nodes`, `edges`, `events`)

### 3) Orchestration plane (what should happen?)
`runtime/hermes-agent` hosts policy and workflow state:
- scene detection ("this looks like Project X coding scene")
- context packaging for agent prompts
- handoff and resume logic
- permissioned action planner

### 4) Actuation plane (open/arrange windows)
Components:
- `scene-launcher`: opens terminals/editors/browser pages with project-aware cwd/URLs.
- `layout-applier`: applies preferred tiling/positions by scene profile.
- `session-rehydrator`: restores prior scene from saved snapshot.

## Control contracts for a working prototype

### Launch contract
Input:
- `project_id`
- `scene_profile` (`coding`, `review`, `incident`, `research`)
- optional `issue_ref`

Expected actions:
1. open terminal(s) at repo root
2. open editor in project
3. open docs/spec tabs
4. register scene state in runtime

### Orchestration contract
Runtime loop:
1. observe events
2. update context graph
3. classify active task
4. decide whether to suggest/execute scene changes
5. persist trace + rationale

### Responsibility table
- Miadi platform: issue/spec traceability, persistence, product state
- `runtime/hermes-agent`: runtime bootstrap, lifecycle, shared context packaging
- adapters: desktop/editor/terminal integration details

## KUbuntu-specific integration points
- D-Bus APIs for Plasma session/activity/window metadata
- KWin scripting hooks (for richer window-state observation)
- process introspection via `/proc`
- tmux metadata for terminal semantic grouping

## Suggested implementation sequence (prototype-ready)
1. Build observer CLI (`ecf-observe`) dumping normalized JSON events.
2. Add context classifier (`ecf-classify`) that maps events to repo/task context.
3. Persist to SQLite (`ecf-store`) with scene snapshots.
4. Add launcher (`ecf-launch`) for named scene profiles.
5. Connect `hermes-agent` via a local contract (`scene.activate`, `scene.snapshot`, `scene.resume`).

## Example command contract
- `ecf-observe --stream`
- `ecf-scene detect --from-stream`
- `ecf-launch --project /path/to/repo --profile coding --issue jgwill/Miadi#250`
- `ecf-scene resume --scene-id <id>`

## What this unlocks
Before:
- ad hoc agent context from chat-only inputs
- weak continuity across terminal/editor restarts

After:
- explicit environment-wide context capture
- reproducible project scenes
- deterministic resume/handoff behavior for agent workflows
