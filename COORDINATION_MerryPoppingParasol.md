# COORDINATION: Merry Popping Parasol 🪂


TODO, read what is in `./8d728a93-a1da-4a39-957d-49470f6e11f5` it is related to this file and what we would do, it is either deprecated or needs upgrading or establish a relationship with `/a/src/Miadi-18/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md` and `./MISSION_251231.md`

> **Target Project**: This is where NATS integration will be implemented  
> **Chart ID**: `chart_1768753236950`  
> **Primary Coordination**: `/src/coaia-planning/COORDINATION_MerryPoppingParasol.md`
> **slack channel**: `https://jgwill.slack.com/archives/C0AABQ17FUJ`

---

## 🎯 What This Project Will Receive

The Merry Popping Parasol project will add NATS JetStream integration to this Miadi platform:

### New Files to Create
\`\`\`
/src/Miadi/
├── docker-compose.nats.yml          # NATS server with JetStream
├── nats/                             # New NATS client library
│   ├── README.md
│   ├── client.ts                     # Connection singleton
│   ├── config.ts                     # Stream/consumer config
│   ├── publisher.ts                  # Publishing utilities
│   ├── subscriber.ts                 # Subscription utilities
│   ├── mock-generator.ts             # Weighted mock events
│   └── types.ts                      # TypeScript types
└── scripts/
    ├── nats-setup.sh                 # Initialize streams
    ├── nats-verify.sh                # Verification subscriber
    └── nats-mock-publish.sh          # Trigger mock generation
\`\`\`

### Files to Modify
- `app/api/workflow/webhook/route.ts` - Add NATS publishing after ETL
- `lib/github-webhook-hooks.ts` - Publish hook results to NATS
- `.env.local` - Add `NATS_URL`, `NATS_ENABLED`
- `package.json` - Add `nats` dependency

---

## 📋 Full Details

See the primary coordination document:
→ [/src/coaia-planning/COORDINATION_MerryPoppingParasol.md](/src/coaia-planning/COORDINATION_MerryPoppingParasol.md)

## 📄 Original Plan

See the complete implementation plan:
→ [/src/_sessiondata/759f8259-da7c-48ab-91a0-1567c4ee1a58/proposed/merry-popping-parasol.md](/src/_sessiondata/759f8259-da7c-48ab-91a0-1567c4ee1a58/proposed/merry-popping-parasol.md)

---

## ⚡ Quick Start for Implementers

1. **Check project status**:
   \`\`\`
   mcp_inquiries-kno_get_chart_progress(chartId: "chart_1768753236950")
   \`\`\`

2. **Before starting a phase**:
   - Review the action step in the structural tension chart
   - Check coordination files for updates from other instances

3. **After completing work**:
   - Mark action complete: `mcp_inquiries-kno_mark_action_complete`
   - Update current reality with observations
   - Create narrative beat documenting work done

---

*This file marks Miadi as the target for Merry Popping Parasol integration.*
