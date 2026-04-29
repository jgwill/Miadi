# Security Vulnerability Remediation - Orchestration Plan
**Issue**: jgwill/Miadi#263  
**Branch**: `fix/security-vulnerabilities-263`  
**Created**: 2026-04-29  
**Status**: Planning Phase

## 🎯 Mission Overview

This orchestration plan addresses systemic security vulnerabilities identified in the Miadi-18 platform. The review uncovered 14 distinct vulnerability categories ranging from **Critical** to **Medium** severity, with the core issue being a complete absence of authentication on API routes combined with dangerous capabilities like agent execution, file writes, command injection vectors, and SSRF/open proxy behavior.

**Core Problem**: `middleware.ts` explicitly skips all `/api/*` routes, while many API handlers perform sensitive reads/writes without authentication checks.

## 🏗️ Architectural Strategy

### Three-Phase Approach

1. **Phase 1: Foundation** - Central authentication infrastructure
2. **Phase 2: Critical Surface Lockdown** - High-risk execution, file, and proxy endpoints
3. **Phase 3: Data Integrity** - Redis-backed memory, sessions, and content ownership

### Subagent Orchestration Model

We will employ a **parallel exploration + sequential implementation** strategy:

```
Coordinator Agent (this instance)
    │
    ├─→ [EXPLORE] Security Analysis Agents (parallel)
    │   ├─→ Agent 1: Auth Infrastructure Survey
    │   ├─→ Agent 2: Critical Endpoint Inventory
    │   ├─→ Agent 3: Redis Data Flow Mapping
    │   └─→ Agent 4: Shell Command Audit
    │
    ├─→ [RUBBER-DUCK] Design Review (before implementation)
    │   └─→ Validate architecture decisions
    │
    ├─→ [TASK] Implementation Agents (sequential with validation)
    │   ├─→ Agent 5: Central Auth Layer
    │   ├─→ Agent 6: Agent Execution Lockdown
    │   ├─→ Agent 7: File Operations Security
    │   ├─→ Agent 8: SSRF/Proxy Protection
    │   └─→ Agent 9: Redis Ownership Controls
    │
    └─→ [CODE-REVIEW] Validation Agent
        └─→ Review all changes before final commit
```

## 📊 Vulnerability Severity Matrix

| Category | Count | Priority | Subagent Assignment |
|----------|-------|----------|---------------------|
| **Critical** | 5 | P0 | Agents 5-8 |
| **High** | 8 | P1 | Agents 9-12 |
| **Medium** | 5 | P2 | Agents 13-14 |

## 🔍 Phase 1: Exploration & Inventory (Parallel)

### Subagent 1: Auth Infrastructure Survey
**Type**: `explore`  
**Mission**: Map current authentication patterns and identify reusable components

**Deliverables**:
- Inventory of existing auth helpers (`lib/auth-utils.ts`, `lib/client-auth.ts`)
- Analysis of `middleware.ts` Next.js 16 migration TODO
- Survey of protected vs. public routes
- Recommendation for central auth architecture

**Output Location**: `.mia/branches/fix/security-vulnerabilities-263/exploration/auth-infrastructure.md`

### Subagent 2: Critical Endpoint Inventory
**Type**: `explore`  
**Mission**: Catalog all mutating API routes and classify by risk

**Deliverables**:
- Complete map of 50+ unauthenticated routes (Appendix A)
- Risk classification matrix (Critical/High/Medium/Public-by-design)
- Dependency graph (which routes share utilities)
- Allowlist of legitimately public routes (health checks, provider webhooks)

**Output Location**: `.mia/branches/fix/security-vulnerabilities-263/exploration/endpoint-inventory.md`

### Subagent 3: Redis Data Flow Mapping
**Type**: `explore`  
**Mission**: Trace Redis data ownership patterns across memory, session, and content APIs

**Deliverables**:
- Data flow diagrams for session, memory, story, diary, RAG results
- Current ID generation patterns (predictable vs. unguessable)
- Ownership metadata gaps
- Proposed ownership schema

