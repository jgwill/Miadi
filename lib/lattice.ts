/**
 * Lattice Utilities
 *
 * Key formatting, content detection, DAG analysis, and Mermaid generation
 * for the Storytelling Lattice feature.
 */

import {
  isStoryLattice,
  isStoryLatticeString,
} from "@/types/lattice"
import { LATTICE_DIRECTION_PALETTE, LATTICE_NODE_TEXT } from "./lattice-palette"
import type {
  StoryLattice,
  LatticeAnalysis,
  LatticeEdgeType,
  LatticeNodeType,
} from "@/types/lattice"

// Re-export type guards
export { isStoryLattice, isStoryLatticeString }

// ============================================================================
// KEY FORMATTING
// ============================================================================

const LATTICE_PREFIXES = ["lattices:", "lattice:"] as const

/**
 * Normalize a lattice key: URL-decode, strip any existing prefix, add `lattices:`.
 */
export function formatLatticeKey(key: string): string {
  const decoded = decodeURIComponent(key)
  let clean = decoded
  for (const prefix of LATTICE_PREFIXES) {
    if (clean.startsWith(prefix)) {
      clean = clean.slice(prefix.length)
      break
    }
  }
  return `lattices:${clean}`
}

/**
 * Build the singular fallback key (`lattice:`) for backward compatibility.
 */
export function singularFallbackKey(key: string): string {
  const decoded = decodeURIComponent(key)
  let clean = decoded
  for (const prefix of LATTICE_PREFIXES) {
    if (clean.startsWith(prefix)) {
      clean = clean.slice(prefix.length)
      break
    }
  }
  return `lattice:${clean}`
}

// Re-export pure listing helpers (kept in a dependency-free module for testing).
export {
  LATTICE_LIST_DEFAULT_PATTERN,
  normalizeLatticeListPattern,
  stripLatticeListPrefix,
  buildLatticeKeyList,
} from "./lattice-listing"
export type { LatticeKeyListResult } from "./lattice-listing"

// ============================================================================
// CONTENT DETECTION & PARSING
// ============================================================================

/**
 * Attempt to parse content into a StoryLattice.
 * Returns the lattice if valid, null otherwise.
 */
export function parseStoryLattice(content: unknown): StoryLattice | null {
  if (isStoryLattice(content)) return content as StoryLattice

  if (typeof content === "string") {
    try {
      const parsed = JSON.parse(content)
      if (isStoryLattice(parsed)) return parsed
    } catch {
      // Not JSON — plain content
    }
  }

  return null
}

// ============================================================================
// DAG ANALYSIS
// ============================================================================

/**
 * Analyze the structure of a StoryLattice DAG.
 */
export function analyzeLattice(lattice: StoryLattice): LatticeAnalysis {
  const nodeIdList = lattice.nodes.map((n) => n.id)
  const nodeIds = new Set(nodeIdList)
  const inDegree = new Map<string, number>()
  const outDegree = new Map<string, number>()
  const adjacency = new Map<string, string[]>()

  for (const id of nodeIdList) {
    inDegree.set(id, 0)
    outDegree.set(id, 0)
    adjacency.set(id, [])
  }

  for (const edge of lattice.edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
      outDegree.set(edge.source, (outDegree.get(edge.source) ?? 0) + 1)
      adjacency.get(edge.source)!.push(edge.target)
    }
  }

  const entryPoints = nodeIdList.filter((id) => (inDegree.get(id) ?? 0) === 0)
  const exitPoints = nodeIdList.filter((id) => (outDegree.get(id) ?? 0) === 0)
  const bottlenecks = nodeIdList.filter(
    (id) => (inDegree.get(id) ?? 0) > 1 && (outDegree.get(id) ?? 0) >= 1
  )
  const branches = nodeIdList.filter((id) => (outDegree.get(id) ?? 0) > 1)

  // Longest path via topological DFS
  const longestPathTo = new Map<string, string[]>()
  const visited = new Set<string>()

  function dfs(nodeId: string): string[] {
    if (longestPathTo.has(nodeId)) return longestPathTo.get(nodeId)!
    if (visited.has(nodeId)) return [nodeId] // cycle guard
    visited.add(nodeId)

    const neighbors = adjacency.get(nodeId) ?? []
    let best: string[] = []
    for (const next of neighbors) {
      const path = dfs(next)
      if (path.length > best.length) best = path
    }
    const result = [nodeId].concat(best)
    longestPathTo.set(nodeId, result)
    return result
  }

  let longestPath: string[] = []
  for (const entry of entryPoints) {
    const path = dfs(entry)
    if (path.length > longestPath.length) longestPath = path
  }
  // If no entry points found (circular), try all nodes
  if (longestPath.length === 0) {
    for (const id of nodeIdList) {
      const path = dfs(id)
      if (path.length > longestPath.length) longestPath = path
    }
  }

  return {
    node_count: lattice.nodes.length,
    edge_count: lattice.edges.length,
    bottlenecks,
    branches,
    entry_points: entryPoints,
    exit_points: exitPoints,
    longest_path: longestPath,
    depth: longestPath.length,
  }
}

