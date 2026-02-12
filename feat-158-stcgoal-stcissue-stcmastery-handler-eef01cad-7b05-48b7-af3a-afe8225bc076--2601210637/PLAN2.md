# Implementation Plan: STC Bot Monitoring System

## Phase 1: Research & Analysis ✅

### 1.1 Analyzed Commits
✅ 7efa51b - Narrative Beats Page with Auto-Play
✅ fd7d482 - Narrative Beats Explorer UI
✅ fdea21a - Narrative Beats Retrieval Documentation
✅ b0662af - Narrative Beats API Endpoint

**Key Learnings:**
- Pattern: Redis keys like `ncp:beats:YYYY-MM-DD` and `ncp:beat:{beatId}`
- API endpoint: `/api/narrative-bridge/beats` for querying
- UI pattern: React page with filtering, auto-play, multiple views
- Full data retrieval: Beats include all linked data in one response

### 1.2 Existing Infrastructure
✅ `/app/narrative-beats/page.tsx` - Template for monitoring pages
✅ `/app/api/narrative-bridge/beats/route.ts` - Template for query endpoints
✅ `/app/docs/kids/` - TypeScript pages pattern
✅ `mcp_server/src/tools/narrative-bridge-tools.ts` - MCP tools pattern

---

## Phase 2: Redis Schema Design

### 2.1 STC Bot Data Structure