**Output Location**: `.mia/branches/fix/security-vulnerabilities-263/exploration/redis-ownership.md`

### Subagent 4: Shell Command Audit
**Type**: `explore`  
**Mission**: Find all shell command executions and subprocess spawns

**Deliverables**:
- Complete inventory of `execSync`, `spawn`, `exec` usage
- Command injection risk assessment
- Migration plan to `execFileSync`/argument arrays
- Test cases for command safety

**Output Location**: `.mia/branches/fix/security-vulnerabilities-263/exploration/shell-audit.md`

## 🛡️ Phase 2: Critical Implementation (Sequential with Validation)

### Subagent 5: Central Auth Layer Implementation
**Type**: `task`  
**Priority**: P0  
**Dependencies**: Subagent 1 completion

**Mission**: Implement fail-closed authentication for `/api/*` routes

**Specifications**:
1. Create `lib/api-auth.ts` with constant-time token validation
2. Update `middleware.ts` to enforce auth on `/api/*` with explicit allowlist
3. Define route classification system (public/authenticated/admin)
4. Add env validation (fail startup if auth secrets missing)
5. Integration tests for unauthenticated access → 401/403

**Acceptance Criteria**:
- ✅ All 50+ mutating routes protected by default
- ✅ Allowlist explicitly defined for health/webhook routes
- ✅ Tests prove 401 responses for unauthed requests
- ✅ No regression in legitimate public routes

**Output Location**: 
- Implementation: `lib/api-auth.ts`, `middleware.ts`
- Tests: `tests/security/auth-enforcement.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/central-auth.md`

### Subagent 6: Agent Execution Lockdown
**Type**: `task`  
**Priority**: P0  
**Dependencies**: Subagent 5 completion, Subagent 2 analysis

**Mission**: Secure `/api/agent/execute` and Claude Code Executor

**Specifications**:
1. Add admin-only auth to `/api/agent/*`
2. Remove client-supplied `allowedTools` parameter
3. Implement server-side tool allowlist per role
4. Sandbox agent execution (minimal env, scoped workdir)
5. Add quotas, rate limits, audit logs
6. Ownership checks for status/stream endpoints

**Acceptance Criteria**:
- ✅ Agent execution requires admin token
- ✅ Tool allowlist enforced server-side
- ✅ Agents run in isolated sandbox
- ✅ Rate limits prevent abuse
- ✅ Audit trail for all agent invocations

**Output Location**: 
- Implementation: `app/api/agent/execute/route.ts`, `lib/claude-code-executor.ts`
- Tests: `tests/security/agent-execution.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/agent-lockdown.md`

### Subagent 7: File Operations Security
**Type**: `task`  
**Priority**: P0  
**Dependencies**: Subagent 4 completion, Subagent 5 completion

**Mission**: Lock down STC file write and prevent path traversal/command injection

**Specifications**:
1. Add admin auth to all `/api/stc/*` mutation routes
2. Implement canonical path validation for workspace paths
3. Restrict writable filenames (basename only, no path separators)
4. Replace shell `execSync` with `execFileSync` for git commands
5. Never pass request-controlled strings to shell
6. Add workspace path allowlist configuration

**Acceptance Criteria**:
- ✅ STC routes require admin auth
- ✅ Path traversal attempts rejected
- ✅ Git commands use argument arrays
- ✅ Tests prove path validation works
- ✅ Commit messages cannot inject commands

**Output Location**: 
- Implementation: `app/api/stc/*`, `lib/stc/chart-manager.ts`
- Tests: `tests/security/file-operations.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/file-security.md`

### Subagent 8: SSRF/Proxy Protection
**Type**: `task`  
**Priority**: P0  
**Dependencies**: Subagent 2 analysis, Subagent 5 completion

**Mission**: Prevent SSRF through Flowise proxy, RAG, and QStash endpoints

**Specifications**:
1. Add admin auth to chatbot registration (`/api/chatbot/register`)
2. Implement strict `apiHost` allowlist for Flowise
3. Add IP range blocking (loopback, private, link-local, metadata IPs)
4. Remove request-controlled URLs from RAG execute
5. Protect QStash endpoint with destination allowlist
6. Remove wildcard CORS from proxy responses