// ============================================================================
// MERMAID DAG GENERATION
// ============================================================================

const NODE_SHAPES: Record<LatticeNodeType, [string, string]> = {
  scene: ["[", "]"],
  event: ["([", "])"],
  beat: ["[[", "]]"],
  insight: ["{", "}"],
  bottleneck: ["{{", "}}"],
  branch: [">", "]"],
  moment: ["(", ")"],
}

const EDGE_STYLES: Record<LatticeEdgeType, string> = {
  causality: "-->",
  temporal: "-.->",
  leads_to: "==>",
  echoes: "-.->"
}

export interface MermaidDagOptions {
  /** `TD` stacks levels top to bottom, `LR` left to right. Default `TD`. */
  direction?: "TD" | "LR"
}

/**
 * Left to right when the lattice is much wider than it is deep, so a wide level
 * of siblings becomes a column instead of a row the page has to shrink to fit.
 */
export function suggestDagDirection(lattice: StoryLattice, depth: number): "TD" | "LR" {
  return depth > 0 && lattice.nodes.length / depth > 3 ? "LR" : "TD"
}

/**
 * Generate a Mermaid flowchart string from a StoryLattice.
 */
export function generateMermaidDag(lattice: StoryLattice, options: MermaidDagOptions = {}): string {
  const lines: string[] = [`graph ${options.direction ?? "TD"}`]

  // Add nodes
  for (const node of lattice.nodes) {
    const [open, close] = NODE_SHAPES[node.type] ?? ["[", "]"]
    const label = node.label.replace(/"/g, "'")
    lines.push(`  ${node.id}${open}"${label}"${close}`)
  }

  lines.push("")

  // Add edges
  for (const edge of lattice.edges) {
    const arrow = EDGE_STYLES[edge.type] ?? "-->"
    const label = edge.label ? `|${edge.label.replace(/"/g, "'")}|` : ""
    lines.push(`  ${edge.source} ${arrow}${label} ${edge.target}`)
  }

  lines.push("")

  // Add direction-based styling
  const directionGroups = new Map<string, string[]>()
  for (const node of lattice.nodes) {
    if (node.direction) {
      if (!directionGroups.has(node.direction)) {
        directionGroups.set(node.direction, [])
      }
      directionGroups.get(node.direction)!.push(node.id)
    }
  }

  // Type-based styling
  const typeStyles: Record<string, string> = {
    bottleneck: "stroke-width:3px,stroke:#E74C3C",
    branch: "stroke-width:3px,stroke:#3498DB",
  }

  for (const node of lattice.nodes) {
    if (typeStyles[node.type]) {
      lines.push(`  style ${node.id} ${typeStyles[node.type]}`)
    }
    const palette = node.direction ? LATTICE_DIRECTION_PALETTE[node.direction] : undefined
    if (palette) {
      lines.push(`  style ${node.id} fill:${palette.fill},stroke:${palette.stroke},color:${LATTICE_NODE_TEXT}`)
    }
  }

  return lines.join("\n")
}
