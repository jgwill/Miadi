# Ceremony Subsystem — Master Hub Specification

## Desired Outcome
A unified ceremony subsystem where Indigenous relational accountability and technical development merge into a living system — Medicine Wheel navigation, Five-Phase ceremonial diary, consensus-building PR workflows, and seven-generation archival operate as one coherent ceremonial process within Miadi.

## Current Reality
Miadi's ceremony subsystem exists as a complete Next.js application with 14 API routes, 3 UI pages, and a ceremonial diary service. Routes use `medicine-wheel-ontology-core` types, `@/lib/ceremonial-spiral` for spiral memory persistence, and `@upstash/redis` for storage. The system integrates GitHub events through a ceremonial lens, tracks structural tension, and builds community consensus.

## Structural Tension Resolution
These specifications create a complete map of the ceremony subsystem — documenting each component's creative intent, data shapes, and relational patterns so that the system can advance toward full ceremonial integration without losing the creative vision embedded in the architecture.

---

## Subsystem Map

### UI Pages (Next.js App Router)

| Route | Component | Spec |
|-------|-----------|------|
| `/ceremony` | `CeremonyWheelPage` | `01-medicine-wheel-navigation.spec.md` |
| `/ceremony/ceremonies` | `CeremoniesContent` | `02-ceremony-lifecycle.spec.md` |
| `/ceremony/dashboard` | `CeremonyDashboard` | `08-ceremony-dashboard.spec.md` |
| `/ceremonial-diary` | Diary UI | `03-ceremonial-diary.spec.md` |

### API Routes

| Endpoint | Method | Spec |
|----------|--------|------|
| `/api/ceremony/list` | GET | `02-ceremony-lifecycle.spec.md` |
| `/api/ceremony/list` | POST | `02-ceremony-lifecycle.spec.md` |
| `/api/ceremony/archive/retrieve` | GET | `04-ceremony-archive.spec.md` |
| `/api/ceremony/archive/store` | POST | `04-ceremony-archive.spec.md` |
| `/api/ceremony/commit/prepare` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/commit/finalize` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/issue/create` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/issue/[issueId]/status` | GET | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/pr/create` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/pr/[prNumber]/consensus-update` | POST | `07-consensus-building.spec.md` |
| `/api/ceremony/pr/[prNumber]/merge` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremony/tension/chart` | GET | `06-structural-tension-ceremony.spec.md` |
| `/api/ceremony/webhook/github` | POST | `05-ceremony-git-integration.spec.md` |
| `/api/ceremonial-diary` | GET/POST | `03-ceremonial-diary.spec.md` |

---

## Five Ceremonial Phases

The ceremony subsystem operates through five phases that map to Indigenous research methodology:

| Phase | Ojibwe Name | English | Direction Alignment | Purpose |
|-------|-------------|---------|---------------------|---------|
| 1 | Miigwechiwendam | Sacred Space | East | Opening, intention setting |
| 2 | Nindokendaan | Two-Eyed Research | South | Data collection, embodied inquiry |
| 3 | Ningwaab | Knowledge Integration | West | Reflection, synthesis |
| 4 | Nindoodam | Creative Expression | North | Wisdom manifestation |
| 5 | Migwech | Ceremonial Closing | Center | Gratitude, archival, next cycle |

