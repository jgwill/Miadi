# Miadi MCP Server - Tool Status Reference

This document tracks the known status of each MCP tool based on risp specs and implementation reality.

## Status Legend

- ✅ **working** - Tool works as expected, production-ready
- ❌ **broken** - Tool does NOT work, DO NOT use
- ⚠️ **partial** - Tool partially works but has significant issues
- ❔ **untested** - Tool implementation exists but hasn't been validated against live API

---

## Broken Tools (DO NOT USE)

### Workflow Category
- ❌ `miadi-register-agent` - Agent subscription system never worked satisfactorily (see rispecs/edgehub-ava/agent-system/STATUS.md)
- ❌ `miadi-get-agent-events` - Part of broken agent system

### Session Category  
- ❌ `miadi-switch-mode` - Mode switching never reliably worked (see rispecs/edgehub-ava/agent-system/STATUS.md)
- ❌ `miadi-switch-persona` - Persona switching never functionally integrated

### Storytelling Category
- ⚠️ `miadi-generate-story` - AI generates unrelated content, ignores provided data (see rispecs/edgehub-ava/workflow-engine/STATUS.md)

---

## Partially Working Tools

### Session Category
- ⚠️ `miadi-start-session` - Infrastructure exists but persona/mode system doesn't deliver value
- ⚠️ `miadi-get-current-session` - Returns session data but meaningless without working persona/mode
- ⚠️ `miadi-end-session` - Works but part of unsatisfactory agent system

### Capability Category
- ⚠️ `miadi-resolve-capabilities` - Resolves capabilities but not connected to actual agent behaviors
- ⚠️ `miadi-detect-cues` - Detects cues but auto-switching created unexpected transitions

---

## Working Tools

### Memory Category (All Working ✅)
- ✅ `miadi-get-memory`
- ✅ `miadi-store-memory`
- ✅ `miadi-update-memory-ttl`
- ✅ `miadi-get-memory-meta`
- ✅ `miadi-scan-keys`
- ✅ `miadi-gather-memory-values`
- ✅ `miadi-collect-memory`
- ✅ `miadi-view-key-content`
- ✅ `miadi-search-cluster`

### AI Category (Working ✅)
- ✅ `miadi-openai-request`
- ✅ `miadi-ai-request`

### Forge Category (Working ✅)
- ✅ `miadi-get-forge-state`
- ✅ `miadi-update-forge-state`
- ✅ `miadi-get-glyph-map`

### Data Structures Category (Untested ❔)
- ❔ `miadi-get-lattice` - Implementation exists, needs validation
- ❔ `miadi-store-lattice`
- ❔ `miadi-delete-lattice`
- ❔ `miadi-list-lattices`
- ❔ `miadi-get-redstone`
- ❔ `miadi-store-redstone`
- ❔ `miadi-delete-redstone`
- ❔ `miadi-list-redstones`
- ❔ `miadi-get-cluster-visualization`

### RAG Category (Untested ❔)
- ❔ `miadi-rag-execute` - API endpoints exist, needs validation
- ❔ `miadi-rag-status`
- ❔ `miadi-rag-results`
- ❔ `miadi-rag-execute-and-wait`

### Database Intelligence Category (Untested ❔)
- ❔ `miadi-db-threeways-summary` - Implementation exists
- ❔ `miadi-db-stats`
- ❔ `miadi-db-health`

### Integration Category (Untested ❔)
- ❔ All integration tools - Implementations exist but not validated

### Live Story Monitor Category (Working ✅)
- ✅ Based on rispecs/live-story-monitor/STATUS.md showing implementation complete

### Spiral, Diary, Storytelling, STC, Narrative Bridge, Narrative Performance
- Status varies, needs detailed audit per tool

---

## Recommendations by Role

### Developer Role
- See ALL tools including broken ones (for debugging)
- Set `MIADI_HIDE_UNACCEPTABLE=false` (default for developer)

### All Other Roles
- Hide broken tools by default
- Set `MIADI_HIDE_UNACCEPTABLE=true` (automatic for non-developer roles)

---

## Critical Notes

1. **Agent System** - The entire multi-agent persona/mode system never worked satisfactorily. Tools exist but don't deliver value.

2. **Workflow Registration** - Agent subscription via GitHub events is broken and should not be used.

3. **Story Generation** - AI story generation produces unrelated content despite attempts to fix.

4. **New Tools (v2.0)** - Many new tools added in v2.0 are UNTESTED against live API. Use with caution.

---

**Last Updated**: 2025-02-12  
**Source**: Rispecs analysis + code review
