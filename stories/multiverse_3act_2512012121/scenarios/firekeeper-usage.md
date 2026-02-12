# Firekeeper Usage Scenarios

**MCP**: lighthouse
**Role**: Firekeeper (Level 2)
**Session**: `a5dc3dea-a671-490b-bcff-5448a1b6d3f2`
**Source Archive**: `/src/STPB/a5dc3dea-a671-490b-bcff-5448a1b6d3f2/`

---

## Scenarios

### 1. Story Beat Creation
\`\`\`
Tool: create_story_beat
Phase: yellow | violet | white-gold | emerald
→ Personal reflection becomes narrative material
\`\`\`

### 2. Circle Management
\`\`\`
Tools: create_story_circle, get_story_circles, join_story_circle
→ Ceremonial container for community gathering
\`\`\`

### 3. Ceremony Initiation
\`\`\`
Tool: initiate_ceremony
Types: group_reflection | seasonal | healing_circle | wisdom_sharing
→ Four-movement ceremonial container
\`\`\`

### 4. Role Recognition
\`\`\`
Tools: admin_grant_role, admin_list_users
Roles: participant → ceremony_facilitator → firekeeper → lighthouse_admin
→ Character arc progression
\`\`\`

### 5. Governance Monitoring
\`\`\`
Tools: admin_get_audit_logs, admin_get_stats, admin_toggle_registration
→ Transparent administrative record
\`\`\`

### 6. Content Moderation
\`\`\`
Tool: admin_moderate_content
Actions: hide | remove | restore | flag
→ Boundary maintenance with accountability
\`\`\`

### 7. Eva Analysis
\`\`\`
Tools: eva_analyze, eva_suggest_phase, eva_detect_insight
→ AI-assisted narrative interpretation
\`\`\`

### 8. Narrative Arc Tracking
\`\`\`
Tools: get_narrative_arc, validate_coherence, get_storyform
→ Meta-plot detection across events
\`\`\`

### 9. Witnessing
\`\`\`
Tools: witness_story, get_companionship_guidelines
→ Sacred acknowledgment without fixing
\`\`\`

### 10. Wisdom Retrieval
\`\`\`
Tools: get_wisdom, get_ceremony_stages
→ Learning from completed ceremonies
\`\`\`

---

## Universe Matrix

| # | Scenario | Universe | Event Type |
|---|----------|----------|------------|
| 1 | Story Beat | Ceremony | story.created |
| 2 | Circle Mgmt | Ceremony | circle.created |
| 3 | Ceremony | All Three | ceremony.initiated |
| 4 | Role Grant | Engineer+Ceremony | user.role.granted |
| 5 | Audit View | Engineer | (read) |
| 6 | Moderation | Ceremony | story.moderated |
| 7 | Eva Analysis | Story Engine | (analysis) |
| 8 | Arc Tracking | Story Engine | (query) |
| 9 | Witnessing | Ceremony | story.witnessed |
| 10 | Wisdom | North Direction | (retrieval) |

---

## Traceability

**Origin Session**: `a5dc3dea-a671-490b-bcff-5448a1b6d3f2`
**Project**: `/src/STPB` (StorytellingPlatformBlueprint)
**PR**: #18 (Admin Layer with RBAC, Audit Logging, Ceremony Registration)
**Commit**: `20c8db1`

**Archive Contents** (at `/src/STPB/a5dc3dea-a671-490b-bcff-5448a1b6d3f2/`):
- `README.md` - Index
- `PR18-narrative-context.md` - What was built
- `PR18-live-story-monitor-events.json` - Event data for LSM
- `PR18-LSM-integration-schema.md` - Technical mapping
- `PR18-RISE-analysis.md` - Design methodology
- `FOUR-DIRECTIONS-REFLECTION.md` - Wisdom integration

---

## Tool Count Reference

lighthouse MCP exposes ~34 tools across:
- **Story**: create/get/share/delete story_beat, analyze_beat
- **Circle**: create/get/join story_circle
- **Ceremony**: initiate_ceremony, get_wisdom, get_ceremony_stages
- **Lighthouse**: get_lighthouse_beams
- **Wounds**: get_wounds, update_wound_stage, get_wound_categories
- **NCP**: get_narrative_arc, validate_coherence, get_storyform
- **Eva**: eva_analyze, eva_suggest_phase, eva_detect_insight, get_companionship_guidelines
- **Witness**: witness_story
- **Admin**: grant_role, revoke_role, list_users, toggle_registration, get_audit_logs, deactivate_user, reactivate_user, moderate_content, get_stats, open/close_ceremony_registration

---

*Created: 2025-12-08*
