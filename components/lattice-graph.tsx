"use client"

import React, { useState, useMemo } from "react"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import type { StoryLattice, LatticeNode, LatticeAnalysis } from "@/types/lattice"
import { analyzeLattice, generateMermaidDag, suggestDagDirection } from "@/lib/lattice"

// ============================================================================
// Direction badge colors
// ============================================================================

const DIRECTION_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  east:  { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-800 dark:text-yellow-300", label: "East · Vision" },
  south: { bg: "bg-green-100 dark:bg-green-900/30",  text: "text-green-800 dark:text-green-300",  label: "South · Growth" },
  west:  { bg: "bg-blue-100 dark:bg-blue-900/30",    text: "text-blue-800 dark:text-blue-300",    label: "West · Reflection" },
  north: { bg: "bg-red-100 dark:bg-red-900/30",      text: "text-red-800 dark:text-red-300",      label: "North · Wisdom" },
}

const NODE_TYPE_LABELS: Record<string, string> = {
  scene: "🎬 Scene",
  event: "⚡ Event",
  beat: "🥁 Beat",
  insight: "💡 Insight",
  bottleneck: "🔴 Bottleneck",
  branch: "🔀 Branch",
  moment: "✨ Moment",
}

// ============================================================================
// Node Detail Panel
// ============================================================================

