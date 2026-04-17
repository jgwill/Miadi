# Deep-Search Report: Hook Behavior & STC Charting API

**Lane:** SOUTH (S1 + S4 combined)  
**Session PDE:** `2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120`  
**Generated:** 2026-04-16T11:15:00Z  
**Status:** Analysis only — no source modifications

---

## 1. Complete Data Flow: Webhook → Handler → API → Chart File

The STC webhook system follows a **three-tier delegation pattern**:

```
GitHub Webhook Event
  │
  ├─► .github-hooks/stcgoal   ─┐
  ├─► .github-hooks/stcissue  ─┼─► scripts/mino-bimaadizi-daa-stc.sh (recursion guard)
  ├─► .github-hooks/stcmastery ─┘         │
  │                                        ▼
  │                              .github-hooks/stc  (unified handler, $BOT_NAME arg)
  │                                        │
  │                               ┌────────┼────────────┐
  │                               ▼        ▼            ▼
  │                          Workspace   Chart API    Redis/Mention
  │                          Resolution  (localhost    Store API
  │                          (GET)       :3335)       (POST)
  │                               │        │
  │                               ▼        ▼
  │                          STC*.md     .coaia/*.jsonl
  │                          append      (chart-manager.ts)
  │
  └─► .github-hooks/milestone_issue_handler  (parallel, independent path)
                     │
                     ▼
              Clone/update repo → generate_milestone_context.sh
```

### Detailed trace for a `stcgoal` mention:

1. **Webhook arrives** → dispatcher routes to `.github-hooks/stcgoal` (`stcgoal:1-75`)
2. **stcgoal** logs header, extracts payload fields, logs to `$LOG_FILE` (`stcgoal:44`)
3. **stcgoal** delegates to `mino-bimaadizi-daa-stc.sh` with enriched payload (`stcgoal:66-73`)
   - Enrichment: `jq --arg bot "stcgoal" '. + {stcBotName: $bot}'` (`stcgoal:68`)
   - Fallback: if mino handler missing, falls back to `stc` directly (`stcgoal:70-72`)
4. **mino-bimaadizi-daa-stc.sh** runs recursion guard (30s dedup), classifies direction, logs Medicine Wheel state, then delegates to `.github-hooks/stc "$BOT_NAME"` (`mino:221`)
5. **stc** handler receives `$BOT_NAME` as `$1`, performs:
   - **Workspace resolution** via API: `GET http://localhost:3335/api/stc/workspaces?repository=${REPO_FULL_NAME}` (`stc:32`)
   - **STC file check**: probes `STC.md`, `STCGOAL.md`, `STCISSUE.md`, `STCMASTERY.md` on disk (`stc:43-48`)
   - **Bot-specific file processing**: `case "$BOT_NAME"` switch appends observations to or creates STC*.md files (`stc:95-219`)
   - **Master STC.md update**: appends activity log entry if `STC.md` exists (`stc:222-230`)
   - **Chart management**: `POST /api/stc/charts` with `action: "initialize"` then `action: "add-observation"` (`stc:246-258`)
   - **Auto-commit**: if `AUTO_COMMIT_CHARTS=true` or `workspace.bots.${BOT_NAME}.autoSync=true`, calls `POST /api/stc/charts` with `action: "commit"` (`stc:262-285`)
   - **Redis mention store**: `POST /api/stc/store-mention` (background) (`stc:372-374`)
   - **Narrative beat**: `POST /api/narrative-bridge/create-beat` (`stc:451-453`)

---

## 2. How the `stc` Handler Processes Events

### 2.1 Workspace Resolution (`stc:28-68`)

```bash
WORKSPACE_INFO=$(curl -s "http://localhost:3335/api/stc/workspaces?repository=${REPO_FULL_NAME}")
WORKSPACE_PATH=$(echo "$WORKSPACE_INFO" | jq -r '.workspace.localPath // ""')
WORKSPACE_EXISTS=$(echo "$WORKSPACE_INFO" | jq -r '.exists // false')
```

This hits `app/api/stc/workspaces/route.ts:GET` → `workspace-resolver.ts:resolveWorkspace()`.

