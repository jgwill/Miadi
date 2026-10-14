# Storytelling Lattice — Miadi-18

## Purpose

A Storytelling Lattice is a Directed Acyclic Graph (DAG) of narrative nodes—scenes, events, character beats, thematic insights—connected by directed edges representing causality, temporal flow, and thematic resonance. It enables non-linear, multi-path storytelling with branch-and-bottleneck patterns where divergent storylines reconverge at critical moments.

This feature upgrades the existing `/lattices/` route from a plain Redis KV viewer to a lattice-aware visualization system that detects structured StoryLattice content and renders interactive DAG visualizations.

## Desired Outcome

When a Redis key contains a structured StoryLattice JSON object, the page renders:
1. A Mermaid DAG flowchart with typed node shapes, edge styles, and Four Directions color coding
2. An analysis summary (node count, edge count, depth, bottleneck count)
3. A clickable node list with detail panels showing incoming/outgoing edges, tags, and emotional weight

When a Redis key contains plain content (markdown, mermaid, string), it renders as before via ContentRenderer—full backward compatibility.

## Data Model

\`\`\`typescript
interface StoryLattice {
  id: string
  title: string
  description?: string
  nodes: LatticeNode[]     // DAG vertices
  edges: LatticeEdge[]     // Directed connections
  metadata?: LatticeMetadata
}

// Node types aligned with NCP
type LatticeNodeType = "scene" | "event" | "beat" | "insight" | "bottleneck" | "branch" | "moment"

// Edge types representing narrative relationships
type LatticeEdgeType = "causality" | "temporal" | "leads_to" | "echoes"

// Four Directions integration
type FourDirection = "east" | "south" | "west" | "north"
\`\`\`

See `types/lattice.ts` for complete type definitions.

## Route Architecture

| Route | Behavior |
|-------|----------|
| `/lattices/[key]` | Canonical — lattice DAG or plain content |
| `/lattice/[key]` | Redirect → `/lattices/[key]` |
| `/api/lattices` | GET/POST with Bearer auth |

## Relationship to Narrative Lattice Weaver

The Narrative Lattice Weaver (see `rispecs/prototypes/AetherialProject.src.narrative-lattice-weaver/`) is the **production system** that *generates* lattice content by weaving session data through three perspective interpreters (Engineer, Ceremony, Story). The Storytelling Lattice feature is the **display layer** that renders the weaver's output as interactive DAGs.

The weaver's `LatticeWeavingResult` can be mapped to `StoryLattice`:
- Perspective interpretations → `LatticeNode` (type: "insight" or "beat", direction mapped from perspective)
- Echoes → `LatticeEdge` (type: "echoes", weight from resonance score)
- Synthesis narrative → root `LatticeNode` (type: "bottleneck")

## Files

| File | Purpose |
|------|---------|
| `types/lattice.ts` | LatticeNode, LatticeEdge, StoryLattice types + guards |
| `lib/lattice.ts` | Key formatting, parsing, Mermaid generation, DAG analysis |
| `lib/scan-subkeys.ts` | Prefix-aware subkey scanning (fixed prefix-doubling bug) |
| `components/lattice-graph.tsx` | Client component: Mermaid DAG + node detail + analysis |
| `app/lattices/[key]/page.tsx` | Canonical lattice page (detects structured vs plain) |
| `app/lattice/[key]/page.tsx` | Redirect to canonical route |
| `app/api/lattices/route.ts` | REST API with `is_lattice` detection |

## NCP Alignment

Node types map directly to NCP narrative elements (StoryBeat, StoryPoint, Moment, Dynamic). Edge types model the relationships between them. Four Directions (east/south/west/north) provide the ceremony-aligned perspective layer.

## Redis Key Convention

- Canonical prefix: `lattices:` (plural, standardized)
- Legacy prefix: `lattice:` (singular, auto-fallback in read path)
- Hierarchy: dot-separated namespacing (`lattices:session.chapter.scene`)