function NodeDetail({
  node,
  lattice,
  onSelect,
}: {
  node: LatticeNode
  lattice: StoryLattice
  onSelect: (id: string) => void
}) {
  const incomingEdges = lattice.edges.filter((e) => e.target === node.id)
  const outgoingEdges = lattice.edges.filter((e) => e.source === node.id)

  const dirStyle = node.direction ? DIRECTION_STYLES[node.direction] : null

  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg font-semibold dark:text-white">{node.label}</span>
        <span className="text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
          {NODE_TYPE_LABELS[node.type] ?? node.type}
        </span>
        {dirStyle && (
          <span className={`text-xs px-2 py-0.5 rounded ${dirStyle.bg} ${dirStyle.text}`}>
            {dirStyle.label}
          </span>
        )}
      </div>

      {node.description && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{node.description}</p>
      )}

      {node.emotional_weight !== undefined && (
        <div className="text-xs text-gray-500 dark:text-gray-500 mb-2">
          Emotional weight: <span className="font-mono">{node.emotional_weight.toFixed(2)}</span>
        </div>
      )}

      {node.structural_function && (
        <div className="text-xs text-gray-500 dark:text-gray-500 mb-2">
          Function: {node.structural_function}
        </div>
      )}

      {node.tags && node.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {node.tags.map((tag) => (
            <span key={tag} className="text-xs px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        {incomingEdges.length > 0 && (
          <div>
            <span className="font-medium text-gray-500 dark:text-gray-400">← Incoming</span>
            <ul className="mt-1 space-y-0.5">
              {incomingEdges.map((e) => {
                const src = lattice.nodes.find((n) => n.id === e.source)
                return (
                  <li key={e.id}>
                    <button onClick={() => onSelect(e.source)} className="text-left text-gray-600 dark:text-gray-400 hover:underline">
                      {src?.label ?? e.source}{" "}
                      <span className="text-gray-400">({e.label ? `${e.label}, ${e.type}` : e.type})</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {outgoingEdges.length > 0 && (
          <div>
            <span className="font-medium text-gray-500 dark:text-gray-400">→ Outgoing</span>
            <ul className="mt-1 space-y-0.5">
              {outgoingEdges.map((e) => {
                const tgt = lattice.nodes.find((n) => n.id === e.target)
                return (
                  <li key={e.id}>
                    <button onClick={() => onSelect(e.target)} className="text-left text-gray-600 dark:text-gray-400 hover:underline">
                      {tgt?.label ?? e.target}{" "}
                      <span className="text-gray-400">({e.label ? `${e.label}, ${e.type}` : e.type})</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================================
// Analysis Summary
// ============================================================================

function AnalysisSummary({ analysis }: { analysis: LatticeAnalysis }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
        <div className="text-2xl font-bold dark:text-white">{analysis.node_count}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">Nodes</div>
      </div>
      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
        <div className="text-2xl font-bold dark:text-white">{analysis.edge_count}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">Edges</div>
      </div>
      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
        <div className="text-2xl font-bold dark:text-white">{analysis.depth}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">Depth</div>
      </div>
      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
        <div className="text-2xl font-bold dark:text-white">{analysis.bottlenecks.length}</div>
        <div className="text-xs text-gray-500 dark:text-gray-400">Bottlenecks</div>
      </div>
    </div>
  )
}

// ============================================================================
// Structure — the analysis as named, selectable nodes
// ============================================================================

function StructurePanel({
  analysis,
  lattice,
  selectedNodeId,
  onSelect,
}: {
  analysis: LatticeAnalysis
  lattice: StoryLattice
  selectedNodeId: string | null
  onSelect: (id: string) => void
}) {
  const labelOf = (id: string) => lattice.nodes.find((n) => n.id === id)?.label ?? id
  const rows: [string, string[]][] = [
    ["Entry", analysis.entry_points],
    ["Bottlenecks", analysis.bottlenecks],
    ["Branches", analysis.branches],
    ["Exits", analysis.exit_points],
    ["Longest path", analysis.longest_path],
  ]

  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 space-y-2">
      <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400">Structure</h2>
      {rows
        .filter(([, ids]) => ids.length > 0)
        .map(([name, ids]) => (
          <div key={name} className="text-xs">
            <span className="font-medium text-gray-500 dark:text-gray-400">{name}</span>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {ids.map((id, i) => (
                <React.Fragment key={`${name}-${id}`}>
                  {name === "Longest path" && i > 0 && <span className="text-gray-400">→</span>}
                  <button
                    onClick={() => onSelect(id)}
                    className={`px-1.5 py-0.5 rounded ${
                      id === selectedNodeId
                        ? "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300"
                        : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600"
                    }`}
                  >
                    {labelOf(id)}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}

/** Escape a node id for a CSS attribute selector (CSS.escape is browser-only). */
function cssEscape(id: string): string {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, "\\$&")
}

/** Mermaid renders a flowchart node as `<g class="node" id="…-flowchart-<nodeId>-<n>">`. */
function nodeIdFromSvg(el: Element): string | null {
  const match = /flowchart-(.+)-\d+$/.exec(el.id)
  return match ? match[1] : null
}

// ============================================================================
// Main LatticeGraph Component
// ============================================================================

interface LatticeGraphProps {
  lattice: StoryLattice
}

export function LatticeGraph({ lattice }: LatticeGraphProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const analysis = useMemo(() => analyzeLattice(lattice), [lattice])
  const [direction, setDirection] = useState<"TD" | "LR">(() => suggestDagDirection(lattice, analysis.depth))
  const mermaidChart = useMemo(() => generateMermaidDag(lattice, { direction }), [lattice, direction])
  const selectedNode = lattice.nodes.find((n) => n.id === selectedNodeId) ?? null

  const selectNode = (id: string) => setSelectedNodeId(id)

  // Clicking a node in the DAG selects it; React events bubble through the
  // fullscreen dialog's portal, so this works there too.
  const handleDagClick = (event: React.MouseEvent) => {
    const g = (event.target as Element).closest("g.node")
    const id = g ? nodeIdFromSvg(g) : null
    if (id && lattice.nodes.some((n) => n.id === id)) setSelectedNodeId(id)
  }

  // Ring the selected node with a rule, not an inline style: it reaches the full
  // screen copy of the diagram too, and survives a re-render on a layout switch.
  const ringRule = selectedNodeId
    ? `g.node[id*="-flowchart-${cssEscape(selectedNodeId)}-"] { filter: drop-shadow(0 0 4px #ffd700) drop-shadow(0 0 2px #ffd700); }`
    : ""

  return (
    <div className="space-y-4">
      {/* Title + description */}
      <div>
        <h1 className="text-2xl font-bold dark:text-white">{lattice.title}</h1>
        {lattice.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{lattice.description}</p>
        )}
      </div>

      {/* Analysis summary */}
      <AnalysisSummary analysis={analysis} />

      {/* DAG visualization */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400">Narrative DAG</h2>
          <div className="flex rounded-md border border-gray-200 dark:border-gray-700 text-xs" role="group" aria-label="Layout direction">
            {(["TD", "LR"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                aria-pressed={direction === d}
                className={`px-2 py-1 first:rounded-l-md last:rounded-r-md ${
                  direction === d
                    ? "bg-gray-200 text-gray-900 dark:bg-gray-700 dark:text-white"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                }`}
              >
                {d === "TD" ? "Top-down" : "Left-right"}
              </button>
            ))}
          </div>
        </div>
        {ringRule && <style>{ringRule}</style>}
        <div onClick={handleDagClick} className="[&_g.node]:cursor-pointer">
          <MermaidRenderer chart={mermaidChart} title={lattice.title} maxHeight={720} />
        </div>
      </div>

      {/* Node list + detail */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Node list */}
        <div className="md:col-span-1 space-y-1">
          <h2 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Nodes</h2>
          {lattice.nodes.map((node) => (
            <button
              key={node.id}
              onClick={() => setSelectedNodeId(node.id === selectedNodeId ? null : node.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                node.id === selectedNodeId
                  ? "bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700"
                  : "bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              <span className="font-medium">{node.label}</span>
              <span className="ml-2 text-xs text-gray-400">{node.type}</span>
            </button>
          ))}
        </div>

        {/* Structure + detail panel, kept in view while the node list scrolls */}
        <div className="md:col-span-2 space-y-4 md:sticky md:top-20 md:self-start">
          <StructurePanel analysis={analysis} lattice={lattice} selectedNodeId={selectedNodeId} onSelect={selectNode} />
          {selectedNode ? (
            <NodeDetail node={selectedNode} lattice={lattice} onSelect={selectNode} />
          ) : (
            <div className="flex items-center justify-center h-32 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm text-gray-400 dark:text-gray-500">
              Select a node in the DAG or the list to view details
            </div>
          )}
        </div>
      </div>

      {/* Metadata */}
      {lattice.metadata && (
        <div className="text-xs text-gray-400 dark:text-gray-500 flex flex-wrap gap-4">
          {lattice.metadata.author && <span>Author: {lattice.metadata.author}</span>}
          {lattice.metadata.created_at && <span>Created: {lattice.metadata.created_at}</span>}
          {lattice.metadata.direction_alignment && (
            <span>Direction: {lattice.metadata.direction_alignment}</span>
          )}
        </div>
      )}
    </div>
  )
}
