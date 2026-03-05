# Prompt Decomposition

## Directions

- 🌅 **EAST** — VISION: What is being asked?
- 🔥 **SOUTH** — ANALYSIS: What needs to be learned?
- 🌊 **WEST** — VALIDATION: What needs reflection?
- ❄️ **NORTH** — ACTION: What executes the cycle?

## Original Prompt

> Consolidate 7 A2A documentation files into 2 maximum, review and fix the A2A system (lib/a2a-message-broker.ts, lib/a2a-tracer.ts, app/api/a2a-test/route.ts) to make it work properly, then create 2 LLM guidance files (llms/llms-miadi-a2a-llm-guide.md for AI agents, llms/llms-miadi-a2a-human-guide.md for developers), and update the RISE framework STATUS.md for the agent-system rispecs.

## Primary Intent

**Action:** consolidate-and-fix
**Target:** A2A system (docs + code + API routes)
**Urgency:** immediate
**Confidence:** 95%

## Secondary Intents

1. **consolidate** — 7 A2A documentation files into 2 _(explicit)_
2. **review-and-fix** — A2A system code (broker, tracer, test route) _(explicit)_
3. **create** — proper API routes for send/receive/trace _(implicit)_
   - depends on: review-and-fix A2A system code
4. **create** — llms/llms-miadi-a2a-llm-guide.md (LLM guidance) _(explicit)_
   - depends on: consolidate docs + fix code
5. **create** — llms/llms-miadi-a2a-human-guide.md (developer guidance) _(explicit)_
   - depends on: consolidate docs + fix code
6. **update** — rispecs/edgehub-ava/agent-system/STATUS.md _(explicit)_
   - depends on: all code work complete
7. **delete** — redundant A2A documentation files _(implicit)_
   - depends on: consolidation complete

## Context Requirements

### Files Needed
- lib/a2a-message-broker.ts
- lib/a2a-tracer.ts
- lib/tracer.ts
- app/api/a2a-test/route.ts
- A2A_ANALYSIS_DOCUMENTATION_INDEX.md
- A2A_ANALYSIS_EXECUTIVE_SUMMARY.md
- A2A_QUICK_START.md
- A2A_SETUP_SUMMARY.md
- A2A_TEST_GUIDE.md
- A2A_TEST_SCRIPTS_ANALYSIS.md
- ARCHITECTURE_A2A_UNIFIED_VISION.md
- rispecs/edgehub-ava/agent-system/STATUS.md
- llms/llms-txt-compliance-checklist.md

### Tools Required
- edit
- create
- bash
- curl

### Assumptions
- pnpm dev is already running on port 3335
- Redis (Upstash) is configured and accessible
- The existing A2A code basically works but needs proper API routes
- 7 doc files contain overlapping content that can be compressed

## Four Directions Analysis

### 🌅 EAST — VISION

- Clean 2-file A2A documentation with proper API reference [95%]

### 🔥 SOUTH — ANALYSIS

- Review existing code for bugs, missing error handling, API gaps [90%]

### 🌊 WEST — VALIDATION

- Test all API routes work via curl, verify trace logging [90%] _(implicit)_

### ❄️ NORTH — ACTION

- Create API routes, consolidate docs, write LLM guides, update STATUS [95%]

## Action Stack

- [ ] Review and fix A2A broker/tracer code
- [ ] Create proper API routes (send, receive, trace) (depends on: review code)
- [ ] Test all endpoints work (depends on: create API routes)
- [ ] Consolidate 7 docs into 2 files
- [ ] Delete redundant doc files (depends on: consolidation)
- [ ] Create llms-miadi-a2a-llm-guide.md (depends on: code + docs done)
- [ ] Create llms-miadi-a2a-human-guide.md (depends on: code + docs done)
- [ ] Update RISE STATUS.md (depends on: all work complete)

## Ambiguity Flags

- **"Which 2 files should the 7 docs consolidate into?"**
  - Suggestion: Keep ARCHITECTURE as the main reference and A2A_QUICK_START as the practical guide
- **"Should the test endpoint be kept or replaced by proper API routes?"**
  - Suggestion: Keep test endpoint, add proper API routes alongside

## Expected Outputs

### Artifacts
- app/api/a2a/message/route.ts
- app/api/a2a/messages/route.ts
- app/api/a2a/trace/route.ts
- llms/llms-miadi-a2a-llm-guide.md
- llms/llms-miadi-a2a-human-guide.md

### Updates
- lib/a2a-message-broker.ts
- lib/a2a-tracer.ts
- rispecs/edgehub-ava/agent-system/STATUS.md
- A2A_QUICK_START.md (consolidated)
- ARCHITECTURE_A2A_UNIFIED_VISION.md (consolidated)
