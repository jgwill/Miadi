'use client'

import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react'
import '@xyflow/react/dist/style.css'

const nodes: Node[] = [
  { id: 'episode', position: { x: 250, y: 10 }, data: { label: 'Episode 120' }, style: { background: '#121826', color: '#fff', border: '1px solid #f6bd63', borderRadius: 14 } },
  { id: 'plot', position: { x: 20, y: 150 }, data: { label: 'Plot threads' }, style: { background: '#10251f', color: '#d8fff0', border: '1px solid #55d9a0', borderRadius: 14 } },
  { id: 'marks', position: { x: 250, y: 150 }, data: { label: 'Signed marks' }, style: { background: '#2a2113', color: '#fff2d2', border: '1px solid #f6bd63', borderRadius: 14 } },
  { id: 'jev', position: { x: 480, y: 150 }, data: { label: 'Jev evaluation' }, style: { background: '#241633', color: '#f2ddff', border: '1px solid #b979ff', borderRadius: 14 } },
  { id: 'future', position: { x: 250, y: 290 }, data: { label: 'Next inquiry' }, style: { background: '#12262a', color: '#ddfbff', border: '1px solid #67dbe3', borderRadius: 14 } },
]

const edges: Edge[] = [
  ['episode', 'plot', '#55d9a0'], ['episode', 'marks', '#f6bd63'], ['episode', 'jev', '#b979ff'],
  ['plot', 'future', '#55d9a0'], ['marks', 'future', '#f6bd63'], ['jev', 'future', '#b979ff'],
].map(([source, target, color], index) => ({ id: `e${index}`, source, target, animated: true, style: { stroke: color }, markerEnd: { type: MarkerType.ArrowClosed, color } }))

export function NarrativeMap() {
  return (
    <div className="h-[380px] overflow-hidden rounded-2xl border border-white/10 bg-black/20" aria-label="Interactive Episode 120 narrative map">
      <ReactFlow nodes={nodes} edges={edges} fitView nodesDraggable={false} nodesConnectable={false} elementsSelectable>
        <Background color="#324052" gap={24} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