**Acceptance Criteria**:
- ✅ Chatbot registration requires admin auth
- ✅ SSRF attempts to internal IPs blocked
- ✅ RAG uses server-configured Flowise only
- ✅ QStash destination allowlist enforced
- ✅ Tests prove SSRF protection works

**Output Location**: 
- Implementation: `app/api/chatbot/register/route.ts`, `app/api/flowise/*`, `app/api/rag/execute/route.ts`, `app/api/workflow/qstash/route.ts`
- Tests: `tests/security/ssrf-protection.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/ssrf-protection.md`

### Subagent 9: Redis Ownership Controls
**Type**: `task`  
**Priority**: P1  
**Dependencies**: Subagent 3 completion, Subagent 5 completion

**Mission**: Add ownership checks to memory, session, story, diary, and RAG data

**Specifications**:
1. Add auth to memory/session/story/diary/RAG endpoints
2. Bind data to authenticated principals in Redis
3. Generate unguessable IDs (UUIDs) for all resources
4. Implement ownership checks for every read/write
5. Add namespace-scoped memory query limits
6. Prevent session ID hijacking

**Acceptance Criteria**:
- ✅ All Redis-backed routes require auth
- ✅ Data bound to owner IDs
- ✅ Ownership verified on every access
- ✅ Unguessable IDs prevent enumeration
- ✅ Tests prove cross-user access blocked

**Output Location**: 
- Implementation: `app/api/memory/spiral/route.ts`, `app/api/session/*`, `app/api/storytelling/route.ts`, `app/api/ceremonial-diary/route.ts`, `app/api/rag/*`
- Tests: `tests/security/ownership-controls.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/redis-ownership.md`

### Subagent 10: Webhook & SMS Security
**Type**: `task`  
**Priority**: P1  
**Dependencies**: Subagent 4 completion

**Mission**: Harden webhook verification and SMS callback security

**Specifications**:
1. Require webhook secrets in all environments (except localhost test mode)
2. Use `crypto.timingSafeEqual` for HMAC verification
3. Add provider signature validation for SMS callbacks
4. Redact sensitive headers/payloads from logs
5. Queue hooks through restricted worker
6. Implement rate limits for callbacks

**Acceptance Criteria**:
- ✅ Webhook secrets mandatory in production/staging
- ✅ Timing-safe signature comparison
- ✅ SMS provider signatures validated
- ✅ Logs redact phone numbers/message bodies
- ✅ Tests prove forged webhooks rejected

**Output Location**: 
- Implementation: `app/api/workflow/webhook/route.ts`, `app/api/workflow/smscallback/route.ts`, `lib/github-webhook-hooks.ts`
- Tests: `tests/security/webhook-verification.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/webhook-security.md`

### Subagent 11: AI/Media/Process Rate Limiting
**Type**: `task`  
**Priority**: P1  
**Dependencies**: Subagent 5 completion

**Mission**: Add quotas and rate limits to expensive endpoints

**Specifications**:
1. Add auth to audio generation, story generation, workflow engine
2. Implement per-user quotas for AI/TTS operations
3. Add body-size limits and concurrency limits
4. Replace CLI auth with service-account tokens
5. Global circuit breakers for external API abuse
6. Monitor and alert on quota usage

**Acceptance Criteria**:
- ✅ AI/media endpoints require auth
- ✅ Per-user quotas enforced
- ✅ Concurrency limits prevent resource exhaustion
- ✅ Service accounts replace CLI auth
- ✅ Tests prove rate limiting works

**Output Location**: 
- Implementation: `app/api/narrative-performance/generate-audio/route.ts`, `app/api/storytelling/route.ts`, `app/api/workflow/engine/route.ts`
- Tests: `tests/security/rate-limiting.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/rate-limiting.md`

### Subagent 12: MCP Server Authentication
**Type**: `task`  
**Priority**: P1  
**Dependencies**: Subagent 5 completion

**Mission**: Add bearer token auth to standalone MCP HTTP server

