/**
 * Storytelling Lattice Types
 *
 * A narrative lattice is a DAG (Directed Acyclic Graph) of story units—
 * scenes, events, character beats, thematic insights—connected by
 * directed edges representing causality, time, or "leads to" relationships.
 *
 * Aligned with NCP (Narrative Context Protocol) story types.
 */

// ============================================================================
// NODE TYPES — Story units in the lattice
// ============================================================================

export type LatticeNodeType =
  | "scene"           // A concrete narrative scene
  | "event"           // A key plot event
  | "beat"            // A story beat (maps to NCP StoryBeat)
  | "insight"         // A thematic insight (maps to NCP StoryPoint)
  | "bottleneck"      // A convergence point where multiple paths merge
  | "branch"          // A divergence point where paths split
  | "moment"          // An audience-facing moment (maps to NCP Moment)

export type LatticeEdgeType =
  | "causality"       // A causes B
  | "temporal"        // A happens before B
  | "leads_to"        // A leads to B (narrative flow)
  | "echoes"          // A resonates with B (thematic echo)

export type FourDirection = "east" | "south" | "west" | "north"

export interface LatticeNode {
  id: string
  label: string
  type: LatticeNodeType
  description?: string
  direction?: FourDirection
  emotional_weight?: number       // -1.0 to 1.0 (NCP alignment)
  structural_function?: string    // NCP StoryBeat.structural_function
  transformation_catalyst?: string // NCP StoryPoint.transformation_catalyst
  tags?: string[]
}

export interface LatticeEdge {
  id: string
  source: string     // LatticeNode.id
  target: string     // LatticeNode.id
  type: LatticeEdgeType
  label?: string
  weight?: number    // 0.0 to 1.0 (strength of relationship)
}

// ============================================================================
// STORY LATTICE — The full DAG structure
// ============================================================================

export interface StoryLattice {
  id: string
  title: string
  description?: string
  nodes: LatticeNode[]
  edges: LatticeEdge[]
  metadata?: LatticeMetadata
}

export interface LatticeMetadata {
  author?: string
  created_at?: string
  updated_at?: string
  tags?: string[]
  direction_alignment?: FourDirection
  narrative_id?: string   // Link to NCP Narrative.id
  story_id?: string       // Link to NCP Story.id
}

// ============================================================================
// LATTICE ANALYSIS — Computed properties
// ============================================================================

export interface LatticeAnalysis {
  node_count: number
  edge_count: number
  bottlenecks: string[]    // Node IDs that are convergence points
  branches: string[]       // Node IDs that are divergence points
  entry_points: string[]   // Nodes with no incoming edges
  exit_points: string[]    // Nodes with no outgoing edges
  longest_path: string[]   // Node IDs of the longest path
  depth: number            // Length of longest path
}

// ============================================================================
// TYPE GUARDS
// ============================================================================

export function isStoryLattice(content: unknown): content is StoryLattice {
  if (typeof content !== "object" || content === null) return false
  const obj = content as Record<string, unknown>
  return (
    typeof obj.id === "string" &&
    typeof obj.title === "string" &&
    Array.isArray(obj.nodes) &&
    Array.isArray(obj.edges) &&
    obj.nodes.length > 0 &&
    obj.nodes.every(
      (n: unknown) =>
        typeof n === "object" &&
        n !== null &&
        typeof (n as Record<string, unknown>).id === "string" &&
        typeof (n as Record<string, unknown>).label === "string"
    )
  )
}

export function isStoryLatticeString(content: string): boolean {
  try {
    const parsed = JSON.parse(content)
    return isStoryLattice(parsed)
  } catch {
    return false
  }
}
