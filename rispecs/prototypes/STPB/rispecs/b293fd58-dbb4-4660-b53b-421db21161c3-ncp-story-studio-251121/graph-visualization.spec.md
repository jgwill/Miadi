# Graph Visualization Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the interactive story relationship graph.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Visual understanding** of how story elements (beats, players, perspectives) relate to each other in a navigable network diagram.

### How They'll Know They've Achieved This

- They can see the story's structure at a glance
- Relationships between elements are visible as connections
- They can click nodes to navigate to specific elements
- Complex stories become comprehensible through visual representation

### What Makes This Valuable

Stories are networks of relationships. The graph makes invisible structural connections visible and explorable.

---

## Structural Tension Dynamics

### Current Reality
Story elements appear as isolated lists without visible connections.

### Desired Outcome
Every element's relationships to other elements are visible and navigable.

### Natural Progression
Overview (bird's eye) → Identify interesting node → Click → Detail view → Return to graph

---

## Component Architecture

### File Location
`components/Story/StoryGraph.tsx`

### Props
\`\`\`typescript
interface StoryGraphProps {
  narrative: Narrative;
  onBeatClick: (beatId: string) => void;
}
\`\`\`

---

## Graph Structure

### Nodes

| Node Type | Data Source | Visual |
|-----------|-------------|--------|
| Beat | `narrative.subtext.storybeats` | Circle with sequence number |
| Player | `narrative.subtext.players` | Square with user icon |
| Perspective | `narrative.subtext.perspectives` | Diamond with POV label |
| Storypoint | `narrative.subtext.storypoints` | Hexagon with abbreviation |

### Edges (Connections)

| Connection | Source | Target | Meaning |
|------------|--------|--------|---------|
| Beat → Perspective | `beat.perspectives[].perspective_id` | Perspective node | Beat belongs to throughline |
| Player → Perspective | `player.perspectives[].perspective_id` | Perspective node | Player represents perspective |
| Storypoint → Perspective | `storypoint.perspectives[].perspective_id` | Perspective node | Point belongs to throughline |
| Beat → Beat (sequence) | Beat n | Beat n+1 | Temporal progression |

---

## Layout Algorithm

### Force-Directed Layout

The graph uses a force-directed layout where:
- Nodes repel each other (prevents overlap)
- Edges act as springs (pulls connected nodes together)
- Center gravity (keeps graph centered)

### Layout Parameters
\`\`\`typescript
{
  repulsion: 150,       // Node repulsion force
  springLength: 100,    // Ideal edge length
  springStrength: 0.05, // Edge spring force
  gravity: 0.1          // Center pull
}
\`\`\`

### Initial Positioning
- Perspectives: Cardinal positions (top, bottom, left, right)
- Beats: Arranged in temporal sequence
- Players: Near their linked perspectives
- Storypoints: Clustered by appreciation type

---

## Visual Design

### Node Styling

#### Beat Nodes
\`\`\`css
/* Base */
w-10 h-10 rounded-full bg-slate-800 border-2 border-slate-600
flex items-center justify-center text-sm font-bold text-white

/* Hover */
border-indigo-500 bg-indigo-900/50

/* Color by Sequence */
signpost-1: border-l-indigo-500
signpost-2: border-l-purple-500
signpost-3: border-l-pink-500
signpost-4: border-l-amber-500
\`\`\`

#### Player Nodes
\`\`\`css
w-10 h-10 rounded-lg bg-slate-800 border-2 border-slate-600
flex items-center justify-center
/* Icon: Users (slate-400) */
\`\`\`

#### Perspective Nodes
\`\`\`css
w-12 h-12 rounded-lg rotate-45 bg-slate-800 border-2 border-slate-600

/* POV Colors */
i: border-indigo-500
you: border-purple-500
we: border-pink-500
they: border-amber-500
\`\`\`

#### Storypoint Nodes
\`\`\`css
w-8 h-8 rounded bg-slate-900 border border-slate-700
text-[10px] font-mono uppercase
\`\`\`

### Edge Styling
\`\`\`css
stroke: slate-700
stroke-width: 1
stroke-opacity: 0.5

/* Hover highlight */
stroke: indigo-500
stroke-opacity: 1
\`\`\`

---

## Interaction Behaviors

### Pan and Zoom
- Mouse drag: Pan the view
- Mouse wheel: Zoom in/out
- Touch: Pinch to zoom, drag to pan

### Node Interactions

#### Hover
- Highlight node
- Show tooltip with name/summary
- Highlight connected edges

#### Click
- Beat nodes: `onBeatClick(beatId)` → navigates to Storybeats view
- Player nodes: Could navigate to Players view
- Perspective nodes: Could navigate to Perspectives view

### Selection (optional)
- Click to select
- Shift+click for multi-select
- Selected nodes highlighted

---

## Data Transformation

### Building Graph Data
\`\`\`typescript
const buildGraphData = (narrative: Narrative) => {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  
  // Add perspective nodes
  narrative.subtext.perspectives.forEach(p => {
    nodes.push({
      id: p.id,
      type: 'perspective',
      label: p.summary || p.pov,
      data: p
    });
  });
  
  // Add beat nodes
  narrative.subtext.storybeats.forEach((beat, idx) => {
    nodes.push({
      id: beat.id,
      type: 'beat',
      label: beat.sequence.toString(),
      data: beat
    });
    
    // Connect to perspective
    beat.perspectives?.forEach(link => {
      edges.push({
        source: beat.id,
        target: link.perspective_id,
        type: 'belongs-to'
      });
    });
    
    // Connect to next beat
    if (idx < narrative.subtext.storybeats.length - 1) {
      edges.push({
        source: beat.id,
        target: narrative.subtext.storybeats[idx + 1].id,
        type: 'sequence'
      });
    }
  });
  
  // Add player nodes
  narrative.subtext.players.forEach(player => {
    nodes.push({
      id: player.id,
      type: 'player',
      label: player.name,
      data: player
    });
    
    player.perspectives?.forEach(link => {
      edges.push({
        source: player.id,
        target: link.perspective_id,
        type: 'represents'
      });
    });
  });
  
  return { nodes, edges };
};
\`\`\`

### Types
\`\`\`typescript
interface GraphNode {
  id: string;
  type: 'beat' | 'player' | 'perspective' | 'storypoint';
  label: string;
  data: StoryBeat | Player | Perspective | StoryPoint;
  x?: number;
  y?: number;
}

interface GraphEdge {
  source: string;
  target: string;
  type: 'belongs-to' | 'sequence' | 'represents';
}
\`\`\`

---

## Rendering Approach

### Option 1: SVG (Recommended for simplicity)
\`\`\`tsx
<svg className="w-full h-full">
  {/* Edges */}
  {edges.map(edge => (
    <line 
      key={`${edge.source}-${edge.target}`}
      x1={getNode(edge.source).x}
      y1={getNode(edge.source).y}
      x2={getNode(edge.target).x}
      y2={getNode(edge.target).y}
      className="stroke-slate-700"
    />
  ))}
  
  {/* Nodes */}
  {nodes.map(node => (
    <g 
      key={node.id}
      transform={`translate(${node.x}, ${node.y})`}
      onClick={() => handleNodeClick(node)}
    >
      <NodeComponent node={node} />
    </g>
  ))}
</svg>
\`\`\`

### Option 2: Canvas (for large graphs)
Use for performance with 100+ nodes.

### Option 3: React Flow / D3
Third-party libraries for advanced features.

---

## Container Behavior

### Full-Height Container
\`\`\`css
/* No overflow scrolling - graph handles its own viewport */
flex-1 overflow-hidden
\`\`\`

### Viewport Controls
- Reset zoom button
- Fit-to-screen button
- Mini-map (optional)

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to understand how beats connect across perspectives.

**Current Reality**: They see beats as a linear timeline.

**Natural Progression**:
1. User navigates to Graph view
2. Sees beats clustered around perspective diamonds
3. Notices one perspective has fewer connected beats
4. Clicks on an interesting beat node
5. View switches to Storybeats with that beat focused
6. User sees the beat in context
7. Returns to graph (back button or tab click)

**Resolution**: Spatial understanding of story structure achieved.

**Supporting Features**: Force layout, perspective clustering, click navigation

---

## Performance Considerations

- Limit initial node count if > 100
- Use virtualization for large graphs
- Debounce layout calculations
- Cache computed positions

---

## Accessibility

- Keyboard navigation between nodes
- Screen reader descriptions for nodes
- High contrast mode
- Focus indicators

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the graph visualization adequately?**

This spec provides:
1. Node and edge data structures
2. Visual design for each node type
3. Interaction behaviors
4. Data transformation logic
5. Rendering approach options

The graph succeeds when users **see structure they couldn't see before** and can navigate through it intuitively.

---

## Related Specifications

- [story-studio.spec.md](./story-studio.spec.md) - Parent container
- [story-views.spec.md](./story-views.spec.md) - Navigation targets
- [ncp-schema.spec.md](./ncp-schema.spec.md) - Data structures