**Specifications**:
1. Implement per-client bearer token validation
2. Validate `Origin` AND `Authorization` together
3. Remove CORS-as-auth pattern
4. Add mTLS option for high-security deployments
5. Document secure deployment patterns
6. Proxy auth for ngrok/public tunnels

**Acceptance Criteria**:
- ✅ MCP server requires bearer tokens
- ✅ Origin + Authorization validated together
- ✅ CORS headers do not grant access
- ✅ Deployment docs updated
- ✅ Tests prove token enforcement

**Output Location**: 
- Implementation: `mcp_server/src/index-remote.ts`, `mcp_server/src/index-simple.ts`
- Tests: `tests/security/mcp-auth.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/mcp-auth.md`

### Subagent 13: A2A & PR Review Security
**Type**: `task`  
**Priority**: P2  
**Dependencies**: Subagent 5 completion

**Mission**: Add agent authentication and prevent impersonation

**Specifications**:
1. Implement signed agent tokens or user auth
2. Bind `from`, `to`, reviewer IDs to authenticated principals
3. Add audit trails for agent messages
4. Replay protection for messages
5. PR state changes require auth

**Acceptance Criteria**:
- ✅ A2A messages require valid agent tokens
- ✅ Agent impersonation prevented
- ✅ PR review changes authenticated
- ✅ Audit trail for all agent actions

**Output Location**: 
- Implementation: `app/api/a2a/*`, `app/api/pr/[owner]/[repo]/[number]/*`
- Tests: `tests/security/a2a-auth.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/a2a-security.md`

### Subagent 14: Content/Config Mutation Protection
**Type**: `task`  
**Priority**: P2  
**Dependencies**: Subagent 5 completion

**Mission**: Protect admin config and content endpoints

**Specifications**:
1. Add admin auth to personas, modes, capabilities config
2. CSRF protection for mutation endpoints
3. Strict schema validation with Zod
4. Markdown sanitization for article content
5. Preserve only known fields during updates

**Acceptance Criteria**:
- ✅ Config mutations require admin auth
- ✅ CSRF tokens enforced
- ✅ Schema validation prevents malformed data
- ✅ Article markdown sanitized
- ✅ Tests prove config protection works

**Output Location**: 
- Implementation: `app/api/admin/config/*`, `app/api/articles/route.ts`, `app/api/cache/route.ts`
- Tests: `tests/security/config-protection.test.ts`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/implementation/config-security.md`

## 🔬 Phase 3: Validation & Testing

### Subagent 15: Security Test Suite
**Type**: `task`  
**Priority**: P0  
**Dependencies**: All implementation agents

**Mission**: Comprehensive security regression test suite

**Specifications**:
1. Unauthenticated access tests for all protected routes
2. Path traversal prevention tests
3. Command injection prevention tests
4. SSRF protection tests
5. Ownership boundary tests
6. Rate limit enforcement tests
7. Webhook signature bypass tests

**Acceptance Criteria**:
- ✅ 100+ security test cases
- ✅ All Critical/High vulnerabilities have regression tests
- ✅ CI integration with failure gates
- ✅ Test coverage report > 85% for security modules

**Output Location**: 
- Implementation: `tests/security/`
- Documentation: `.mia/branches/fix/security-vulnerabilities-263/validation/test-suite.md`

### Subagent 16: Final Code Review
**Type**: `code-review`  
**Priority**: P0  
**Dependencies**: All implementation complete, test suite passing

**Mission**: Security-focused code review of all changes

**Review Criteria**:
- Auth patterns consistent across all routes
- No authentication bypass patterns
- Timing-safe comparisons used
- Shell execution safe
- Path validation complete
- Ownership checks present
- Rate limits functional
- Logs don't leak secrets

**Output Location**: `.mia/branches/fix/security-vulnerabilities-263/validation/final-review.md`

## 📋 Subagent Todo Tracking

All subagent tasks will be tracked in the SQL database with dependencies mapped:

```sql
-- Example structure
INSERT INTO todos (id, title, description, status) VALUES
  ('explore-auth', 'Auth Infrastructure Survey', 'Subagent 1: Map current auth patterns', 'pending'),
  ('explore-endpoints', 'Critical Endpoint Inventory', 'Subagent 2: Catalog mutating routes', 'pending'),
  ('explore-redis', 'Redis Data Flow Mapping', 'Subagent 3: Trace ownership patterns', 'pending'),
  ('explore-shell', 'Shell Command Audit', 'Subagent 4: Find command injection vectors', 'pending'),
  ('impl-central-auth', 'Central Auth Layer', 'Subagent 5: Implement API authentication', 'pending'),
  ('impl-agent-lockdown', 'Agent Execution Lockdown', 'Subagent 6: Secure agent APIs', 'pending');

