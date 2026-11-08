# PDE Web UI — Status

## Implementation Status: 📋 PROPOSED

**Module**: `app/pde/` + `components/pde/`
**Version**: 0.1.0
**Date**: 2026-03-06
**Spec**: [SPEC.md](./SPEC.md)

---

## Pages

| Page | File | Status |
|------|------|--------|
| Dashboard | `app/pde/page.tsx` | ⬜ Not Started |
| Detail | `app/pde/[uuid]/page.tsx` | ⬜ Not Started |
| Layout | `app/pde/layout.tsx` | ⬜ Not Started |

## Components

| Component | File | Status |
|-----------|------|--------|
| DecompositionCard | `components/pde/DecompositionCard.tsx` | ⬜ Not Started |
| DirectionBar | `components/pde/DirectionBar.tsx` | ⬜ Not Started |
| ConfidenceBadge | `components/pde/ConfidenceBadge.tsx` | ⬜ Not Started |
| ReactiveIndicator | `components/pde/ReactiveIndicator.tsx` | ⬜ Not Started |
| ActionStack | `components/pde/ActionStack.tsx` | ⬜ Not Started |
| ActionCard | `components/pde/ActionCard.tsx` | ⬜ Not Started |
| ValidationPanel | `components/pde/ValidationPanel.tsx` | ⬜ Not Started |
| ThreePerspectiveView | `components/pde/ThreePerspectiveView.tsx` | ⬜ Not Started |
| ObservationPanel | `components/pde/ObservationPanel.tsx` | ⬜ Not Started |
| DependencyGraph | `components/pde/DependencyGraph.tsx` | ⬜ Not Started |

## Dependencies (must exist first)

| Dependency | Location | Status |
|------------|----------|--------|
| PDE shared types | `lib/pde-types.ts` | ⬜ Not Started |
| GET `/api/pde/list` | `app/api/pde/list/route.ts` | ⬜ Not Started |
| GET `/api/pde/:uuid` | `app/api/pde/[uuid]/route.ts` | ⬜ Not Started |
| Redis PDE schema | `lib/pde-redis.ts` | ⬜ Not Started |

## Related

- [PDE SPEC v2.0](../miadi-code/pde/SPEC.md)
- [PDE STATUS](../miadi-code/pde/STATUS.md)