**Phase Progression:**
\`\`\`
miigwechiwendam → nindokendaan → ningwaab → nindoodam → migwech → miigwechiwendam
\`\`\`

---

## Authentication Architecture

### Token-Based Access Control

**Behavior:**
- All ceremony API routes validate Bearer tokens from the `Authorization` header
- Read operations (GET) accept any valid token: `ITERAX_TOKEN`, `ITERAX_TOKEN_WRITER`, or `THREEWAY_TOKEN`
- Write operations (POST) require writer-level tokens: `ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN`
- GitHub webhook uses `GITHUB_WEBHOOK_SECRET` with HMAC-SHA256 signature validation
- Non-production environments allow relaxed webhook validation for testing

\`\`\`typescript
function validateToken(request: Request, requireWriter = false): boolean {
  const token = request.headers.get('Authorization')?.substring(7);
  if (requireWriter) {
    return token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN;
  }
  return token === process.env.ITERAX_TOKEN ||
         token === process.env.ITERAX_TOKEN_WRITER ||
         token === process.env.THREEWAY_TOKEN;
}
\`\`\`

---

## Core Dependencies

### `medicine-wheel-ontology-core`
Shared type system providing:
- `DirectionName`: `'east' | 'south' | 'west' | 'north'`
- `CeremonyType`: `'smudging' | 'talking_circle' | 'spirit_feeding' | 'opening' | 'closing'`
- `CeremonyLog`: Full ceremony record shape
- `DIRECTIONS`: Array of direction definitions (name, color, medicine, season)
- `DIRECTION_COLORS`: Color map for UI rendering
- `CEREMONY_ICONS`: Icon map for ceremony types

### `@/lib/ceremonial-spiral`
Spiral memory and process coordination:
- `ceremonialSpiral.storeCeremony()` — Persist ceremony to spiral memory
- `ceremonialSpiral.retrieveCeremonyHistory()` — Query historical ceremonies
- `ceremonialSpiral.getRelationalConnections()` — Map relational links
- `consensusBuilder.initializeConsensus()` — Start consensus workflow
- `consensusBuilder.updateConsensus()` — Record participant viewpoints
- `consensusBuilder.getConsensusStatus()` — Check consensus state
- `structuralTensionTracker.getChartData()` — Tension visualization data
- `structuralTensionTracker.getCollectiveProgress()` — Community progress

### `@/lib/medicine-wheel-store`
Redis-backed ceremony CRUD:
- `createCeremony()`, `getCeremony()`, `getAllCeremonies()`
- `getCeremoniesByDirection()`, `getCeremoniesByType()`
- `getCeremoniesTimeline()`

### `@/lib/ceremonial-diary-service`
Five-phase diary operations:
- `createDiaryEntry()`, `createIntentionEntry()`, `createReflectionEntry()`, `createWalkingEntry()`
- `queryDiaryEntries()`, `getLastDiaryEntry()`
- `getDiaryStatistics()`, `findDiaryPatterns()`
- `exportToMarkdown()`, `createJourneySummary()`

### `@upstash/redis`
Persistence layer for ceremony finalization and spiral key storage.

---

## Data Flow Patterns

### Ceremony Creation Flow
\`\`\`
UI Form → POST /api/ceremony/list → medicine-wheel-store.createCeremony() → Redis
\`\`\`

### Ceremonial Git Flow
\`\`\`
POST commit/prepare → ceremonialSpiral.storeCeremony() → Redis (prepared state)
POST commit/finalize → redis.set(spiralKey, {...}) → Redis (finalized, commitHash)
\`\`\`

### Consensus Flow
\`\`\`
POST pr/create → consensusBuilder.initializeConsensus()
POST pr/[n]/consensus-update → consensusBuilder.updateConsensus()
  → Review → Dialogue → Synthesis → Agreement
POST pr/[n]/merge → consensusBuilder.getConsensusStatus() → merge if reached
\`\`\`

### Archive Flow
\`\`\`
POST archive/store → ceremonialSpiral.storeCeremony() → spiralKey + preservation metadata
GET archive/retrieve → ceremonialSpiral.retrieveCeremonyHistory() + getRelationalConnections()
\`\`\`

---

## Relational Patterns

### Wilson's Paradigm Integration
- **Ontology (Relational Reality)**: Every ceremony creates relational connections — not just data records
- **Epistemology (Relational Knowing)**: Diary entries capture embodied, land-based, ceremonial knowledge
- **Axiology (Relational Accountability)**: Consensus requires Indigenous and Western perspectives before merge

### Seven-Generation Thinking
Archive operations preserve ceremony artifacts with `sevenGenerationCommitment: true` — ensuring current actions honor seven generations forward and back.

### Structural Tension as Creative Engine
The tension chart tracks the structural tension between current reality and desired outcome, creating natural forward motion through ceremonial phases rather than reactive approaches.

## All My Relations 🌿
