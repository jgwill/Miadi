# Ceremony Subsystem — RISE Specifications

**Domain**: Miadi Ceremony Spiral
**Direction**: NORTH (Wisdom Synthesis)
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Last Updated**: 2025-07

---

## ⛔ IMPLEMENTATION STATUS: NOT ACCEPTABLE

**Read [`NOT_ACCEPTABLE.md`](./NOT_ACCEPTABLE.md) BEFORE implementing from these specs.**

The current `app/ceremony/` and `app/api/ceremony/` implementation does not conform to the Mia Platform standard (`medicine-wheel-ceremony-protocol`, TraceFlow, PDE-as-EAST, OntologicalDecomposition). These specs remain as reference material — do not build from them without first aligning to the authoritative standard.

---

## Overview

The Ceremony Subsystem in Miadi integrates Indigenous relational accountability principles with technical development processes. These specifications document a living system that honors ceremonial timing, reciprocal development, and community sovereignty through the Medicine Wheel and Five Ceremonial Phases.

## Specification Index

| File | Domain | Summary |
|------|--------|---------|
| `00-ceremony-hub.spec.md` | Master Overview | How all ceremony pieces connect — routing, auth, data flow, phase model |
| `01-medicine-wheel-navigation.spec.md` | UI — Wheel | Interactive SVG Medicine Wheel, Four Directions panels, direction selection |
| `02-ceremony-lifecycle.spec.md` | API — CRUD | Ceremony list/create, direction/type filtering, `medicine-wheel-store` integration |
| `03-ceremonial-diary.spec.md` | API — Diary | Five-phase diary protocol: intentions, reflections, walking entries, patterns |
| `04-ceremony-archive.spec.md` | API — Archive | Seven-generation preservation, spiral memory retrieval, relational connections |
| `05-ceremony-git-integration.spec.md` | API — Git | Commit prepare/finalize, PR create/consensus/merge, GitHub webhooks |
| `06-structural-tension-ceremony.spec.md` | API — Tension | Tension chart visualization, collective progress, timeframe filtering |
| `07-consensus-building.spec.md` | API — Consensus | Four-phase consensus (Review→Dialogue→Synthesis→Agreement), perspective tracking |
| `08-ceremony-dashboard.spec.md` | UI — Dashboard | Structural tension chart, ceremonial timeline, consensus status widgets |

## Architecture Context

\`\`\`
Miadi/app/
├── ceremony/                    # UI Pages
│   ├── page.tsx                 # Medicine Wheel Hub (01)
│   ├── ceremonies/page.tsx      # Ceremony List (02)
│   └── dashboard/page.tsx       # Dashboard (08)
├── ceremonial-diary/page.tsx    # Diary UI
└── api/
    ├── ceremony/
    │   ├── list/                # GET/POST ceremonies (02)
    │   ├── archive/retrieve/    # GET archive (04)
    │   ├── archive/store/       # POST archive (04)
    │   ├── commit/prepare/      # POST commit (05)
    │   ├── commit/finalize/     # POST commit (05)
    │   ├── issue/create/        # POST issue (05)
    │   ├── issue/[id]/status/   # GET status (05)
    │   ├── pr/create/           # POST PR (05, 07)
    │   ├── pr/[n]/consensus-update/  # POST consensus (07)
    │   ├── pr/[n]/merge/        # POST merge (05, 07)
    │   ├── tension/chart/       # GET tension (06)
    │   └── webhook/github/      # POST webhook (05)
    └── ceremonial-diary/        # GET/POST diary (03)
\`\`\`

## Key Dependencies

- `medicine-wheel-ontology-core` — Direction types, ceremony types, colors, icons
- `@/lib/medicine-wheel-store` — Redis-backed ceremony CRUD
- `@/lib/ceremonial-spiral` — Spiral memory, consensus builder, tension tracker
- `@/lib/ceremonial-diary-service` — Five-phase diary operations
- `@upstash/redis` — Persistence layer

## Authentication Model

| Access Level | Tokens | Operations |
|---|---|---|
| **Read** | `ITERAX_TOKEN`, `ITERAX_TOKEN_WRITER`, `THREEWAY_TOKEN` | GET endpoints |
| **Write** | `ITERAX_TOKEN_WRITER`, `THREEWAY_TOKEN` | POST/PUT endpoints |
| **Webhook** | `GITHUB_WEBHOOK_SECRET` (HMAC-SHA256) | GitHub webhook |

## All My Relations 🌿