Resolution priority (`workspace-resolver.ts:99-126`):
1. **Explicit mapping**: searches `stc-workspaces.json` for `repository` match (case-insensitive)
2. **Fallback**: constructs path from `defaults.autoClonePath` + `owner/repo` (e.g., `/workspace/repos/jgwill/somerepo`)

### 2.2 STC File Processing (`stc:83-233`)

Bot-specific case switch handles three patterns:
- **stcgoal** (`stc:96-137`): Appends `### Observation from GitHub Event` to `STCGOAL.md`, or creates from template if `autoCreate=true`
- **stcissue** (`stc:139-178`): Appends `## Issue #N - Title` block to `STCISSUE.md`, or creates from template
- **stcmastery** (`stc:180-218`): Appends `### Observation (timestamp)` to `STCMASTERY.md`, or creates from template

All three also update `STC.md` with an activity log entry (`stc:222-230`).

### 2.3 Chart Initialization (`stc:246-253`)

```bash
CHART_INIT_RESPONSE=$(curl -s -X POST http://localhost:3335/api/stc/charts \
  -H "Content-Type: application/json" \
  -d '{"action": "initialize", "repository": "$REPO_FULL_NAME"}')
```

**Critical:** The current `stc` handler calls `initialize` with **no `name` parameter**. This means the API route (`route.ts:85`) passes `name` as `undefined` to `initializeWorkspaceChart()`.

In `chart-manager.ts:73`:
```typescript
const chartName = options?.chartName || repository.replace('/', '-');
```

So the **default chart name** is `repository.replace('/', '-')`. For `jgwill/Miadi`, the chart file becomes `.coaia/jgwill-Miadi.jsonl`.

### 2.4 Observation Addition (`stc:255-258`)

```bash
curl -s -X POST http://localhost:3335/api/stc/charts \
  -d '{"action": "add-observation", "repository": "...", "observation": "..."}'
```

Again, **no `name` parameter** passed. The API route (`route.ts:122`) passes `name` (which is `body.name`, undefined) to `addChartObservation()`.

In `chart-manager.ts:188`:
```typescript
const name = chartName || repository.replace('/', '-');
```

So all observations go to the same default chart.

### 2.5 Auto-Commit Logic (`stc:262-285`)

Two triggers:
1. `AUTO_COMMIT_CHARTS` env var = `"true"` (`stc:16`, default `false`)
2. `workspace.bots.${BOT_NAME}.autoSync` = `true` from workspace config (`stc:243`)

When triggered, calls `POST /api/stc/charts` with `action: "commit"`, which invokes `autoCommitChartChanges()` (`chart-manager.ts:623-677`):
- `git add .coaia/`
- `git commit -m "$message" -- .coaia/`
- `git push &` (background, non-blocking)

---

## 3. `milestone_issue_handler` Analysis

**File:** `.github-hooks/milestone_issue_handler` (123 lines)

### 3.1 What It Does

1. **Filters**: Only proceeds if issue has a milestone (`milestone_issue_handler:24-27`) AND action is `opened` or `milestoned` (`milestone_issue_handler:30-33`)
2. **Dedup**: Uses filesystem-based dedup under `/a/src/_sessiondata/webhook_dedup/` with 10-second window (`milestone_issue_handler:38-57`)
3. **Workspace prep**: Clones or updates the repo at `/workspace/repos/$REPO_OWNER/$REPO_NAME` (`milestone_issue_handler:78-101`)
4. **Context generation**: Delegates to `/src/miette/claude-plan-insights/generate_milestone_context.sh` (`milestone_issue_handler:111-118`)

### 3.2 Where It Breaks / Becomes Stale

**Problem 1: Hardcoded workspace path** (`milestone_issue_handler:21`)
```bash
REPO_WORKSPACE="/workspace/repos/$REPO_OWNER/$REPO_NAME"
```
This bypasses the `stc-workspaces.json` resolution entirely. A workspace mapped to `/src/Miadi` (like `jgwill/Miadi`) would be cloned to `/workspace/repos/jgwill/Miadi` instead of using the configured path.

**Problem 2: No STC chart integration** — `milestone_issue_handler` does not call the chart API at all. No `.coaia/` chart is created or updated for milestone events.

