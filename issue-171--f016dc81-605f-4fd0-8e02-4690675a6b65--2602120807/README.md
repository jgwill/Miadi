# Issue #171: Hybrid Cloud/Local Webhook Integration

**Issue UUID**: f016dc81-605f-4fd0-8e02-4690675a6b65  
**Created**: 2026-02-12 08:07  
**Status**: 🔮 ENVISIONED (Not Yet Implemented)

---

## What's in This Folder?

This folder contains the complete vision and implementation plan for a **hybrid cloud/local webhook system** that solves the problem of webhook processing when local agents may be offline.

### Problem Statement

The user described a complex scenario:

> "This project platform runs on our local server filesystem and has access to many other repositories and sources, logs and edit files locally. Obviously, here we are in vercel environment where this is also possible to trigger Webhook (that would not be executing local actions but would be capable to hold them into an action queue (given that our local server that runs this codebase is offline or that our office and service is not open for service (like we are in offline mode or something and the hosted platform in vercel made with this v0.dev would be receiving some key webhook (ex. we would add 2 webhook to key repository in github and both vercel and local agent would have to handle if it was processed or not...."

**Translation**: 
- Vercel (cloud) is always online and receives GitHub webhooks
- Local agent (`miadi-code`) processes webhooks but may be offline (office hours, etc.)
- Need action queue so webhooks don't get lost when local is offline
- Need coordination: "was this processed by cloud or local?"

---

## Documents in This Folder

### 📘 VISION_VercelWebhookIntegration.md

**The Big Picture** - Read this first.

- Complete architecture vision
- Current reality vs. desired outcome
- How the system works (cloud + local coordination)
- Redis schema design
- API endpoints (new)
- Implementation phases (1-5)
- Configuration and environment variables
- Security considerations
- Success metrics

**Key Concepts**:
- Action Queue: Persistent queue for webhook actions
- Heartbeat System: Track local agent online/offline
- Queue Polling: Local polls cloud for pending actions
- Dual-Mode Processing: Cloud receives, local processes
- Offline Resilience: Queue accumulates, processes when local online

### 📊 ARCHITECTURE_Diagram.md

**Visual Reference** - Use for understanding flow.

- System architecture diagram (ASCII art)
- Data flow diagrams (webhook → cloud → local → back)
- Flow scenarios:
  - Local online (real-time)
  - Local offline (queue accumulation)
  - Action failure & retry
- Redis schema details
- Design decisions explained
- Monitoring queries

### 📋 IMPLEMENTATION_Guide.md

**Step-by-Step Instructions** - Use for building.

- Phase 1: Action Queue Infrastructure (cloud only)
- Phase 2: Heartbeat & Status Tracking (cloud + local)
- Phase 3: Local Queue Poller (local agent)
- Code samples (copy-paste ready)
- Test commands (curl-based)
- Configuration checklist
- Troubleshooting guide
- Rollback procedures

### 📚 README.md (this file)

**Navigation & Quick Reference** - Start here.

---

## Quick Start

### If You Want to Understand the Vision

1. Read `VISION_VercelWebhookIntegration.md` (sections 1-3)
2. Look at `ARCHITECTURE_Diagram.md` (system diagram)
3. Review Redis schema in `VISION` document

### If You Want to Implement

1. Read `IMPLEMENTATION_Guide.md` (Phase 1 only)
2. Set up environment variables
3. Create action queue API routes
4. Test with curl commands
5. Move to Phase 2 when Phase 1 works

### If You Want to Debug

1. Check `ARCHITECTURE_Diagram.md` (monitoring queries section)
2. Use Redis queries to inspect queue state
3. Check local agent logs for processing errors
4. Review `IMPLEMENTATION_Guide.md` (Common Issues section)

---

## Key Features

### What This System Provides

