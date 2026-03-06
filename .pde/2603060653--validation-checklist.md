# WEST Validation Checklist — PDE Multi-Agent Session

**Generated**: 2026-03-06

## Critical Validators (Must Pass)

### 1. Direction Enum Consistency
- [ ] All Direction values are lowercase: "east", "south", "west", "north"
- [ ] DIRECTION_META keys match Direction type
- [ ] API routes handle direction keys consistently

### 2. Auth Pattern Consistency
- [ ] All 5 new API routes use identical Bearer token validation as webhook
- [ ] validateToken function imported or duplicated correctly
- [ ] Non-production fallback preserved

### 3. Middleware Bypass Confirmed
- [ ] middleware.ts line 8 excludes all `/api/` routes
- [ ] `/pde/` page loads without portal auth prompt

### 4. MCP Tool Registration
- [ ] Category 18 appears in tool-registry.ts
- [ ] All 6 tools have correct inputSchema
- [ ] Tools call API routes (not direct Redis)

## Cross-Reference Checks

| Check | Source | Target | Status |
|-------|--------|--------|--------|
| Auth pattern | webhook/route.ts L48 | New routes | ⬜ |
| Redis prefix | webhook/route.ts L93 | lib/pde-redis.ts | ⬜ |
| Type canonical | mcp-pde/types.ts L22 | lib/pde-types.ts | ⬜ |
| Direction enum | pde-types.ts | direction-card.tsx | ⬜ |
| API contract | route handlers | page.tsx fetch calls | ⬜ |
| Trace labels | tracer convention | new trace() calls | ⬜ |

## Test Scenarios

### API Endpoints
- [ ] POST /api/pde/webhook — existing, verify not broken
- [ ] GET /api/pde/{uuid} — returns stored decomposition + validation
- [ ] GET /api/pde/list — returns paginated summaries
- [ ] POST /api/pde/decompose — stores decomposition, indexes in sorted set
- [ ] POST /api/pde/validate — stores validation
- [ ] GET /api/pde/review/{uuid} — returns full review package

### Error Cases
- [ ] Missing Bearer token → 401
- [ ] Invalid UUID → 404
- [ ] Malformed body → 400
- [ ] Server error → 500 with message

### UI Pages
- [ ] /pde loads and shows decomposition list
- [ ] /pde/{uuid} loads and shows detail view
- [ ] Four Directions grid renders with correct colors
- [ ] Action stack shows ordered items with dependency indicators

## Risk Zones

### 🔴 Critical
1. Type mismatch on Direction (case sensitivity)
2. Redis key collision between new routes and existing webhook
3. Webhook regression from import changes

### 🟡 High
4. SPEC v2.0 content loss during update
5. Hook execution timeout (30s limit)
6. MCP tools not callable from LLM context

### 🟠 Medium
7. Skill v2 docs inconsistent with implementation
8. Problem-solving language in SPEC text
9. StructuralValidation schema mismatch with three-universe processor
