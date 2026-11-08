# Milestone-Aware Chart Routing — Rispec

> RISE Framework Specification v1.0
> Document: rispecs/milestone-chart-routing/milestone-chart-routing.rispec.md
> Status: PROPOSED
> Lineage: PDE 96e06066 (seed) → PDE 534a894e (descendant) → this rispec

## Creative Intent

When a GitHub milestone is created for a repository tracked by STCBots, the system initializes a milestone-specific STC subchart alongside the existing repo-wide chart. Issues that belong to a milestone route their STC observations to the milestone subchart, enabling milestone-scoped structural tension tracking without disrupting the repo-wide view.

## Structural Tension Analysis

**Current Reality:**
- All issues for a repo flow into a single chart: `.coaia/{owner}-{repo}.jsonl`
- `milestone_issue_handler` is an orphaned handler that delegates to a stale miette script
- The chart manager (`chart-manager.ts`) already supports named subcharts via `chartName` parameter
- PDE decompositions are stored in Redis (`pde-redis.ts`) but lack parent-child tree metadata

**Desired Outcome:**
- Milestone subcharts exist at `.coaia/milestone-{N}-{owner}-{repo}.jsonl`
- The `stc` handler detects milestones in webhook payloads and routes accordingly
- A milestone root PDE is created when a milestone is initialized, stored in Redis
- Child PDEs are attached when issues join milestones, linked to the root
- Milestone chain lifecycle tracks: `initialized → ready → active → closed`

## Architecture

### Naming Convention

Milestone subchart names follow: `milestone-{milestoneNumber}-{owner}-{repo}`
- `milestoneNumber` from `issue.milestone.number` in webhook payload
- `owner-repo` from `REPO_FULL_NAME` with `/` replaced by `-`
- Example: `milestone-42-jgwill-Miadi`

### Modified Components

\`\`\`
lib/pde-types.ts          — PdeTreeMeta, MilestoneChain types
lib/pde-redis.ts          — getOrCreateMilestoneChain, attachChildPde, listChildPdes
.github-hooks/stc         — milestone detection + chartName routing
.github-hooks/milestone_issue_handler  — PDE root creation + chain init
\`\`\`

### Unmodified Components

\`\`\`
lib/stc/chart-manager.ts  — already supports chartName
app/api/stc/charts/route.ts — already accepts name parameter
config/stc-workspaces.json — no changes needed
scripts/mino-bimaadizi-daa-stc.sh — no changes needed
\`\`\`

### Event Matrix

| Webhook Event | Chart Action | PDE Action |
|---|---|---|
| `issues.opened` + milestone | Route to milestone subchart | Create child PDE |
| `issues.milestoned` | Route to milestone subchart | Create child PDE |
| `issues.demilestoned` | Route to default chart | Detach child PDE (keep data) |
| `milestones.created` | Init milestone subchart | Create root PDE + chain |
| `milestones.closed` | Keep chart (archive) | Close chain status |

### Redis Key Schema

\`\`\`
pde:milestone:{repo}:{number}    — MilestoneChain JSON (SETNX idempotent)
pde:children:{parent_uuid}       — Sorted set of child PDE UUIDs
pde:decompositions:{uuid}        — Extended PdeStoredEvent with treeMeta
\`\`\`

### Idempotency

- Milestone chain creation uses `SETNX` (atomic set-if-not-exists)
- Chart initialization is already idempotent in `chart-manager.ts`
- Child PDE attachment checks existence before adding

## Deferred Scope

The following are explicitly NOT in this rispec:

- **Postgres migration** — Redis layer is sufficient for Phase 1
- **miadi-code PDE tree parity** — uses `miaco` for root PDE creation
- **Langfuse tracing** — future rispec
- **Engine session reuse** — future rispec
- **STI Dashboard integration** — tracked in `jgwill/Miadi#163`

## Related Issues

- `jgwill/Miadi#162` — Hook imports (foundation)
- `jgwill/Miadi#163` — STI Dashboard (future consumer)
- `miadisabelle/workspace-openclaw#63` — Ceremony discussion

## PDE Lineage

- Seed PDE: `96e06066-e3b9-4c3b-8fa6-7734a8c77bf6` (workspace-openclaw)
- Descendant PDE: `534a894e-5ba5-4552-9c57-eb209f4d2120` (Miadi)

---

*Generated from SOUTH deep-search + WEST validation · 2026-04-16*