\`\`\`typescript
interface STCMention {
  id: string;                    // stc_1769012345678_stcgoal
  bot: 'stcgoal' | 'stcissue' | 'stcmastery';
  timestamp: string;             // ISO 8601
  context: 'issue' | 'comment' | 'pr' | 'assignment' | 'review';
  
  // GitHub event data
  event_type: string;
  event_id: string;              // github:webhook:260121141641
  repository: string;
  
  // Specific details
  issue_number?: number;
  issue_title?: string;
  pr_number?: number;
  comment_body?: string;
  assignee?: string;
  author?: string;
  
  // Linked data
  webhook_key: string;           // Link to full GitHub webhook
  beat_key?: string;             // Link to narrative beat if created
  
  // Three-universe interpretation
  interpretations: {
    engineer: string;
    ceremony: string;
    story_engine: string;
  };
  
  // Processing status
  processed: boolean;
  actions_taken: string[];
}
\`\`\`

### 2.2 Redis Keys Structure

\`\`\`
stc:mentions:YYYY-MM-DD          # Daily mentions list (LIST)
stc:mention:{mentionId}           # Individual mention (HASH)
stc:mentions:bot:{botName}        # Bot-specific index (LIST)
stc:mentions:latest               # Latest mention pointer (STRING)
stc:stats:{botName}:YYYY-MM-DD    # Daily stats per bot (HASH)
\`\`\`

---

## Phase 3: API Implementation

### 3.1 Create `/app/api/stc/mentions/route.ts`

**Query Parameters:**
- `startDate`, `endDate` - Date range filter
- `bot` - Filter by specific bot (stcgoal, stcissue, stcmastery)
- `context` - Filter by mention context
- `repository` - Filter by repository
- `limit`, `offset` - Pagination

**Response:**
\`\`\`json
{
  "mentions": [STCMention[]],
  "total": 42,
  "limit": 50,
  "offset": 0,
  "filters": { ... }
}
\`\`\`

### 3.2 Create `/app/api/stc/mention/[id]/route.ts`

Get single mention with full linked data (webhook + beat).

### 3.3 Create `/app/api/stc/stats/route.ts`

Bot activity statistics.

---

## Phase 4: UI Implementation

### 4.1 Create `/app/stc-monitor/page.tsx`

**Features:**
- View all STC bot mentions
- Filter by bot, date, context, repository
- Timeline view
- Bot-specific views (tabs for each bot)
- Link to GitHub issues/PRs
- Show three-universe interpretations
- Auto-refresh option

**Design Pattern:**
- Follow `/app/narrative-beats/page.tsx` structure
- Use similar filtering UI
- Add bot-specific theming:
  - 🎯 stcgoal - Yellow/Gold theme
  - 📋 stcissue - Blue theme
  - 🎓 stcmastery - Purple theme

### 4.2 Create Data Display Components

- `STCMentionCard` - Individual mention display
- `STCBotFilter` - Bot selection filter
- `STCTimeline` - Timeline visualization
- `STCStats` - Statistics dashboard

---

## Phase 5: Kids Documentation

### 5.1 Create `/app/docs/kids/stc-bots/page.tsx`

**Interactive Elements:**
- Animated intro to the three bots
- Visual demonstrations of each bot's purpose
- Interactive examples of mentioning bots
- Playground to see how mentions trigger handlers
- Connection to structural tension concepts

**Content Sections:**
1. **Meet the Three Sentinels** - Bot introductions with personalities
2. **What They Do** - Explain goal tracking, issue management, mastery
3. **How to Use Them** - Examples of mentioning in issues/PRs
4. **Behind the Scenes** - How the system detects and processes
5. **Try It Yourself** - Interactive demo

### 5.2 Create `/app/docs/kids/stc-bots/stc-sentinels-interactive/page.tsx`

**Interactive Features:**
- Drag-and-drop bot mentions into issue templates
- See live detection simulation
- Visualize three-universe processing
- Show Redis data structure visually

---

## Phase 6: MCP Server Tools

### 6.1 Create `mcp_server/src/tools/stc-tools.ts`

**Tools:**
\`\`\`typescript
{
  name: "listSTCMentions",
  description: "List STC bot mentions with filtering",
  inputSchema: {
    type: "object",
    properties: {
      bot: { type: "string", enum: ["stcgoal", "stcissue", "stcmastery"] },
      days: { type: "number" },
      limit: { type: "number" }
    }
  }
}

{
  name: "getSTCMention",
  description: "Get single STC mention with full data",
  inputSchema: {
    type: "object",
    properties: {
      mentionId: { type: "string" }
    },
    required: ["mentionId"]
  }
}

{
  name: "getSTCStats",
  description: "Get STC bot activity statistics",
  inputSchema: {
    type: "object",
    properties: {
      bot: { type: "string" },
      period: { type: "string", enum: ["day", "week", "month"] }
    }
  }
}
\`\`\`

### 6.2 Update `mcp_server/src/index.ts`

Add STC tools to available tools list.

---

## Phase 7: Handler Integration

### 7.1 Update `.github-hooks/stcgoal`, `stcissue`, `stcmastery`

Add Redis storage logic:
\`\`\`bash
# Create mention record
MENTION_ID="stc_$(date +%s)000_${BOT_NAME}"
MENTION_DATA="{...}"

# Store in Redis (via API call or direct)
curl -X POST http://localhost:3335/api/stc/store-mention \
  -H "Content-Type: application/json" \
  -d "$MENTION_DATA"
\`\`\`

### 7.2 Create `/app/api/stc/store-mention/route.ts`

Internal endpoint for handlers to store mentions.

---

## Phase 8: Testing with Playwright

### 8.1 Create Test File

`feat-158.../stc-monitor-tests.spec.ts`

**Test Cases:**
1. Page loads and displays mentions
2. Filtering by bot works
3. Filtering by date works
4. Mention cards display correctly
5. Links to GitHub work
6. Auto-refresh functions
7. Bot-specific views work
8. Mobile responsive

### 8.2 Create API Tests

`feat-158.../stc-api-tests.spec.ts`

**Test Cases:**
1. GET /api/stc/mentions returns data
2. Filtering parameters work
3. Pagination works
4. Single mention retrieval works
5. Full data package included
6. Stats endpoint works

### 8.3 Kids Page Tests

`feat-158.../stc-kids-tests.spec.ts`

**Test Cases:**
1. Page loads
2. Interactive elements work
3. Animations display
4. Demo playground functions

---

## Implementation Order

1. ✅ MISSION2.md
2. ✅ PLAN2.md
3. → Design Redis schema
4. → Create API endpoints (`/app/api/stc/`)
5. → Update webhook handlers to store mentions
6. → Create monitoring page (`/app/stc-monitor/page.tsx`)
7. → Create kids documentation pages
8. → Create MCP tools
9. → Write Playwright tests
10. → Execute tests and validate
11. → Create documentation

---

## Success Criteria

- ✅ Monitoring page displays all STC bot mentions
- ✅ Filtering and search work correctly
- ✅ Full data package retrieved (webhook + beat + mention)
- ✅ Kids pages are engaging and educational
- ✅ MCP tools wrap API successfully
- ✅ All Playwright tests pass
- ✅ Mobile responsive design
- ✅ Redis schema is efficient and relational

---

## File Deliverables

### API
- `app/api/stc/mentions/route.ts`
- `app/api/stc/mention/[id]/route.ts`
- `app/api/stc/stats/route.ts`
- `app/api/stc/store-mention/route.ts`

### UI
- `app/stc-monitor/page.tsx`
- `components/stc-monitor/` (various components)

### Kids Docs
- `app/docs/kids/stc-bots/page.tsx`
- `app/docs/kids/stc-bots/stc-sentinels-interactive/page.tsx`

### MCP
- `mcp_server/src/tools/stc-tools.ts`

### Tests
- `feat-158.../stc-monitor-tests.spec.ts`
- `feat-158.../stc-api-tests.spec.ts`
- `feat-158.../stc-kids-tests.spec.ts`

### Documentation
- `feat-158.../IMPLEMENTATION2.md`
- `feat-158.../TESTING2.md`