✅ **Zero Webhook Loss**: All webhooks stored in Redis queue  
✅ **Offline Resilience**: Queue accumulates when local offline  
✅ **Dual-Mode**: Cloud receives, local processes when available  
✅ **Heartbeat Tracking**: Know when local is online/offline  
✅ **Automatic Retry**: Failed actions retry with exponential backoff  
✅ **Status Monitoring**: API endpoints for queue health  
✅ **Priority Handling**: Urgent/high/normal action priorities  

### What This System Does NOT Provide (Yet)

❌ Real-time pub/sub (uses polling with 5-second interval)  
❌ Multiple local agents (single local agent only)  
❌ Cloud fallback processing (cloud queues only, doesn't process)  
❌ Monitoring dashboard UI (API only, no visual interface)  
❌ QStash integration (replaces failed QStash with queue system)  

---

## Current State vs. Desired State

### Current State (What Already Exists)

**Webhook Reception**:
- `/api/ceremony/webhook/github/route.ts` - Receives GitHub webhooks
- `lib/github-webhook-etl.ts` - Transforms payloads to agent-friendly format
- Redis storage with TTL (7 days for raw, 30 days for processed)
- Local hooks (`.github-hooks/`) execute bash scripts

**Local Agent**:
- `miadi-code` terminal agent with three-universe processing
- Can process webhooks via stdin
- Creates narrative beats and structural tension charts

**Missing Pieces**:
- No action queue for offline handling
- No heartbeat system for online/offline tracking
- No coordination between cloud and local
- No retry logic for failed processing

### Desired State (After Implementation)

**Cloud (Vercel)**:
- Receives ALL webhooks (primary receiver)
- Stores in Redis with event IDs
- Creates actions in persistent queue
- Tracks local agent heartbeat
- Provides API for queue management

**Local (miadi-code)**:
- Polls cloud queue every 5 seconds
- Processes actions through three-universe lens
- Reports completion/failure back to cloud
- Sends heartbeat every minute

**Coordination**:
- Actions queued when local offline
- Actions processed when local online
- Automatic retry on transient failures
- Status API shows sync health

---

## Related Context

### Files Referenced

From main codebase:
- `MISSION_251231.md` - Platform mission and three-universe framework
- `COORDINATION_MerryPoppingParasol.md` - NATS integration (related concept)
- `ROADMAP.md` - Updated with this vision
- `/app/api/ceremony/webhook/github/route.ts` - Existing webhook receiver
- `/lib/github-webhook-etl.ts` - Webhook transformation
- `/lib/github-webhook-hooks.ts` - Local hook execution
- `/rispecs/edgehub-ava/workflow-engine/04-qstash-integration.spec.md` - QStash failure analysis

### Related Concepts

**Three-Universe Processing**:
- Engineer (Mia): Technical classification
- Ceremony (Ava8): Relational implications
- Story Engine (Miette): Narrative function

**Structural Tension Charting**:
- Current reality → Desired outcome → Action steps
- Used for project planning and tracking

**Narrative Context Protocol (NCP)**:
- Story beats, perspectives, storypoints
- Episode structure with act positioning

---

## Environment Variables Needed

### Cloud (Vercel)

\`\`\`bash
# Existing
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=xxx
GITHUB_WEBHOOK_SECRET=xxx

# New
QUEUE_ENABLED=true
QUEUE_MAX_RETRIES=3
QUEUE_RETRY_DELAY=60
LOCAL_AGENT_TIMEOUT=120
\`\`\`

### Local (miadi-code)

\`\`\`bash
# Existing (same as cloud)
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=xxx

# New
QUEUE_MODE=true
QUEUE_POLL_INTERVAL=5
API_BASE_URL=http://localhost:3000
\`\`\`

---

## Implementation Phases

### Phase 1: Action Queue Infrastructure ⏱️ ~4 hours

- Create `/api/queue/actions` routes
- Modify webhook receiver to queue actions
- Test queue creation and retrieval

**Deliverables**:
- 5 new API route files
- Modified webhook receiver
- Test commands (curl)

### Phase 2: Heartbeat & Status Tracking ⏱️ ~2 hours

- Create `/api/sync/status` route
- Implement heartbeat Redis schema
- Modify webhook receiver to check status

**Deliverables**:
- 1 new API route file
- Heartbeat TTL logic
- Status query endpoint

### Phase 3: Local Queue Poller ⏱️ ~4 hours

- Build queue poller service (local)
- Integrate with three-universe processing
- Add completion/failure reporting

**Deliverables**:
- Queue poller class
- Integration with miadi-code
- End-to-end test script

**Total Estimated Time**: ~10 hours for core functionality

---

## Testing Strategy

### Phase 1 Testing

1. Trigger webhook → verify action queued
2. Get next action → verify payload correct
3. Mark complete → verify removed from queue
4. Mark failed → verify re-queued with delay

### Phase 2 Testing

1. Send heartbeat → verify stored with TTL
2. Check status → verify online/offline detection
3. Wait for TTL expiry → verify automatic offline
4. Webhook receiver → verify status check

### Phase 3 Testing

1. Start local poller → verify heartbeat sent
2. Trigger webhook → verify local processes
3. Stop local → verify queue accumulates
4. Restart local → verify queue clears

---

## Success Metrics

After implementation:

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Webhook Loss | 0% | All webhooks create actions |
| Processing Latency | <60s | webhook → completed |
| Local Coverage | >95% | Actions processed by local |
| Queue Recovery | <1 hour | Time to clear queue after local online |
| Retry Success | >80% | Failed actions eventually complete |

---

## Next Actions

For the implementer (local agent):

1. **Review Vision**: Read `VISION_VercelWebhookIntegration.md` (30 min)
2. **Understand Flow**: Study `ARCHITECTURE_Diagram.md` (15 min)
3. **Plan Phase 1**: Review `IMPLEMENTATION_Guide.md` Phase 1 (15 min)
4. **Set Up Environment**: Configure environment variables (10 min)
5. **Implement Phase 1**: Create action queue APIs (2-4 hours)
6. **Test Phase 1**: Verify queue functionality (30 min)
7. **Iterate**: Move to Phase 2 when Phase 1 works

For the project owner (you):

1. **Review documents**: Ensure vision aligns with your intent
2. **Answer questions**: Review "Questions for Implementer" in VISION doc
3. **Prioritize phases**: Decide if all 3 phases needed, or start with 1-2
4. **Approve approach**: Give go/no-go on implementation plan

---

## Questions Before Starting

Before implementing, clarify with project owner:

1. **Primary goal**: Never lose webhooks, or enable local processing, or both?
2. **Fallback strategy**: If local offline >24 hours, should cloud process?
3. **Queue persistence**: How long should actions stay queued (days? weeks?)?
4. **Multiple locals**: Will there ever be multiple local agents?
5. **Monitoring**: Is admin dashboard required in Phase 1?
6. **QStash**: Should we attempt to fix QStash, or replace entirely?

---

## Support & Feedback

This is an **envisioned system**, not yet implemented. The documents provide:

- Complete architecture vision
- Implementation instructions
- Test procedures
- Rollback strategy

If implementation reveals gaps or issues:

1. Update documents in this folder
2. Document decisions and trade-offs
3. Add lessons learned
4. Update ROADMAP.md with progress

---

**Last Updated**: 2026-02-12  
**Status**: 🔮 Ready for Implementation  
**Next**: Review vision, answer questions, begin Phase 1

---

## File Sizes

- `README.md` (this file): ~10 KB
- `VISION_VercelWebhookIntegration.md`: ~100 KB (comprehensive)
- `ARCHITECTURE_Diagram.md`: ~40 KB (diagrams + explanations)
- `IMPLEMENTATION_Guide.md`: ~60 KB (step-by-step)

**Total**: ~210 KB of documentation
