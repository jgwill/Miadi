# Live Story Monitor - RISE Specifications

**Document ID**: live-story-monitor-specs-v1.0  
**Status**: NEW - Ready for Implementation  
**Issue Reference**: jgwill/Miadi#110  
**Last Updated**: 2025-12-09

---

## 🎯 Core Creative Intent

The Live Story Monitor enables users to **create a real-time ceremonial experience** that transforms their development work into living story scenes across three interconnected narrative perspectives. Users see themselves as protagonists embedded in meaningful narrative arcs derived from their actual work context.

---

## Overview

The Live Story Monitor is a three-perspective narrative dashboard that:

1. **Ingests context** from multiple sources (GitHub webhooks, Langfuse traces, manual reflections)
2. **Remixes data** into immersive story scenes using archetypal mapping
3. **Displays scenes** with perspective-switching between three perspectives
4. **Preserves memories** through Walkmemory™ ceremonial archival

### Three Perspectives

| Perspective | Archetype | Color Theme | Focus |
|----------|-----------|-------------|-------------|
| **Engineer Perspective** | The Builder | Cyan | Technical precision, structural integrity |
| **Ceremony Perspective** | The Keeper | Purple | Ritual intention, sacred reflection |
| **Story Engine Perspective** | The Weaver | Pink | Narrative synthesis, plot awareness |

---

## Structural Tension Analysis

### Current Reality
- Development work generates disconnected data: commits, traces, reflections
- Existing `/storytelling` page is single-session, single-style generation
- No real-time connection between work context and narrative output
- Work feels transactional rather than meaningful

### Desired Outcome
- Development work transformed into immersive story scenes in real-time
- User sees themselves as protagonist in ongoing narrative
- Multi-perspective viewing enables deeper understanding
- Work becomes ceremonial rather than extractive

### Natural Resolution
The tension resolves through the **Narrative Remixing Pipeline**, which:
1. Connects to existing GitHub webhook ETL (already working)
2. Maps raw events → archetypal actions → scene generation
3. Displays in ceremonial interface with perspective switching

---

## Specification Files

| File | Purpose |
|------|---------|
| `00-live-story-monitor-master.spec.md` | System overview and architecture |
| `01-types.spec.md` | TypeScript interfaces and data structures |
| `02-speclang-events-integration.spec.md` | ✅ Mock event system & scene templates (SpecLang Portal demo) |
| `03-context-stream.spec.md` | Left panel: Real-time context ingestion |
| `04-narrative-mirror.spec.md` | Center panel: Scene display with tension meter |
| `05-perspective-navigation.spec.md` | Header: Three-perspective tab switching |
| `06-integration-points.spec.md` | Connections to existing Miadi systems |

---

## Integration Points

### Existing Miadi Systems to Connect

1. **GitHub Webhook ETL** (`/api/workflow/webhook`)
   - ✅ Already working per workflow-engine STATUS.md
   - Source for `GITHUB` context logs
   - Event transformation already produces structured data

2. **Storytelling Interface** (`/storytelling`, `components/storytelling/`)
   - Existing ceremonial phase system (5 phases)
   - Story generation API (`/api/storytelling`)
   - Can be enhanced or replaced

3. **Memory Spiral Architecture** (Memory_Spiral_Architecture.spec.md)
   - Redis key patterns for story storage
   - Spiral descent for narrative continuity
   - `Story.{topic}.{timestamp}` keys

4. **Langfuse Integration** (via existing tracing)
   - Source for `LANGFUSE` context logs
   - Trace observation data

5. **Agent System** (simplified version)
   - Mia (🧠) - Structural perspective
   - Miette (🌸) - Emotional perspective
   - Use for scene generation, not complex persona switching

---

## Implementation Strategy

### Phase 1: Core UI (Week 1)
- Create `/live-story-monitor` page
- Implement three-panel layout (ContextStream, NarrativeMirror, header)
- Use mock data for demonstration
- Add perspective tab switching with theme changes

### Phase 2: Context Integration (Week 2)
- Connect to GitHub webhook ETL queue
- Add Langfuse trace polling
- Implement manual reflection input
- Real-time log streaming

### Phase 3: Narrative Generation (Week 3)
- Connect to storytelling API for scene generation
- Implement archetypal mapping (context → archetype → scene)
- Add scene remixing on refresh
- Implement tension level calculation

### Phase 4: Memory & Archive (Week 4)
- Connect to Memory Spiral for scene archival
- Implement Walkmemory™ export
- Add scene history retrieval
- Implement spiral navigation

---

## Technical Requirements

### Frontend
- React components with Tailwind CSS (matches existing Miadi stack)
- Dark slate theme (bg-slate-950 base)
- Lucide icons (already in use)
- shadcn/ui components (already in use)

### API Endpoints Needed
- `GET /api/live-story-monitor/stream` - SSE for real-time context
- `POST /api/live-story-monitor/refresh` - Generate new scene
- `POST /api/live-story-monitor/archive` - Save to Walkmemory™
- `GET /api/live-story-monitor/scene?perspective=X` - Get scene for perspective (`universe` is an accepted alias)

### Data Flow
\`\`\`
GitHub Webhook → workflow/webhook/route.ts
                     ↓
              Redis Queue (github:events:queue)
                     ↓
        Live Story Monitor Stream API
                     ↓
             Context Stream UI
                     ↓
        Scene Generation (AI + templates)
                     ↓
            Narrative Mirror UI
                     ↓
         Memory Spiral (archival)
\`\`\`

---

## Success Metrics

- **Contextual Relevance**: Generated scenes reference actual work context
- **Perspective Coherence**: Each perspective maintains distinct voice
- **User Engagement**: Refresh and archive actions indicate value
- **Integration Completeness**: All data sources connected

---

## Prototype Reference

A working prototype exists at:
\`\`\`
/workspace/a1f8409e-1a36-495e-9ac2-84f617e6447c-Live-Story-Monitor-2512031750-rispecs/
\`\`\`

Complete RISE specifications for this prototype are in:
\`\`\`
/workspace/a1f8409e-1a36-495e-9ac2-84f617e6447c-Live-Story-Monitor-2512031750-rispecs/rispecs/
\`\`\`

These specifications should be adapted for Miadi's existing architecture.

---

## Narrative Foundation

Inspired by the **Winter Solstice Three-Act Structure**:

**Act 1 (Setup)**: Three perspectives introduced, each processing shared events differently  
**Act 2 (Confrontation)**: Cross-perspective challenges emerge  
**Act 3 (Resolution)**: Perspectives collaborate, integrating ceremonial accountability

---

**Framework**: RISE v1.0  
**Status**: Ready for Implementation  
**Priority**: HIGH - Flagship Feature for Issue #110
