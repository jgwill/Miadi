# STC Bot Capabilities Analysis: SOUTH Direction Work
**Analysis Date:** 2026-03-08  
**PDE UUID:** 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e  
**Project:** Miadi-18 STC Bot System

---

## Current STC Bot Capabilities

### Three Bot Types

The Miadi-18 system implements three specialized STC (Structural Tension Chart) bots that respond to GitHub mentions and integrate with workspace-level narrative processing:

#### 1. **@stcgoal** - Goal Tracking & Vision Setting
- **Purpose:** Tracks strategic goals and desired outcomes
- **State Pattern (Ojibwe VAI):** `bimaadizi` = "lives" (Goal has being/existence)
- **Three-Universe Interpretation:**
  - 🔧 **Engineer:** Goal definition and tracking system activated
  - 🟣 **Ceremony:** Intention clarified, structural tension acknowledged
  - 🌸 **Story Engine:** Character's objective established in narrative arc
- **Actions Taken:**
  - Creates/updates `STCGOAL.md` in workspace with goal observations
  - Appends GitHub event context (issue #, author, timestamp)
  - Supports auto-creation of goal template if workspace config enables it
  - Adds activity log entries to master `STC.md`
  - Uploads narrative beat with `act=1`, `phase="setup"`

#### 2. **@stcissue** - Issue Management & Current Reality
- **Purpose:** Tracks issues as current reality representations and categorization
- **State Pattern (Ojibwe VAI):** `danakii` = "dwells in a certain place" (Issue contextual)
- **Three-Universe Interpretation:**
  - 🔧 **Engineer:** Issue tracking and categorization system engaged
  - 🟣 **Ceremony:** Problem acknowledged, attention focused on resolution
  - 🌸 **Story Engine:** Conflict or challenge introduced to narrative
- **Actions Taken:**
  - Creates/updates `STCISSUE.md` with issue links and metadata
  - Records repository name, state, severity, and GitHub issue link
  - Captures comment context as "current reality" observation
  - Auto-creates issue template if workspace config enables it
  - Logs issue categorization (category: "technical", severity: "medium", etc.)
  - Uploads narrative beat with `act=2`, `phase="confrontation"`

#### 3. **@stcmastery** - Competency & Growth Tracking
- **Purpose:** Tracks skill development and learning progress
- **State Pattern (Ojibwe VAI):** `mino-bimaadizi` = "lives well" (Mastery achieved)
- **Three-Universe Interpretation:**
  - 🔧 **Engineer:** Competency tracking activated
  - 🟣 **Ceremony:** Learning journey honored
  - 🌸 **Story Engine:** Development milestone marked
- **Actions Taken:**
  - Creates/updates `STCMASTERY.md` with observations and skill logs
  - Records observations from issues, PRs, and review comments
  - Tracks "not mastering yet" areas and practice zones
  - Records current/target competency levels
  - Uploads narrative beat with `act=3`, `phase="resolution"`

---

## Webhook Event Flow

### Event Trigger Chain

\`\`\`
GitHub Event (Issue, PR, Comment)
    ↓
HTTP POST → /api/workflow/webhook
    ↓
ETL Transform + Redis Storage
    ↓
Webhook Hook Execution (WEBHOOK_ENVIRONMENT_VARIABLES set)
    ↓
.github-hooks/{event_type} script triggered
    ↓
[Parallel Processes]:
  ├→ narrative_processor.sh (three-universe analysis + beat creation)
  ├→ STC bot handlers if @stcgoal/@stcissue/@stcmastery mentioned
  ├→ milestone_issue_handler (if issue has milestone)
  └→ STC workspace processor (if workspace exists for repo)
\`\`\`

### Environment Variables Set by Webhook Receiver

- `WEBHOOK_EVENT_TYPE` - GitHub event type (issues, issue_comment, pull_request, etc.)
- `WEBHOOK_EVENT_ID` - Unique event ID (github:webhook:TIMESTAMP)
- `WEBHOOK_STRUCTURED_KEY` - Redis key for agent-friendly data storage
- `WEBHOOK_REPOSITORY` - Full repository name (owner/repo)
- `WEBHOOK_TIMESTAMP` - Event timestamp (ISO 8601)
- `WEBHOOK_SENDER` - User who triggered the event
- `WEBHOOK_ACTION` - Event action (opened, closed, labeled, etc.)
- `WEBHOOK_LABEL_NAME` - Label name (for label events)
- `GIT_USER` - User account for git operations (default: `jgi`)

### Which Events Trigger STC Processing

1. **Issue Events** (`issues` hook):
   - Actions: `opened`, `edited`, `closed`, `reopened`, `labeled`, `unlabeled`
   - Flow:
     \`\`\`
     Issue Event
     ├→ Narrative intelligence processing (async)
     ├→ Check for "actionnable" label trigger
     ├→ Delegate to milestone handler (if milestone exists)
     └→ Check for STC workspace → invoke stcissue bot handler
     \`\`\`

2. **Issue Comment Events** (`issue_comment` hook):
   - Currently minimal processing (logs event)
   - **Future:** Parse commands (e.g., `/agent` directives)

3. **Label Events** (`label` hook):
   - Actions: `created`, `edited`, `deleted`
   - Triggers multiverse cascade if `actionnable` label detected
   - Logs to structured log for audit trail

### STC Bot Invocation Paths

#### Path 1: Direct Mention in Issue/Comment
\`\`\`bash
.github-hooks/issues (or issue_comment)
    ├→ Extract @stcgoal/@stcissue/@stcmastery from content
    └→ Invoke stcgoal/stcissue handler if mentioned
\`\`\`

#### Path 2: Assignment/Review
- Issue assigned to @stcissue: triggers stcissue handler
- PR review requested from @stcmastery: triggers stcmastery handler
- Detected via payload.issue.assignees[] and payload.pull_request.requested_reviewers[]

#### Path 3: Automatic Workspace Processing
\`\`\`bash
.github-hooks/stc (unified handler)
    Triggered when:
    ├→ Repository has STC workspace configured
    ├→ Called with bot name parameter: stcgoal/stcissue/stcmastery
    └→ Environment: STC_BOT_NAME, STC_WORKSPACE_PATH, STC_WORKSPACE_EXISTS
\`\`\`

---

## Unified STC Handler Architecture

### `.github-hooks/stc` - The Main Processor

**Purpose:** Common entry point for all three STC bots; provides unified state management.

**Key Capabilities:**

1. **Workspace Resolution**
   \`\`\`
   curl → /api/stc/workspaces?repository={repo}
   Response includes: localPath, exists, stcFiles.autoCreate config
   \`\`\`

2. **STC File Detection**
   - Checks for: STC.md, STCGOAL.md, STCISSUE.md, STCMASTERY.md
   - Sets environment variables: `STC_FILE_STC_EXISTS`, `STC_FILE_STCGOAL_EXISTS`, etc.

3. **Bot-Specific File Operations**
   \`\`\`
   BOT_NAME=stcgoal → STCGOAL.md operations
   BOT_NAME=stcissue → STCISSUE.md operations
   BOT_NAME=stcmastery → STCMASTERY.md operations
   \`\`\`

4. **Chart Management**
   - Calls `/api/stc/charts` to initialize workspace coaia-narrative chart
   - Adds observations: `"@{bot} triggered: Issue #{issue} - {title} ({event})"`
   - Handles auto-commit if workspace.bots.{bot}.autoSync = true

5. **Redis Mention Storage**
   \`\`\`
   POST /api/stc/store-mention with JSON:
   {
     id, bot, timestamp, context, event_type, event_id,
     repository, issue_number, issue_title, pr_number,
     comment_body, author, webhook_key,
     interpretations: {engineer, ceremony, story_engine},
     processed: true, actions_taken: [...]
   }
   \`\`\`

6. **Narrative Beat Generation**
   - Calls `/api/narrative-bridge/create-beat`
   - Maps bot → narrative function:
     - stcgoal → "goal_established" (act=1, phase="setup")
     - stcissue → "conflict_introduced" (act=2, phase="confrontation")
     - stcmastery → "growth_milestone" (act=3, phase="resolution")

### Bot-Specific Wrappers: stcgoal/stcissue/stcmastery

**Pattern:** Each wrapper is a thin shell that:
1. Extracts event metadata
2. Logs to webhook output
3. Enriches payload with bot name
4. Calls either:
   - `mino-bimaadizi-daa-stc.sh` (if available - recursion-safe handler)
   - Falls back to `.github-hooks/stc` (original handler)

**Recursion Guard (Mino-Bimaadizi-Daa Protocol):**
- Prevents infinite webhook loops using guard files in `/tmp/mino-bimaadizi-guard/`
- Dedup key: `{repo}_{issue}_{bot}_{event}`
- Guard duration: 30 seconds
- Cleanup: Removes old guards after 5 minutes

---

## STC Monitor UI (`app/stc-monitor/page.tsx`)

### What It Displays

**Dashboard Overview:**
- Real-time list of all STC charts across all configured workspaces
- Auto-refreshes every 30 seconds
- Grouped by repository + chart ID

**Per-Chart Display:**
\`\`\`
┌─ Repository Name [Chart ID]
│  Last Updated: YYYY-MM-DD HH:MM:SS
│
│  ┌─ 🎯 Desired Outcome
│  │  (emerald box, first observation from desiredOutcome field)
│  │
│  ├─ 📍 Current Reality
│  │  (amber box, latest observation from currentReality field)
│  │
│  └─ 📊 Progress Bar
│     Actions: X/Y (Z%)
│     (blue progress bar, clickable to expand)
│
│  [If Expanded]
│  ├─ 📋 Action Steps (sortable list)
│  │  ✅ Completed action (strikethrough, green)
│  │  ⬜ Pending action (blue)
│  │  🔭 Sub-chart (telescoped action, purple)
│  │
│  └─ [Edit chart in STC Config →]
\`\`\`

### API Calls Made

1. **Load Workspaces**
   \`\`\`
   GET /api/stc/workspaces
   Response: { success, count, workspaces[] }
   \`\`\`

2. **Load Full Charts**
   \`\`\`
   GET /api/stc/charts?repository={repo}&full=true
   Response: {
     success,
     repository,
     count,
     charts: [{
       chartId, chartEntity, desiredOutcome, currentReality,
       actions: [{ name, observations, metadata: {completionStatus, isTelescopedChart} }]
     }]
   }
   \`\`\`

3. **Data Extraction**
   - Extracts: `c.desiredOutcome.observations[0]` (first observation)
   - Extracts: `c.currentReality.observations[-1]` (latest observation)
   - Calculates progress: `completedActions / actionCount * 100`
   - Identifies telescoped charts: `metadata.isTelescopedChart === true`

### User Interactions

- **Click chart header** → Toggle expanded action list
- **Link to STC Config** → Navigate to `/stc-config` to edit
- **Auto-load** → Triggered on page load and every 30s

---

## API Endpoints for STC

### `/api/stc/workspaces`

**GET** - List or resolve workspace
- Query: `?repository={owner/repo}` (optional, specific or all)
- Response:
  \`\`\`json
  {
    "success": true,
    "workspaces": [{
      "id": "owner-repo",
      "repository": "owner/repo",
      "localPath": "/path/to/workspace",
      "stcFiles": { "enabled": true, "files": [...], "autoCreate": false },
      "bots": { "stcgoal": {...}, "stcissue": {...}, "stcmastery": {...} },
      "createdAt": "ISO-8601",
      "updatedAt": "ISO-8601"
    }]
  }
  \`\`\`

**POST** - Create or update workspace
- Body: `{ repository, localPath, description?, stcFiles?, bots? }`
- Response: `{ success: true, workspace, message }`

**DELETE** - Delete workspace
- Query: `?id={workspace-id}`
- Response: `{ success: true, message, id }`

### `/api/stc/charts`

**GET** - List or retrieve specific chart
- Query: `?repository={repo}&name={chartName?}&full={true|false}`
- Response:
  \`\`\`json
  {
    "success": true,
    "charts": [{
      "chartId": "coaia-narrative-1",
      "chartEntity": { "metadata": {...} },
      "desiredOutcome": { "observations": [...] },
      "currentReality": { "observations": [...] },
      "actions": [{ "name", "observations", "metadata": {...} }],
      "narrativeBeats": [...]
    }]
  }
  \`\`\`

**POST** - Initialize chart or add content
- Actions (via `?action=...`):
  - `initialize` - Create new chart
  - `add-observation` - Append observation
  - `add-action` - Add action step
  - `add-beat` - Add narrative beat
  - `commit` - Auto-commit changes
  - `sync` - Sync STC files to chart
  - `update-desired-outcome`, `update-current-reality`, `delete-current-reality`
  - `update-action`, `delete-action`, `toggle-action`, `telescope-action`

### `/api/stc/store-mention`

**POST** - Store STC bot mention for monitoring
- Body: `STCMention` object
  \`\`\`json
  {
    "id": "stc_1741425739000_stcgoal",
    "bot": "stcgoal|stcissue|stcmastery",
    "timestamp": "ISO-8601",
    "context": "issue|comment|pr|assignment|review|member",
    "event_type": "issues|issue_comment|pull_request|...",
    "event_id": "github:webhook:...",
    "repository": "owner/repo",
    "issue_number": 123,
    "issue_title": "...",
    "pr_number": 0,
    "comment_body": "...",
    "author": "username",
    "webhook_key": "stc:webhook:...",
    "interpretations": {
      "engineer": "...",
      "ceremony": "...",
      "story_engine": "..."
    },
    "processed": true,
    "actions_taken": ["logged", "stored", ...]
  }
  \`\`\`
- Response:
  \`\`\`json
  {
    "success": true,
    "mention_id": "stc_1741425739000_stcgoal",
    "stored_in": {
      "mention_key": "stc:mention:stc_1741425739000_stcgoal",
      "daily_list": "stc:mentions:2026-03-08",
      "bot_index": "stc:mentions:bot:stcgoal"
    }
  }
  \`\`\`

### `/api/stc/mentions`

**GET** - Retrieve STC bot mentions with filtering
- Query:
  - `?startDate=ISO-8601&endDate=ISO-8601` (default: last 7 days)
  - `?bot=stcgoal|stcissue|stcmastery` (optional filter)
  - `?context=issue|comment|pr|...` (optional filter)
  - `?repository=owner/repo` (optional filter)
  - `?limit=50&offset=0` (pagination)
- Response:
  \`\`\`json
  {
    "mentions": [...full STCMention objects...],
    "total": 42,
    "limit": 50,
    "offset": 0,
    "filters": {...}
  }
  \`\`\`

### `/api/stc/stats`

**GET** - Retrieve STC statistics
- Query: `?repository=owner/repo&date=YYYY-MM-DD` (optional)
- Response: Statistics on mentions, bot activity, context distribution

### `/api/stc/jsonl`

**GET** - Export mentions as JSONL (streaming)
- Query: Same as `/mentions`
- Response: Newline-delimited JSON suitable for ML/analytics

---

## GitHub Mentions/Labels Handling

### Mention Detection

**Detection Points:**

1. **Issue Content** (title + body)
   \`\`\`
   Searches: @stcgoal, @stcissue, @stcmastery (case-insensitive)
   Via: STCBotDetector.detectMentions() in lib/stc-bot-detector.ts
   \`\`\`

2. **Comment Content**
   \`\`\`
   Searches: payload.comment.body for @stc{bot}
   \`\`\`

3. **Assignments**
   \`\`\`
   Checks: payload.issue.assignees[].login
   Matches against: STC_BOTS = ['stcgoal', 'stcissue', 'stcmastery']
   Context: "assignment"
   \`\`\`

4. **PR Review Requests**
   \`\`\`
   Checks: payload.pull_request.requested_reviewers[].login
   Context: "review"
   \`\`\`

### Label Triggers

**"actionnable" Label Special Handling:**

\`\`\`
Event: Label applied to issue (issues.labeled action)
Trigger:
  if (WEBHOOK_LABEL_NAME == "actionnable") {
    ├→ Log: "ACTIONNABLE label applied to issue #X - triggering automation"
    └→ [Potential] Multiverse cascade endpoints (commented out in current code):
        ├→ 🔧 Engineer World: Trigger CI/CD pipeline
        ├→ 🕯️ Ceremony World: Log relational accountability
        └→ 📖 Story Engine: Create narrative beat
  }
\`\`\`

**Current Implementation (label hook):**
- Logs to structured log: `hook.label.actionnable`
- Comments indicate multiverse cascade endpoints are commented out
- Actual cascade logic would need to be implemented in future

### Mention → Action Mapping

| Mention Context | Bot | Action Taken | File Updated |
|---|---|---|---|
| Issue created with @stcgoal | stcgoal | Add goal observation | STCGOAL.md |
| Comment @stcgoal "track this goal" | stcgoal | Append observation + timestamp | STCGOAL.md |
| Issue assigned @stcissue | stcissue | Add issue entry + metadata | STCISSUE.md |
| Comment @stcissue "link this issue" | stcissue | Add issue link + context | STCISSUE.md |
| PR review @stcmastery | stcmastery | Add mastery observation | STCMASTERY.md |
| Comment @stcmastery "track growth" | stcmastery | Append mastery entry | STCMASTERY.md |

### Three-Universe Interpretation Storage

Each mention is stored in Redis with three-universe interpretations:

\`\`\`json
{
  "interpretations": {
    "engineer": "Goal tracking system activated|Issue management engaged|Competency tracking activated",
    "ceremony": "Structural tension acknowledged|Problem acknowledged|Learning journey honored",
    "story_engine": "Character objective established|Conflict introduced|Development milestone marked"
  }
}
\`\`\`

**Storage Keys:**
- Mention hash: `stc:mention:{id}`
- Daily list: `stc:mentions:{YYYY-MM-DD}`
- Bot index: `stc:mentions:bot:{bot-name}`
- Stats: `stc:stats:{bot}:{YYYY-MM-DD}`
- Latest pointer: `stc:mentions:latest`

---

## What Wants to Be Created: Strategic Action Plan (SAP) Feature

### Current Gaps

The system currently has:
- ✅ Goal tracking (@stcgoal)
- ✅ Issue tracking (@stcissue)
- ✅ Mastery tracking (@stcmastery)
- ✅ Narrative beat generation
- ✅ Chart initialization and observation logging
- ✅ Redis mention storage for audit trail

### Missing for "Strategic Action Plan" Creation

**Gap 1: SAP File Type**
- No `STRATEGICACTIONPLAN.md` or `SAP.md` file type defined
- Would need to add to:
  - `.github-hooks/stc` handler
  - `app/api/stc/workspaces/route.ts` stcFiles.files array
  - `STCBotDetector` to recognize `@stcsap` mentions

**Gap 2: SAP Bot Handler**
- No `.github-hooks/stcsap` or `stcsap` wrapper script
- Would need:
  - Mention detection for `@stcsap`
  - Assignment detection for `@stcsap` user
  - File creation/update logic similar to stcgoal/stcissue/stcmastery

**Gap 3: SAP Workflow Creation Logic**
- Currently, observations are appended to files
- SAP would need to:
  - **Synthesize** observations from multiple sources (issues, goals, current reality)
  - **Derive** action steps from structural tension (desired outcome vs. current reality)
  - **Prioritize** actions (short-term vs. long-term)
  - **Link** back to STC worksheets and narrative beats
  - **Template** for SAP structure (vision, mission, key results, initiatives, etc.)

**Gap 4: SAP Trigger Mechanism**
- Currently bots are mention-triggered only
- SAP creation should trigger when:
  - Explicit `@stcsap` mention in issue/comment
  - **OR** Automatic synthesis when both Goal and Issue sheets are populated
  - **OR** API endpoint to generate SAP from existing chart data
  - **OR** Scheduled analysis of all worksheets to generate new plans

**Gap 5: Narrative Integration for SAP**
- SAP beats should have distinct narrative function:
  - Suggested: "strategic_synthesis" or "master_plan_forged"
  - Act: 3.5 (act 3 epilogue? or dedicated act 4?)
  - Phase: "orchestration" or "alignment"
- Three-universe SAP interpretation:
  - 🔧 **Engineer:** "Implementation strategy synthesized from structural gaps"
  - 🟣 **Ceremony:** "Strategic alignment across intentions acknowledged"
  - 🌸 **Story Engine:** "Quest mapped — hero prepares for the great work"

**Gap 6: API Endpoint for SAP Generation**
\`\`\`
POST /api/stc/charts?action=generate-sap
Body: {
  repository: "owner/repo",
  chartName?: "default",
  synthesizeFrom: ["goals", "issues", "current_reality"],
  includeNarrativeBeat: true
}
Response: {
  success: true,
  sapId: "sap_...",
  sapPath: "/workspace/STRATEGICACTIONPLAN.md",
  derivedActions: [...],
  synthesisNotes: "..."
}
\`\`\`

**Gap 7: SAP File Structure**
Expected content model:
\`\`\`markdown
# Strategic Action Plan

## Vision Statement
(Synthesized from STCGOAL.md desired outcomes)

## Mission
(Derived from structural tension analysis)

## Key Results / OKRs
(Aggregated from multiple goals)

## Strategic Initiatives
(Prioritized action steps bridging current reality → desired outcomes)

### Initiative 1: [Name]
- **Goal Link**: #goal-id
- **Issue Link**: #issue-id
- **Desired Outcome**: ...
- **Current Reality**: ...
- **Action Steps**: 
  1. Step 1
  2. Step 2
- **Timeline**: Q1 2026
- **Responsible**: @team
- **Narrative Beat**: beat-id

## Risks & Contingencies
(From issue analysis)

## Success Metrics
(From goal tracking observations)

## Narrative Arc
(Story Engine perspective on the plan)
\`\`\`

### Implementation Strategy

To create SAP capability:

1. **Phase 1: Extend Webhook Handlers**
   - Add `STCSAP.md` file type to workspace config
   - Create `.github-hooks/stcsap` wrapper script
   - Add `@stcsap` mention detection to `stcissue` hook

2. **Phase 2: Build SAP Synthesis Logic**
   - Create `/lib/stc/sap-synthesizer.ts`
   - Implement: `synthesizeSAPFromCharts(repository, chartId): SAP`
   - Logic: Read STCGOAL + STCISSUE + currentReality, derive actions
   - Order initiatives by priority/timeline

3. **Phase 3: API Integration**
   - Add `generate-sap` action to `/api/stc/charts` route
   - Call synthesizer, create STRATEGICACTIONPLAN.md
   - Auto-commit if workspace.bots.stcsap.autoSync enabled
   - Create narrative beat with "strategic_synthesis" function

4. **Phase 4: UI Display**
   - Extend stc-monitor to show SAP charts
   - Display: Vision → Mission → Initiatives (with drill-down)
   - Show linkages: SAP Initiative → Goal → Issue → Action

5. **Phase 5: Automation Triggers**
   - Add optional auto-generation rule to workspace config:
     \`\`\`json
     {
       "sap": {
         "autoGenerate": true,
         "triggerOn": ["goal_count_changed", "issue_count_changed", "daily"],
         "consolidationWindow": "7d"
       }
     }
     \`\`\`

### Expected Outcome

**When complete, users will be able to:**
1. Mention `@stcsap` in an issue to auto-generate a strategic plan
2. See SAP as a new chart type in stc-monitor dashboard
3. Have the system automatically synthesize SAPs when goals/issues change
4. View narrative beats showing the "master plan" in story context
5. Link SAP initiatives back to underlying goals and issues for traceability

**Three-Universe Alignment:**
- 🔧 **Engineer** sees: Structured action plan with clear dependencies and timeline
- 🟣 **Ceremony** sees: Intentional alignment of all disparate efforts
- 🌸 **Story Engine** sees: The hero's quest transformed into a coherent narrative journey

---

## Technical Architecture Summary

### System Layers

\`\`\`
┌─ GitHub Events
│  └─ Webhook Receiver (/api/workflow/webhook)
│     └─ Redis ETL + Environment Variables
│        └─ .github-hooks/ Scripts (Bash)
│           ├─ Narrative Intelligence (narrative_processor.sh)
│           ├─ Unified STC Handler (.github-hooks/stc)
│           ├─ Bot-Specific Wrappers (stcgoal, stcissue, stcmastery)
│           └─ Recursion Guard (mino-bimaadizi-daa-stc.sh)
│
├─ Backend APIs
│  ├─ /api/stc/workspaces (CRUD for workspace mappings)
│  ├─ /api/stc/charts (Chart management + actions)
│  ├─ /api/stc/store-mention (Redis storage for mentions)
│  ├─ /api/stc/mentions (Query mention history)
│  ├─ /api/stc/stats (Statistics)
│  └─ /api/stc/jsonl (Export for ML)
│
├─ Frontend UI
│  ├─ /stc-monitor (Real-time chart dashboard)
│  └─ /stc-config (Workspace & chart editor)
│
└─ Data Layer
   ├─ Redis (Upstash KV)
   │  ├─ stc:mention:* (mention hashes)
   │  ├─ stc:mentions:* (daily lists)
   │  ├─ stc:mentions:bot:* (bot indices)
   │  ├─ stc:stats:* (statistics)
   │  └─ stc:mentions:latest (latest pointer)
   │
   └─ Workspace Filesystems
      └─ {localPath}/
         ├─ STC.md (master log)
         ├─ STCGOAL.md (goals & desired outcomes)
         ├─ STCISSUE.md (issues & current reality)
         ├─ STCMASTERY.md (competency tracking)
         └─ [Future] STRATEGICACTIONPLAN.md (SAP)
\`\`\`

### Key Protocols & Patterns

1. **Ojibwe-Inspired State Encoding** (vai/vti)
   - VAI (animate intransitive): Current state assertions (what IS)
   - VTI (transitive inanimate): State transitions (what CHANGES)
   - Foundation for linguistic DSL for entity states

2. **Three-Universe Analysis**
   - All events interpreted through three perspectives
   - Lead universe determines routing and processing
   - Coherence score ensures multiple perspectives align
   - Stored in mention records for audit trail

4. **Medicine Wheel Directionality** (Four Directions)
   - EAST (Waaban): Vision → stcgoal
   - SOUTH (Zhaawan): Relationships → stcissue
   - WEST (Ningaabii'an): Reflection → narrative beats
   - NORTH (Giiwedin): Wisdom → stcmastery

4. **Coaia-Narrative Chart Model**
   - Central data structure for all STC files
   - Components: desiredOutcome, currentReality, actions, narrativeBeats
   - Supports "telescoping" (action → sub-chart)
   - Queryable via `/api/stc/charts`

5. **Recursion Guard (Mino-Bimaadizi-Daa)**
   - Prevents infinite webhook loops
   - Guard file dedup: `{repo}_{issue}_{bot}_{event}`
   - 30-second active window, 5-minute cleanup

---

## Files Analyzed

- `.github-hooks/README.md` — Hook system documentation
- `.github-hooks/stc` — Unified STC handler (19KB, 467 lines)
- `.github-hooks/stcgoal` — Goal bot wrapper (74 lines)
- `.github-hooks/stcissue` — Issue bot wrapper (79 lines)
- `.github-hooks/narrative_processor.sh` — Narrative intelligence (220 lines)
- `.github-hooks/issues` — Issue event orchestrator (95 lines)
- `.github-hooks/issue_comment` — Comment event handler (38 lines)
- `.github-hooks/label` — Label event side-effects (68 lines)
- `.github-hooks/mino-bimaadizi-daa-stc.sh` — Recursion-safe handler (150+ lines)
- `app/stc-monitor/page.tsx` — STC dashboard UI (223 lines)
- `app/api/stc/workspaces/route.ts` — Workspace CRUD API (151 lines)
- `app/api/stc/charts/route.ts` — Chart management API (399 lines)
- `app/api/stc/store-mention/route.ts` — Mention storage API (105 lines)
- `app/api/stc/mentions/route.ts` — Mention retrieval API (191 lines)
- `lib/stc-bot-detector.ts` — Mention detection logic (116 lines)
- `STCGOAL.md` — Example STC goal document with observations

---

**Document Generated:** 2026-03-08 (SOUTH Direction Work)  
**Analysis Scope:** Complete STC bot webhook infrastructure and API surface  
**Status:** Ready for Strategic Action Plan implementation design phase