-- Dependencies
INSERT INTO todo_deps (todo_id, depends_on) VALUES
  ('impl-central-auth', 'explore-auth'),
  ('impl-agent-lockdown', 'impl-central-auth'),
  ('impl-agent-lockdown', 'explore-endpoints');
```

## 🎯 Success Metrics

### Vulnerability Remediation
- ✅ 5/5 Critical vulnerabilities resolved
- ✅ 8/8 High vulnerabilities resolved
- ✅ 5/5 Medium vulnerabilities resolved

### Code Quality
- ✅ 100% of 50+ mutating routes have explicit auth classification
- ✅ Zero shell command injections possible
- ✅ Zero path traversal vectors
- ✅ Zero SSRF opportunities

### Testing
- ✅ 100+ security regression tests
- ✅ 85%+ coverage on security modules
- ✅ CI gates prevent regression

### Documentation
- ✅ Every subagent produces implementation docs
- ✅ Security architecture documented
- ✅ Deployment security checklist created
- ✅ Future agent onboarding guide complete

## 📁 Artifact Structure

```
.mia/branches/fix/security-vulnerabilities-263/
├── ORCHESTRATION_PLAN.md (this file)
├── EXECUTION_LOG.md (runtime progress tracking)
├── exploration/
│   ├── auth-infrastructure.md
│   ├── endpoint-inventory.md
│   ├── redis-ownership.md
│   └── shell-audit.md
├── implementation/
│   ├── central-auth.md
│   ├── agent-lockdown.md
│   ├── file-security.md
│   ├── ssrf-protection.md
│   ├── redis-ownership.md
│   ├── webhook-security.md
│   ├── rate-limiting.md
│   ├── mcp-auth.md
│   ├── a2a-security.md
│   └── config-security.md
├── validation/
│   ├── test-suite.md
│   └── final-review.md
└── architecture/
    ├── auth-flow-diagram.mermaid
    ├── threat-model.md
    └── security-checklist.md
```

## 🚀 Execution Instructions for Future Agents

1. **Read this orchestration plan completely**
2. **Query SQL database for current todo status**:
   ```sql
   SELECT * FROM todos WHERE status = 'pending' 
   AND NOT EXISTS (
     SELECT 1 FROM todo_deps td JOIN todos dep ON td.depends_on = dep.id
     WHERE td.todo_id = todos.id AND dep.status != 'done'
   );
   ```
3. **Launch Phase 1 exploration agents in parallel**
4. **Wait for all exploration agents to complete**
5. **Consult rubber-duck agent with exploration findings**
6. **Sequentially launch implementation agents (Subagents 5-14)**
7. **Update todo status as each agent completes**
8. **Launch test suite agent after all implementations**
9. **Launch final code review agent**
10. **Generate EXECUTION_LOG.md with timeline and decisions**
11. **Commit all artifacts with reference to #263**

## 📞 Escalation & Coordination

- **Blocker Resolution**: If any subagent encounters architectural decisions requiring human input, document in `EXECUTION_LOG.md` and use `ask_user` tool
- **Design Conflicts**: Consult rubber-duck agent before making breaking changes
- **Test Failures**: Do not proceed to next phase until all tests pass
- **Scope Creep**: If new vulnerabilities discovered, document separately and create new issue

---

**End of Orchestration Plan**  
**Next Step**: Launch Phase 1 exploration agents in parallel
