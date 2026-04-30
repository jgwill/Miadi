# Hermes Navigator — ECF Prototype Spec
<!-- Ref: jgwill/Miadi#250; jgwill/Miadi#265 -->

**Status:** Implemented (Phase 1 prototype)
**Branch:** `copilot/create-functional-prototype`
**Related:** `docs/architecture/kubuntu-environment-context-orchestrator-prototype.md`

---

## Purpose

Define the Environment Context Fabric (ECF) — the infrastructure layer that
detects open windows/terminals/editors, infers their project context, and lets
a local orchestrator (Hermes Navigator / `hnavig`) activate or resume scoped
workspace scenes.

ECF adds to Hermes Navigator three new planes on top of the existing tmux
universe-detection substrate:

| Plane | Component | CLI |
|-------|-----------|-----|
| Observation | `DesktopObserver` | `hnavig ecf observe` |
| Context graph | existing `ContextEngine` + `UniverseDetector` | `hnavig context` |
| Actuation | `SceneStore` + `SceneLauncher` | `hnavig scene *` |

---

## ECF Observation Plane

### Component: `DesktopObserver`

**File:** `hermes_navigator/desktop_observer.py`

Enumerates open windows and processes, emitting `WindowEvent` records.

#### Signal priority

1. `wmctrl -l -G -p` — X11/KDE window list with PID, geometry, title (requires wmctrl)
2. `/proc/<pid>/comm` + `/proc/<pid>/cwd` — portable fallback (no desktop required)

#### Window classification

Known `comm` names are mapped to semantic app classes:
- `terminal`: konsole, xterm, alacritty, kitty, wezterm, tilix, bash, zsh, fish
- `editor`: code, kate, gedit, vim, nvim, emacs, nano, sublime_text
- `browser`: chromium, firefox, brave, qutebrowser

#### WindowEvent schema

```
timestamp         ISO-8601 UTC
window_id         hex WID (wmctrl) or proc:<pid> (fallback)
app               terminal | editor | browser | other
title             window title from wmctrl, or comm name
pid               process ID
cwd               current working directory (from /proc/<pid>/cwd)
repo_root         nearest ancestor .git root (None if not a repo)
activity_id       KDE Plasma activity UUID (future)
desktop_id        virtual desktop index (from wmctrl)
focus_state       focused | background | minimized
context_confidence  0-100
```

#### CLI

```
hnavig ecf observe [--format table|json] [--stream]
```

`--stream` emits one JSON event line per second until interrupted.

---

## ECF Actuation Plane

### Models (in `models.py`)

**`SceneProfile`** — `coding | review | incident | research`

**`SceneWindow`** — `{app, target, role}` — one window/pane within a scene

**`Scene`** — complete workspace layout:
```
scene_id            UUID
name                human name (default: repo dirname)
project_id          universe ID or project name
project_path        absolute path to repo root
profile             SceneProfile
issue_ref           optional issue reference (e.g. jgwill/Miadi#250)
windows             list[SceneWindow]
created_at          ISO-8601
last_activated      ISO-8601 or None
status              active | snapshot | archived
context_snapshot_id reference to ContextSnapshot (populated by snapshot)
```

### Component: `SceneStore`

**File:** `hermes_navigator/scene.py`

Async SQLite backend (`~/.hermes/scenes.db`) implementing:

| Contract | Method | Description |
|----------|--------|-------------|
| `scene.activate` | `activate_scene(project_path, profile, name, issue_ref, windows)` | Create or update active scene |
| `scene.snapshot` | `snapshot_scene(scene_id, name, context_snapshot_id)` | Freeze scene as snapshot |
| `scene.resume` | `resume_scene(name)` | Restore most recent matching scene |
| — | `list_scenes(include_archived)` | List all scenes |
| — | `get_scene(name)` | Get most recent by name |
| — | `archive_scene(scene_id)` | Mark archived |

Default windows by profile:
- `coding`: terminal + editor at project root
- `review`: terminal + editor at project root
- `incident`: terminal + editor at project root
- `research`: terminal + browser (file://<root>/README.md)

### Component: `SceneLauncher`

**File:** `hermes_navigator/scene.py`

ACTIVE_CONTROLLER mode only. Executes scene activation by spawning windows:

| App class | Strategy |
|-----------|----------|
| `terminal` | konsole → x-terminal-emulator → xterm (first found on PATH) |
| `editor` | code → kate → gedit (first found on PATH) |
| `browser` | xdg-open |

All launch attempts are best-effort: errors are collected and returned, not
raised, so partial launches are always recorded.

### CLI

```
hnavig scene activate <project_path> [--profile coding|review|incident|research]
                                     [--name <name>] [--issue <ref>] [--launch]
                                     [--format json|table]

hnavig scene snapshot [name] [--scene-id <id>] [--format json|table]

hnavig scene resume <name> [--launch] [--format json|table]

hnavig scene list [--archived] [--format json|table]
```

`--launch` requires ACTIVE_CONTROLLER mode (human must confirm via `hnavig mode controller`).

---

## Configuration

`NavigatorConfig` gains `scene_db_path` (default: `~/.hermes/scenes.db`).

---

## Implementation sequence completed

1. ✅ `ecf-observe` — `DesktopObserver` with wmctrl + /proc fallback
2. ✅ `ecf-classify` — existing `UniverseDetector` + `repo_root` in WindowEvent
3. ✅ `ecf-store` — `SceneStore` SQLite backend
4. ✅ `ecf-launch` — `SceneLauncher` (controller mode)
5. ✅ `scene.activate`, `scene.snapshot`, `scene.resume` contracts in CLI

---

## Safety

- `SceneLauncher` is only accessible when `NavigatorMode.ACTIVE_CONTROLLER` is set
  (human-confirmed via `hnavig mode controller`).
- `DesktopObserver` is **read-only**: it never modifies system state.
- All subprocess calls in `SceneLauncher` use list arguments (no shell expansion).

---

## Known gaps / future work

- KDE D-Bus / KWin introspection (richer window metadata without wmctrl)
- `activity_id` population from KDE Plasma session
- `ecf-scene detect --from-stream` (classify stream of events to scene transitions)
- Layout applier (tiling/position by scene profile)
- Integration with daemon context loop (auto-scene detection from context snapshots)
- NCP export of scene activation events