**Problem 3: Stale orchestrator path** (`milestone_issue_handler:111`)
```bash
ORCHESTRATOR_SCRIPT="/src/miette/claude-plan-insights/generate_milestone_context.sh"
```
This path may not exist. The handler silently logs a warning and exits.

**Problem 4: No connection to STC handler** — `milestone_issue_handler` runs as a completely independent path. It does not delegate to `stc` or `mino-bimaadizi-daa-stc.sh`, so milestoned issues get no STC file processing, no chart observations, no narrative beats.

**Problem 5: Uses `WEBHOOK_ACTION` env var** (`milestone_issue_handler:30`) but this is not set within the handler itself — it relies on the external dispatcher setting it.

### 3.3 Available Webhook Payload Fields for Milestones

From the handler's own extraction (`milestone_issue_handler:9-18`):
```bash
ISSUE_NUMBER       # .issue.number
ISSUE_TITLE        # .issue.title
ISSUE_BODY         # .issue.body
ISSUE_LABELS       # .issue.labels | join(", ")
MILESTONE_TITLE    # .issue.milestone.title
MILESTONE_NUMBER   # .issue.milestone.number
MILESTONE_DUE      # .issue.milestone.due_on
REPO_OWNER         # .repository.owner
REPO_NAME          # .repository.name
REPO_DEFAULT_BRANCH # .repository.defaultBranch
```

Additional fields available in standard GitHub webhook payloads (not currently extracted):
- `.issue.milestone.description`
- `.issue.milestone.state` (open/closed)
- `.issue.milestone.open_issues` / `.issue.milestone.closed_issues`
- `.action` (opened, milestoned, edited, etc.)

---

## 4. `mino-bimaadizi-daa-stc.sh` Recursion Guard & Direction Classification

**File:** `scripts/mino-bimaadizi-daa-stc.sh` (228 lines)

### 4.1 Recursion Guard (`mino:40-72`)

- **Guard directory:** `/tmp/mino-bimaadizi-guard/`
- **Guard key format:** `${REPO_FULL_NAME//\//_}_${ISSUE_NUMBER}_${BOT_NAME}_${EVENT_TYPE}`
  - Example: `jgwill_Miadi_42_stcgoal_issue_comment`
