# RISE Specification: PDE Web UI Dashboard

## Status: 📋 PROPOSED

**Version**: 0.2.0
**Module**: `app/pde/` + `components/pde/`
**Last Updated**: 2026-06-11
**Parent Spec**: [PDE SPEC v2.1](../miadi-code/pde/SPEC.md)

---

## R - Reverse Engineering

### Current State

PDE decompositions are accessible only through CLI commands (`/pde decompose`, `/pde list`) and MCP tool calls. There is no web interface for browsing, inspecting, or comparing decompositions. The data exists in `.pde/` filesystem files and (with v2) in Redis, but only agents interact with it.

### Desired Outcome

A web dashboard at `/pde` that presents decompositions as navigable, visually organized artifacts — each one rendered with its Four Directions distribution, structural tension indicators, and validation scores. The detail view reveals the full action stack, ambiguity flags, and structural observation questions.

### Structural Tension

| Current Reality | Desired Outcome |
|-----------------|-----------------|
| CLI-only access to decompositions | Web dashboard at `/pde` |
| Raw JSON/markdown output | Visual Four Directions layout with color-coded cards |
| No decomposition comparison | List view with sortable columns and confidence indicators |
| Validation scores buried in Redis JSON | Prominent confidence and reactivity gauges |
| Partner review happens in terminal | Web-accessible review context |

---

## I - Intent Extraction

### Primary Intent

Provide a web interface for browsing and inspecting PDE decompositions, making the structural-thinking validation results visually accessible and supporting the human review workflow.

### User Stories

1. **As a developer**, I want to browse recent decompositions at `/pde` and see each one's confidence score, direction distribution, and timestamp at a glance.

2. **As a reviewer**, I want to drill into a specific decomposition at `/pde/{uuid}` and see the full action stack organized by Four Directions, with ambiguity flags highlighted.

3. **As a team lead**, I want to see structural validation results (reactive score, three-universe coherence) visually represented so I can quickly assess decomposition quality.

4. **As a ceremonial practitioner**, I want the Four Directions layout to use the canonical color scheme and ceremony type labels, maintaining epistemological integrity in the UI.

### Success Criteria

- [ ] Dashboard page at `/pde` listing decompositions with summary cards
- [ ] Detail page at `/pde/{uuid}` with full decomposition view
- [ ] Four Directions color scheme: EAST (gold), SOUTH (red), WEST (black), NORTH (white)
- [ ] Structural validation gauges: confidence, reactivity, coherence
- [ ] Responsive layout
- [ ] API integration: `GET /api/pde/list`, `GET /api/pde/{uuid}`
- [ ] Execution handoff visibility for `POST /api/pde/execution-prompt`

---

## S - Specification

### Page Structure

#### QMD-Grounded Execution Handoff

The `/pde` surface should expose the final handoff boundary without becoming the execution runtime. The UI should make it clear that the preparation flow is:

1. decompose the user prompt,
2. formulate QMD lexical and semantic retrieval queries,
3. attach exact QMD document excerpts/citations,
4. resolve or mark open ambiguities,
5. export a Context/Intention separated prompt for the execution layer.

The dashboard may initially show this as an endpoint affordance; the workbench can later render the prepared `finalPrompt` as a copyable artifact.

**Dashboard** (`app/pde/page.tsx`):
- Header: "PDE Decompositions" with count and filter controls
- Grid of `<DecompositionCard>` components, each showing:
  - UUID (truncated) + timestamp
  - Prompt excerpt (first 120 characters)
  - Direction distribution bar (colored segments proportional to action count per direction)
  - Overall confidence score badge
  - Reactive score indicator (green < 0.3, amber 0.3–0.6, red > 0.6)
- Sort: by timestamp (default), by confidence, by reactive score
- Filter: by session ID

**Detail** (`app/pde/[uuid]/page.tsx`):
- Header: Full prompt text, UUID, timestamp
- Validation panel:
  - Confidence gauge (0.0–1.0)
  - Reactive score gauge with pattern list
  - Three-universe coherence: engineer / ceremony / storyEngine assessments
  - Reframing suggestions (if reactive score > 0.3)
- Action stack: grouped by direction (EAST → SOUTH → WEST → NORTH)
  - Each action as a card with: intent text, type badge, dependency arrows
  - Ambiguity flags highlighted in amber
- Structural observation panel:
  - Pattern list
  - Questions by category (information, clarification, implication, discrepancy)
  - Vague terms highlighted
- Dependency graph: visual representation of intent relationships

### Components

\`\`\`
components/pde/
├── DecompositionCard.tsx      — Summary card for list view
├── DirectionBar.tsx           — Horizontal bar showing direction distribution
├── ConfidenceBadge.tsx        — Score badge with color coding
├── ReactiveIndicator.tsx      — Reactivity gauge
├── ActionStack.tsx            — Four Directions grouped action list
├── ActionCard.tsx             — Individual action within a direction
├── ValidationPanel.tsx        — Structural validation summary
├── ThreeUniverseView.tsx      — Engineer/Ceremony/StoryEngine assessments
├── ObservationPanel.tsx       — Structural observation questions & patterns
└── DependencyGraph.tsx        — Visual dependency graph
\`\`\`

### Four Directions Color Scheme

Uses `DIRECTION_META` constants consistent with the Medicine Wheel packages:

| Direction | Color | CSS Variable | Ceremony |
|-----------|-------|--------------|----------|
| EAST | Gold (#FFD700) | `--direction-east` | vision_inquiry |
| SOUTH | Red (#DC2626) | `--direction-south` | wave_counting |
| WEST | Black (#1A1A2E) | `--direction-west` | talking_circles |
| NORTH | White (#F8F8FF) | `--direction-north` | elder_council |

### API Integration

\`\`\`typescript
// Dashboard: fetch decomposition list
const response = await fetch(`/api/pde/list?limit=${limit}&session=${sessionId}`);
const decompositions: PdeSummary[] = await response.json();

// Detail: fetch single decomposition with validation
const response = await fetch(`/api/pde/${uuid}`);
const { decomposition, validation } = await response.json();
\`\`\`

---

## E - Export Optimization

### File Locations

\`\`\`
app/pde/page.tsx              — Dashboard page
app/pde/[uuid]/page.tsx       — Detail page
app/pde/layout.tsx            — Shared layout with navigation
components/pde/               — All PDE UI components (see list above)
\`\`\`

### Dependencies

- Requires v2 API routes operational (`app/api/pde/`)
- Uses `POST /api/pde/execution-prompt` for execution-layer prompt packets backed by `@miadisabelle/qmd@2.0.2` when configured
- Requires `lib/pde-types.ts` for shared TypeScript interfaces
- Uses existing Radix UI + Tailwind CSS patterns from the codebase
- Four Directions colors align with `medicine-wheel-ontology-core` direction types

### Implementation Sequence

1. Create `lib/pde-types.ts` (shared with API routes)
2. Implement API routes (`app/api/pde/`)
3. Build components bottom-up: badges → cards → panels → pages
4. Wire dashboard to `GET /api/pde/list`
5. Wire detail page to `GET /api/pde/{uuid}`
6. Add responsive breakpoints and dark/light mode support
