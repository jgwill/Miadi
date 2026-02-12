# Mission: STC Bots Local Workspace Integration

> **Subissue**: #162
> **Parent**: feat-158 (STC Bot Users Webhook Handler)
> **Session UUID**: d8a1a6df-070a-4852-a8c2-1db6468814e8
> **Started**: 2026-01-30T02:59:43Z

---

## 🎯 Objective

Enable **STC bots (STCGoal, STCIssue, STCMastery)** to automatically activate and operate within **local cloned repositories**, processing 4 key files (`STC.md`, `STCGOAL.md`, `STCISSUE.md`, `STCMASTERY.md`) that drive creative orientation workflows.

---

## 📋 Decomposed Requirements

### 1. **Repository-to-Workspace Mapping Configuration**

Create a configuration system that maps GitHub repositories to local workspace paths:

\`\`\`
Example Configuration:
{
  "jgwill/jgtsrc": {
    "localPath": "/b/trading",
    "stcFiles": ["STC.md", "STCGOAL.md", "STCISSUE.md", "STCMASTERY.md"]
  }
}
\`\`\`

**Key Points:**
- Config file location: `config/stc-workspaces.json` (or similar)
- Auto-cloned repos live at: `/workspace/repos/<owner>/<repo>`
- Custom mappings (like `/b/trading`) take precedence
- API endpoint to manage mappings via miadi-code agent

### 2. **STC Files Schema & Purpose**

| File | Purpose | Related Framework |
|------|---------|-------------------|
| `STC.md` | Master structural tension chart overview | `llms-structural-tension-charts.txt` |
| `STCGOAL.md` | Desired outcomes, creative orientation | `llms-creative-orientation.txt` |
| `STCISSUE.md` | Current reality issues, problem tracking | Links to GitHub Issues |
| `STCMASTERY.md` | Skills to develop, learning observations | Competency progression |

**Relational Structure:**
\`\`\`
STCGOAL.md (Desired Outcome)
    ↕ [Structural Tension]
STCISSUE.md (Current Reality)
    ↓ [Resolution Path]
STCMASTERY.md (Skills to Develop)
    ↓ [Integration]
STC.md (Unified Chart)
\`\`\`

### 3. **Handler Enhancement: Launch into Local Workspace**

Modify existing STC handlers (`.github-hooks/stc*`) to:
1. Resolve webhook payload `repository.fullName` → local workspace path
2. Change working directory to the cloned repo
3. Load and parse STC files if they exist
4. Generate narrative beats via `coaia-narrative` MCP tool
5. Update structural tension charts based on webhook events

### 4. **Bot-Specific Behaviors**

| Bot | Trigger Events | Primary Action |
|-----|----------------|----------------|
| `@stcgoal` | Issue/comment mentions | Create/update STCGOAL.md, generate narrative beats |
| `@stcissue` | Issue events, assignments | Update STCISSUE.md, link to GitHub issues |
| `@stcmastery` | PR reviews, commits | Update STCMASTERY.md, track skill observations |

### 5. **API & Dashboard Requirements**

**API Endpoints (for miadi-code agent):**
- `GET /api/stc/workspaces` - List configured workspaces
- `POST /api/stc/workspaces` - Add/update workspace mapping
- `DELETE /api/stc/workspaces/:id` - Remove mapping
- `GET /api/stc/files/:owner/:repo` - Get STC files for a repo
- `POST /api/stc/files/:owner/:repo/:filename` - Update STC file

**Dashboard Page (`/app/stc-config/`):**
- List all workspace mappings
- Add/edit mappings
- View STC file status per repo
- Trigger manual bot activation

### 6. **Integration with miadi-code Agent**

The `miadi-code/` terminal agent companion should:
- Expose CLI commands to configure workspaces
- Be able to invoke STC bot handlers programmatically
- Read/write STC files through API
- Support both manual and webhook-triggered activation

---

## 🔧 Implementation Plan

### Phase 1: Configuration System ✅
- [x] Create `config/stc-workspaces.json` schema
- [x] Create API routes for workspace management
- [x] Add workspace resolution utility function

### Phase 2: Handler Enhancement ✅
- [x] Modify `stc` handler to resolve local workspace
- [x] Add STC file loading/parsing logic
- [x] Integrate with `coaia-narrative` MCP for narrative beats (API ready)
- [x] Connect to structural tension chart operations

### Phase 3: Dashboard UI ✅
- [x] Create `/app/stc-config/page.tsx`
- [x] Build workspace list component
- [x] Add workspace form component
- [x] Add STC file reference display

### Phase 4: miadi-code Integration ✅ (Completed 2026-01-30)
- [x] Add STC workspace CLI commands to miadi-code (`/stc` family)
- [x] Implement API client for STC operations (`src/stc/workspace-client.ts`)
- [x] RISE specification created (`miadi-code/rispecs/SPEC.md`)
- [ ] Test end-to-end automation flow (pending real workspace testing)

---

## 📂 Files to Create/Modify

### New Files:
\`\`\`
config/stc-workspaces.json          # Workspace mapping config
app/api/stc/workspaces/route.ts     # Workspace CRUD API
app/api/stc/files/[...path]/route.ts # STC file operations API
app/stc-config/page.tsx             # Dashboard page
lib/stc/workspace-resolver.ts       # Resolve repo → local path
lib/stc/file-parser.ts              # Parse STC markdown files
\`\`\`

### Modify:
\`\`\`
.github-hooks/stc                   # Add workspace resolution
.github-hooks/stcgoal               # Add file operations
.github-hooks/stcissue              # Add file operations  
.github-hooks/stcmastery            # Add file operations
\`\`\`

---

## 🎭 Three-Universe Interpretation

| Universe | Interpretation |
|----------|----------------|
| 🔧 **Engineer** | Configuration-driven workspace mapping enables deterministic local file operations |
| 🟣 **Ceremony** | STC files become sacred artifacts—goals, issues, mastery form a living record of creative journey |
| 🌸 **Story Engine** | Each webhook becomes a plot point updating the protagonist's structural tension chart |

---

## 🔗 Dependencies

- Existing STC handlers in `.github-hooks/` ✅
- `scripts/fn_llm.sh` functions ✅
- `coaia-narrative` MCP tool for structural tension charts
- miadi-code agent (`miadi-code/`) for CLI integration
- Redis for storing workspace configurations

---

## 📝 Success Criteria

1. ✅ Webhook to `jgwill/jgtsrc` resolves to `/b/trading` workspace
2. ✅ STC handlers can read/write `STCGOAL.md`, `STCISSUE.md`, `STCMASTERY.md`
3. ✅ Dashboard allows managing workspace mappings
4. ✅ miadi-code agent can configure workspaces via CLI
5. ✅ Narrative beats generated on relevant webhook events
