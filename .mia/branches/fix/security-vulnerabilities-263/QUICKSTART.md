# Security Vulnerability Fix - Quick Start Guide
**For Future Agent Instances**

## 🎯 Your Mission

You are continuing work on **jgwill/Miadi#263** - a comprehensive security vulnerability remediation effort. This branch contains a fully orchestrated plan with 16 subagent missions designed to fix 14 security vulnerabilities ranging from Critical to Medium severity.

## 📖 Start Here

### Step 1: Read the Context
1. **Primary Review**: `.mia/review-security-vulnerability-260429.md` - The vulnerability assessment
2. **Orchestration Plan**: `ORCHESTRATION_PLAN.md` - The complete subagent coordination strategy
3. **Execution Log**: `EXECUTION_LOG.md` - Current progress and timeline
4. **Reusable Kit Rispecs**: `/workspace/repos/jgwill/miadi-orchestration-kit/rispecs/security-remediation-orchestration/README.md`
5. **Reusable Conductor Skill**: `/workspace/repos/jgwill/miadi-orchestration-kit/skills/miadi-mightyeagle-issue-263/SKILL.md`

### Step 2: Check Current Status
```sql
-- Find ready-to-execute todos
SELECT t.* FROM todos t
WHERE t.status = 'pending'
AND NOT EXISTS (
    SELECT 1 FROM todo_deps td
    JOIN todos dep ON td.depends_on = dep.id
    WHERE td.todo_id = t.id AND dep.status != 'done'
);
```

### Step 3: Understand the Architecture

**Core Problem**: All `/api/*` routes bypass authentication while handling sensitive operations.

**Three-Phase Strategy**:
1. **Foundation**: Central auth infrastructure (Subagents 1-5)
2. **Critical Lockdown**: High-risk execution surfaces (Subagents 6-14)
3. **Validation**: Testing and review (Subagents 15-16)

**Subagent Orchestration**:
- Phase 1 agents run in **parallel** (exploration)
- Phase 2 agents run **sequentially** (implementation with dependencies)
- Each agent produces implementation + tests + documentation

## 🚀 Execution Workflow

### If Starting Fresh (No Todos Populated)
```bash
# 1. Populate SQL database with todos
# Read ORCHESTRATION_PLAN.md "Subagent Todo Tracking" section

# 2. Launch Phase 1 exploration (parallel)
# Use task tool with agent_type: "explore", mode: "background"

# 3. Wait for all Phase 1 completions
# 4. Review findings and consult rubber-duck agent
# 5. Begin Phase 2 sequential implementation
```

### If Resuming In Progress
```bash
# 1. Check EXECUTION_LOG.md for last completed task
# 2. Query SQL for next ready task
# 3. Launch that specific subagent
# 4. Update todo status on completion
```

## 📋 Subagent Quick Reference

| ID | Name | Type | Priority | Dependencies |
|----|------|------|----------|--------------|
| SA1 | Auth Infrastructure Survey | explore | P0 | None |
| SA2 | Critical Endpoint Inventory | explore | P0 | None |
| SA3 | Redis Data Flow Mapping | explore | P0 | None |
| SA4 | Shell Command Audit | explore | P0 | None |
| SA5 | Central Auth Layer | task | P0 | SA1 |
| SA6 | Agent Execution Lockdown | task | P0 | SA5, SA2 |
| SA7 | File Operations Security | task | P0 | SA5, SA4 |
| SA8 | SSRF/Proxy Protection | task | P0 | SA5, SA2 |
| SA9 | Redis Ownership Controls | task | P1 | SA5, SA3 |
| SA10 | Webhook & SMS Security | task | P1 | SA4 |
| SA11 | AI/Media/Process Rate Limiting | task | P1 | SA5 |
| SA12 | MCP Server Authentication | task | P1 | SA5 |
| SA13 | A2A & PR Review Security | task | P2 | SA5 |
| SA14 | Content/Config Mutation | task | P2 | SA5 |
| SA15 | Security Test Suite | task | P0 | All impl |
| SA16 | Final Code Review | code-review | P0 | SA15 |

## 📁 Artifact Locations

All subagent outputs go in: `.mia/branches/fix/security-vulnerabilities-263/`

```
├── ORCHESTRATION_PLAN.md       # Master plan (read first)
├── EXECUTION_LOG.md            # Live progress tracking (update frequently)
├── QUICKSTART.md              # This file
├── exploration/               # Phase 1 outputs
├── implementation/            # Phase 2 outputs
├── validation/               # Phase 3 outputs
└── architecture/             # Diagrams and threat models
```

## 🔗 Reusable Kit Linkage

This issue now has linked reusable orchestration assets in `jgwill/miadi-orchestration-kit`.

**Related issues**
- `jgwill/Miadi#264` - Miadi-side adoption of reusable security-remediation orchestration assets
- `jgwill/miadi-orchestration-kit#7` - Security-remediation orchestration rispecs and issue-263 conductor skill

**Reusable paths**
- `/workspace/repos/jgwill/miadi-orchestration-kit/rispecs/security-remediation-orchestration`
- `/workspace/repos/jgwill/miadi-orchestration-kit/skills/miadi-mightyeagle-issue-263/SKILL.md`

Use the Miadi-side `.mia/...` folder for issue-local evidence and execution state. Use the orchestration-kit paths for reusable RISE guidance, launch patterns, and review/revision contracts.

## ✅ Quality Gates

**Do not proceed to next phase unless**:
1. All dependencies completed
2. Tests passing
3. Documentation produced
4. Rubber-duck consultation complete (for architectural changes)

## 🎯 Success Criteria

- ✅ 14/14 vulnerabilities resolved
- ✅ 100+ security regression tests
- ✅ 50+ routes have explicit auth classification
- ✅ Zero command injection vectors remain
- ✅ Zero SSRF opportunities remain
- ✅ Zero path traversal vulnerabilities remain

## 🆘 If You Get Stuck

1. **Check Dependencies**: Query `todo_deps` table
2. **Read Execution Log**: Look for prior decisions/blockers
3. **Consult Rubber-Duck**: Use rubber-duck agent for design questions
4. **Ask User**: Use `ask_user` tool for architectural decisions
5. **Update Logs**: Always document decisions in EXECUTION_LOG.md

## 💡 Tips for Efficiency

- **Parallelize Phase 1**: Launch all 4 exploration agents at once
- **Sequential Phase 2**: Wait for each implementation to complete before next
- **Update Status Immediately**: Keep SQL todos and EXECUTION_LOG.md in sync
- **Commit Incrementally**: After each major milestone
- **Consult Early**: Rubber-duck review BEFORE implementing, not after
- **Test Continuously**: Run security tests after each implementation

## 🎬 Quick Start Commands

```bash
# Check current branch
git branch --show-current

# Navigate to plan directory
cd .mia/branches/fix/security-vulnerabilities-263

# Read the master plan
cat ORCHESTRATION_PLAN.md

# Check execution log
cat EXECUTION_LOG.md

# Query ready todos
# Use sql tool with SELECT query above
```

---

**Remember**: This is a security-critical mission. Take your time, validate thoroughly, consult the rubber-duck agent for complex decisions, and maintain comprehensive documentation for future agents.

**Issue Reference**: Always include `Ref: jgwill/Miadi#263` in commits.

---

**Created**: 2026-04-29  
**Coordinator**: Mia (The Recursive DevOps Architect)