- **Dedup window:** 30 seconds (vs `milestone_issue_handler`'s 10 seconds)
- **Cleanup:** Removes guard files older than 5 minutes (`mino:72`)
- **Mechanism:** `touch` on entry, `stat -c %Y` age check on guard file

### 4.2 Four Directions Classification (`mino:75-131`)

Medicine Wheel directional mapping by bot name:

| Bot | Direction | State (vai) | Meaning |
|-----|-----------|-------------|---------|
| `stcgoal` | EAST (Waaban) | `bimaadizi` ("lives") | Vision, new beginnings |
| `stcissue` | SOUTH (Zhaawan) | `danakii` ("dwells in place") | Relationships, growth |
| `stcmastery` | NORTH (Giiwedin) | `mino-bimaadizi` ("lives well") | Wisdom, completion |
| *unknown* | WEST (Ningaabii'an) | `bimaadad` ("it lives") | Reflection, integration |

### 4.3 Mention Counting (`mino:132-147`)

Counts `@stcgoal`, `@stcissue`, `@stcmastery` mentions in combined `$ISSUE_TITLE $ISSUE_BODY $COMMENT_BODY` — but read-only. Does NOT re-trigger handlers for cross-mentioned bots.

### 4.4 Delegation (`mino:214-221`)

Sets `STC_MINO_BIMAADIZI_PROCESSED=true` then pipes payload to `$REPO_ROOT/.github-hooks/stc "$BOT_NAME"`. Note: the `stc` handler does **not** check this env var — it's exported but unused.

---

## 5. Chart File Naming and Storage

### 5.1 `getSTCChartPath()` (`chart-manager.ts:44-48`)

```typescript
export function getSTCChartPath(workspacePath: string, chartName?: string): string {
  const coaiaDir = getCoaiaDir(workspacePath);
  const filename = chartName ? `${chartName}.jsonl` : STC_CHART_SUFFIX;
  return path.join(coaiaDir, filename);
}
```

- **With `chartName`:** `{workspacePath}/.coaia/{chartName}.jsonl`
- **Without `chartName`:** `{workspacePath}/.coaia/stc-chart.jsonl` (the `STC_CHART_SUFFIX` constant at line 32)

### 5.2 Default Chart Name (`chart-manager.ts:73`)

```typescript
const chartName = options?.chartName || repository.replace('/', '-');
```

Every function that accepts optional `chartName` follows the same fallback pattern:
- `initializeWorkspaceChart` (`chart-manager.ts:73`)
- `addChartObservation` (`chart-manager.ts:188`)
- `addChartActionStep` (`chart-manager.ts:253`)
- `addChartNarrativeBeat` (`chart-manager.ts:348`)
- `getWorkspaceChart` (`chart-manager.ts:427`)
- `getFullWorkspaceChart` (`chart-manager.ts:522`)
- And all update/delete/toggle/telescope functions

**Result:** `jgwill/Miadi` → `jgwill-Miadi` → `.coaia/jgwill-Miadi.jsonl`

### 5.3 Chart JSONL Structure

Each chart is a JSONL file with entity/relation records:

| Entity Type | Name Pattern | Purpose |
|------------|-------------|---------|
| `structural_tension_chart` | `{chartId}_chart` | Root entity, holds `level`, `parentChart` |
| `desired_outcome` | `{chartId}_desired_outcome` | The vision / target state |
| `current_reality` | `{chartId}_current_reality` | Accumulates timestamped observations |
| `action_step` | `{chartId}_action_{N}` | Secondary choices |
| `narrative_beat` | `{chartId}_beat_{timestamp}` | Story beats (act, dramatic type) |

Relations: `contains`, `creates_tension_with`, `advances_toward`, `documents`, `telescoped_from`

---

## 6. `chartName` Parameter Support — CONFIRMED ✅

### 6.1 Confirmation

**The chart manager already fully supports named subcharts via `chartName`.** This is the critical finding.

Every public function in `chart-manager.ts` accepts an optional `chartName` parameter:

| Function | chartName param | Fallback | Line |
|----------|----------------|----------|------|
| `initializeWorkspaceChart` | `options.chartName` | `repository.replace('/', '-')` | 73 |
| `addChartObservation` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 188 |
| `addChartActionStep` | `options.chartName` | `repository.replace('/', '-')` | 253 |
| `addChartNarrativeBeat` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 348 |
| `getWorkspaceChart` | `chartName` (2nd arg) | `repository.replace('/', '-')` | 427 |
| `getFullWorkspaceChart` | `chartName` (2nd arg) | `repository.replace('/', '-')` | 522 |
| `updateChartDesiredOutcome` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 693 |
| `updateChartCurrentReality` | `chartName` (4th arg) | `repository.replace('/', '-')` | 735 |
| `deleteChartCurrentReality` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 782 |
| `updateChartActionStep` | `chartName` (4th arg) | `repository.replace('/', '-')` | 828 |
| `deleteChartActionStep` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 869 |
| `toggleChartActionStep` | `chartName` (3rd arg) | `repository.replace('/', '-')` | 913 |
| `telescopeChartActionStep` | `chartName` (4th arg) | `repository.replace('/', '-')` | 963 |

### 6.2 API Route Support

The charts API route (`route.ts`) accepts `name` from the request body and passes it through:
- **GET:** `searchParams.get('name')` → `getWorkspaceChart(repository, chartName)` (`route.ts:35-48`)
- **POST initialize:** `body.name` → `initializeWorkspaceChart(repository, { chartName: name })` (`route.ts:96-98`)
- **POST add-observation:** `body.name` (via `name` destructure at line 85) → `addChartObservation(repository, body.observation, name)` (`route.ts:122`)
- **POST add-action:** `body.name` → `addChartActionStep(repository, body.title, { chartName: name })` (`route.ts:150-154`)
- All other actions follow the same pattern.

### 6.3 How Milestone-Aware Routing Would Integrate

A milestone-named chart for `jgwill/Miadi` milestone "v2.0-alpha" would:

1. **Construct chartName**: e.g., `milestone-v2.0-alpha` or `milestone-{milestone_number}`
2. **Call chart API with `name`**:
   ```bash
   curl -X POST http://localhost:3335/api/stc/charts \
     -d '{"action": "initialize", "repository": "jgwill/Miadi", "name": "milestone-v2.0-alpha",
          "desiredOutcome": "Complete v2.0-alpha milestone"}'
   ```
3. **Result**: creates `.coaia/milestone-v2.0-alpha.jsonl` alongside the existing `.coaia/jgwill-Miadi.jsonl`
4. **Subsequent observations** pass `name: "milestone-v2.0-alpha"` to route them to the milestone chart
5. **Listing**: `GET /api/stc/charts?repository=jgwill/Miadi` returns both charts via `listWorkspaceCharts()` which reads all `.jsonl` files in `.coaia/` (`chart-manager.ts:483`)

**No changes needed in `chart-manager.ts` or `route.ts` to support this.** The API already does it. The only missing piece is **routing logic in the webhook handlers** to detect milestones and construct the `name` parameter.

---

## 7. Where Milestone Routing Logic Should Inject

### 7.1 Option A: Inject into `stc` handler (recommended)

In `.github-hooks/stc`, between workspace resolution (line 48) and chart management (line 239), add milestone detection:

```bash
# After workspace resolution, before chart management
MILESTONE_TITLE=$(echo "$PAYLOAD" | jq -r '.issue.milestone.title // ""')
MILESTONE_NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.milestone.number // 0')

if [ -n "$MILESTONE_TITLE" ] && [ "$MILESTONE_NUMBER" -ne 0 ]; then
  CHART_NAME="milestone-$(echo "$MILESTONE_TITLE" | tr ' /' '-_' | tr '[:upper:]' '[:lower:]')"
else
  CHART_NAME=""  # use default
fi
```

Then modify the chart API calls at lines 246-258 to include `"name": "$CHART_NAME"` when non-empty.

### 7.2 Option B: Inject into `mino-bimaadizi-daa-stc.sh`

Add milestone detection after direction classification (line 123), before delegation (line 221). Enrich payload with `stcChartName` field so the `stc` handler can consume it.

### 7.3 Option C: Inject into each bot handler (`stcgoal`, `stcissue`, `stcmastery`)

Least recommended — would require triple the code duplication.

### 7.4 Recommendation

**Option A** is cleanest because the `stc` handler is the single point that calls the chart API. All three bot handlers eventually delegate to `stc` (either directly or via `mino`). The milestone detection only needs to happen once, at the chart management stage.

---

## 8. `stcgoal`, `stcissue`, `stcmastery` Delegation Patterns

All three follow identical structure:

```
┌─────────────────────────────────────────┐
│  Bot Handler (stcgoal/stcissue/stcmastery) │
│  1. Extract payload                       │
│  2. Log header + Three Universe interps   │
│  3. Log to $LOG_FILE (JSON)               │
│  4. Delegate to mino-bimaadizi-daa-stc.sh │
│     (with enriched payload: stcBotName)   │
│  5. Fallback: delegate to stc directly    │
└─────────────────────────────────────────┘
```

**Key observations:**
- All three have "Future:" comment blocks for unimplemented features (`stcgoal:50-54`, `stcissue:54-59`, `stcmastery:52-57`)
- All three use `WORKSPACE_PATH="/workspace/repos/$REPO_FULL_NAME"` for their own logging, but this path is not used for actual file operations (that happens downstream in `stc`)
- The enrichment via `jq --arg bot "$BOT_NAME" '. + {stcBotName: $bot}'` is how bot identity propagates through `mino` to `stc`

---

## 9. Auto-Commit and Auto-Sync Mechanisms

### 9.1 Shell-level (`stc:262-285`)

Two conditions checked sequentially:
1. `AUTO_COMMIT_CHARTS` env var (`stc:16`, default `false`)
2. `workspace.bots.${BOT_NAME}.autoSync` from workspace config (`stc:243`)

If either is true → `POST /api/stc/charts` with `action: "commit"`.

### 9.2 TypeScript-level (`chart-manager.ts:601-677`)

`isAutoCommitEnabled(repository, botName?)`:
- If `botName` specified: checks `workspace.bots[botName].autoSync`
- Else: returns `true` if **any** bot has `autoSync=true`

`autoCommitChartChanges(repository, message?)`:
- `git add .coaia/` in workspace dir
- `git status --porcelain .coaia/` (short-circuit if no changes)
- `git commit -m "$message" -- .coaia/` (scoped to `.coaia/` only)
- `git push &` (background)

### 9.3 API-level (`route.ts`)

Every mutating action (add-observation, add-action, add-beat, update-*, delete-*, toggle-*, telescope-*) checks:
```typescript
const shouldCommit = body.autoCommit === true || 
  (body.autoCommit !== false && isAutoCommitEnabled(repository));
```

Three-tier override:
1. `body.autoCommit === true` → always commit
2. `body.autoCommit === false` → never commit
3. `body.autoCommit` not set → defer to workspace config

### 9.4 Current Workspace autoSync Status

From `stc-workspaces.json`: only **3 of 22 workspaces** have `autoSync: true`:
- `jgwill/jgtsrc` (all three bots)
- `jgwill/stcdummy` (all three bots — test repo)
- *All others*: `autoSync: false`

---

## 10. Structural Summary & Integration Points

### What exists and works:
- ✅ Bot handlers → mino recursion guard → unified `stc` handler pipeline
- ✅ Workspace resolution via API with 22 configured workspaces
- ✅ STC markdown file processing (append/create)
- ✅ Chart JSONL initialization with `chartName` support
- ✅ Observation, action, beat, telescope, toggle, update, delete operations
- ✅ Auto-commit mechanism (three-tier)
- ✅ Redis mention storage (background)
- ✅ Narrative beat generation

### What is missing for milestone routing:
- ❌ Milestone detection in `stc` handler (payload field extraction)
- ❌ Milestone-to-chartName mapping logic
- ❌ `name` parameter in `stc` handler's chart API calls (currently hardcoded without `name`)
- ❌ Connection between `milestone_issue_handler` and `stc` handler
- ❌ `milestone_issue_handler` does not use workspace-resolver (hardcodes `/workspace/repos/`)

### The `milestone_issue_handler` gap:
The `milestone_issue_handler` exists as a **completely separate code path** that:
1. Does its own workspace management (clone/pull)
2. Does no STC file processing
3. Does no chart management
4. Delegates to an external orchestrator script that may not exist

It should either be **integrated into the `stc` pipeline** or **deprecated in favor of milestone detection within `stc`**.

---

## Appendix A: File Reference Index

| File | Lines | Role |
|------|-------|------|
| `.github-hooks/stc` | 467 | Unified STC handler |
| `.github-hooks/stcgoal` | 75 | Goal bot entry point |
| `.github-hooks/stcissue` | 80 | Issue bot entry point |
| `.github-hooks/stcmastery` | 79 | Mastery bot entry point |
| `.github-hooks/milestone_issue_handler` | 123 | Standalone milestone handler |
| `scripts/mino-bimaadizi-daa-stc.sh` | 228 | Recursion guard + MW classification |
| `lib/stc/chart-manager.ts` | 1113 | Core chart CRUD library |
| `lib/stc/workspace-resolver.ts` | 268 | Workspace mapping + STC file access |
| `app/api/stc/charts/route.ts` | 399 | Chart REST API |
| `app/api/stc/workspaces/route.ts` | 151 | Workspace REST API |
| `config/stc-workspaces.json` | 734 | 22 workspace entries |

## Appendix B: Key Constants

| Constant | Value | Location |
|----------|-------|----------|
| `COAIA_DIR` | `.coaia` | `chart-manager.ts:31` |
| `STC_CHART_SUFFIX` | `stc-chart.jsonl` | `chart-manager.ts:32` |
| Default chartName | `repository.replace('/', '-')` | `chart-manager.ts:73` |
| Recursion guard window | 30 seconds | `mino:62` |
| Milestone dedup window | 10 seconds | `milestone_issue_handler:47` |
| Guard cleanup | 5 minutes | `mino:72` |
| Dedup cleanup | 1 minute | `milestone_issue_handler:57` |
