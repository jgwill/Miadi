# Cluster Visualization Specification

**Version**: 1.0
**Component**: Cluster Search Results Page
**Route**: `/c/[term]`
**Framework**: RISE Phase 2 (Intent Refinement)

## Desired Outcome Definition

### What Users Want to Create

Users want to **create visual understanding** of key relationships by:
- **Seeing patterns** in how keys are named and organized
- **Recognizing semantic groupings** through visual clustering
- **Discovering connections** between related keys
- **Building mental models** of data structure

### How Users Know They've Achieved This Outcome

- Key patterns become visually obvious through layout
- Related keys cluster together spatially
- Search term is highlighted, showing context within each key
- User can identify key categories at a glance
- Navigation paths to related data become clear

### What Makes This Outcome Valuable

- **Instant comprehension** of data organization
- **Pattern discovery** without reading every key
- **Efficient navigation** to specific keys or categories
- **Confidence** in understanding system structure
- **Serendipitous discovery** of unexpected related keys

## Structural Tension Analysis

### Current Structural Reality

- User searched for a term
- System has retrieved matching keys from Redis
- Keys are flat strings with embedded structure (prefixes, separators)
- Relationships exist implicitly in naming conventions
- User needs to extract meaning from string patterns

### Desired Structural State

- Key relationships are visually obvious
- Semantic groups are spatially organized
- Search term context is highlighted in each key
- User understands the "landscape" of matching keys
- Natural pathways to deeper exploration are visible

### How Tension Naturally Progresses Toward Desired State

The visualization transforms flat strings into structured visual space through:
1. **Prefix/suffix splitting** around the search term (creates focal point)
2. **Semantic grouping** by common prefixes (reveals categories)
3. **Visual connectors** showing term position in each key
4. **Color coding** by key type (redstones, lattices, etc.)
5. **Spatial organization** that mirrors logical structure

This structural arrangement allows relationships to emerge naturally, enabling users to recognize patterns rather than deduce them.

## Creative Advancement Scenarios

### Scenario: Discovering Configuration Hierarchy

**User Intent**: Understand all configuration options for a feature

**Current Structural Reality**: User has searched for "config" and sees 50+ matching keys

**Natural Progression Steps**:
1. Page loads showing "Key Cluster: config" as heading
2. Search term "config" appears as central focal point
3. Keys are split around "config" showing prefix/suffix structure
4. Visual grouping reveals categories: `database:config`, `api:config`, `cache:config`
5. User recognizes three configuration domains
6. Color coding shows which are redstones (mutable) vs. lattices (structured)
7. User identifies desired subcategory visually
8. Clicks specific key to navigate deeper

**Achieved Outcome**: User creates complete mental map of configuration landscape, understanding both structure and access patterns

**Supporting Features**:
- Prefix/suffix splitting around search term
- Semantic grouping by common prefixes
- Color-coded key types
- Visual connectors showing term position
- Clickable navigation to key details

### Scenario: Exploring Glyph-Tagged Persona Keys

**User Intent**: See all keys related to a specific persona (represented by glyph)

**Current Structural Reality**: User searched for "🎨" (creative persona glyph)

**Natural Progression Steps**:
1. Cluster view shows all keys containing 🎨
2. Prefixes reveal key purposes: `persona:🎨`, `mode:🎨`, `capability:🎨`
3. Grouping shows structural relationship between persona, modes, and capabilities
4. User recognizes that one persona has multiple modes and capabilities
5. Suffixes show specific instances: `:default`, `:enhanced`, `:specialized`
6. Visual layout communicates the persona's configuration architecture

**Achieved Outcome**: User understands how persona data is structured across multiple key types, creating comprehensive view of persona implementation

**Supporting Features**:
- Unicode glyph support in search and display
- Grouping reveals multi-key structures
- Suffix variations show configuration options
- Visual hierarchy communicates relationships

### Scenario: Refining Search Through Visual Patterns

**User Intent**: Find more specific keys after initial broad search

**Current Structural Reality**: User searched "user" and sees 100+ keys

**Natural Progression Steps**:
1. Cluster view shows massive result set
2. Grouping reveals major categories: `user:profile`, `user:settings`, `user:permissions`
3. User notices `user:settings` group has many entries
4. Uses inline search box to refine search
5. Types "user:settings:theme"
6. View updates, navigating to narrower cluster
7. Now sees only theme-related setting keys

**Achieved Outcome**: User progressively refines discovery through visual feedback, moving from broad exploration to specific target

**Supporting Features**:
- Inline search refinement
- Persistent search box on results page
- Real-time navigation to refined cluster
- Visual grouping that suggests refinement terms

## Supporting Structures

### Application Features Enabling Natural Progression

1. **Term-Centered Layout**
   - Search term displayed prominently as visual anchor
   - Sticky positioning keeps context visible during scroll
   - Large, clear typography establishes hierarchy

2. **Prefix/Suffix Decomposition**
   - Keys split around search term
   - Prefix shown left-aligned (context before term)
   - Suffix shown right-aligned (context after term)
   - Visual connector (line) shows term position
   - Compact prefix rendering reduces visual noise

3. **Semantic Grouping**
   - Keys grouped by first prefix segment (e.g., "redstones:", "lattices:")
   - Group headers label each category
   - Groups separated visually with spacing and borders
   - Alphabetical sorting within groups

4. **Type-Based Color Coding**
   - Redstones: Red background/border (indicates mutable narrative data)
   - Lattices: Blue background/border (indicates structured collections)
   - Forge keys: Purple (indicates creation/composition)
   - Current keys: Green (indicates active state)
   - Generic keys: Gray (default)

5. **Interactive Key Actions**
   - **Copy button**: Copy full key to clipboard (checkmark feedback)
   - **View button**: Open content overlay for inspection
   - **Click navigation**: Navigate to specialized view (redstones/lattices)

6. **Zoom Controls**
   - Zoom in/out for dense clusters
   - Percentage display shows current zoom level
   - Smooth scaling transitions
   - Disabled states at zoom limits (50%-200%)

7. **Search Refinement**
   - Inline search box maintains exploration context
   - Clear button (X) resets search
   - Submit navigates to new cluster view
   - URL updates preserve search history

8. **Result Count Feedback**
   - Footer shows count: "X keys found"
   - Provides scale awareness
   - Updates with filtering/grouping

### How Features Support Advancing Rather Than Oscillating Patterns

**Advancing**:
- Visual grouping reveals next exploration targets
- Color coding communicates key capabilities immediately
- Inline search enables progressive refinement without backing out
- Actions (copy, view, navigate) move exploration forward
- Zoom adapts view to user's current comprehension needs

**Not Oscillating**:
- No need to return to search page to refine
- No trial-and-error clicking to understand key types
- No toggling between views to compare keys
- No manual organization required
- No memorization needed—visual encoding persists

### Structural Relationships Ensuring Inevitable Movement Toward Desired Outcomes

1. **Pattern → Recognition**: Grouping makes categories self-evident
2. **Color → Capability**: Type encoding communicates functionality
3. **Position → Context**: Prefix/suffix split shows semantic structure
4. **Action → Exploration**: Each interaction reveals more detail
5. **Refinement → Precision**: Search narrows focus without losing context
6. **Count → Scale**: Feedback orients user to cluster size

## Technical Implementation Requirements

### Data Processing

**Server-Side (Initial Load)**:
- Fetch keys matching pattern from Redis: `*${term}*`
- Sort keys alphabetically
- Return as JSON array to page
- Handle errors gracefully with fallback UI

**Client-Side (Rendering)**:
- Process keys to extract prefix/suffix around search term
- Group keys by first prefix segment (before first `:`)
- Sort groups and keys within groups
- Apply type detection for color coding
- Render hierarchical structure

### Key Processing Algorithm

\`\`\`
For each key:
  1. Convert to lowercase for case-insensitive matching
  2. Find index of search term within key
  3. Extract prefix: key.substring(0, termIndex)
  4. Extract suffix: key.substring(termIndex + term.length)
  5. Identify group: prefix.split(':')[0]
  6. Determine type: analyze prefix patterns
  7. Store as KeyPart object: { prefix, suffix, fullKey, group, type }

Grouping:
  1. Reduce KeyPart array into grouped object
  2. Group by first prefix segment
  3. Sort groups alphabetically
  4. Sort keys within groups by prefix then suffix
\`\`\`

### Visual Layout Structure

**Container Hierarchy**:
\`\`\`
Main Container
  ├─ Header (term heading)
  ├─ Glyph Search Panel (collapsible)
  ├─ Search Refinement Form
  ├─ Zoom Controls
  ├─ Cluster Visualization Container
  │   ├─ Scaled Content Wrapper (zoom transform)
  │   │   ├─ Central Term Display (sticky)
  │   │   └─ Groups Container
  │   │       └─ For each group:
  │   │           ├─ Group Header
  │   │           └─ Keys Grid (3 columns: prefix | connector | suffix)
  │   │               └─ For each key:
  │   │                   ├─ Prefix Cell (right-aligned)
  │   │                   ├─ Connector Cell (visual line)
  │   │                   └─ Suffix Cell (left-aligned, interactive)
  └─ Result Count Footer
\`\`\`

### Interaction Handlers

**Key Navigation**:
\`\`\`
If key starts with "redstones:":
  Extract ID after prefix
  Navigate to /redstones/[id]

If key starts with "lattices:" or "lattice:":
  Extract ID after prefix
  Navigate to /lattices/[id]

Otherwise:
  No navigation (click does nothing)
\`\`\`

**Content Viewing**:
\`\`\`
onClick View button:
  1. Stop event propagation
  2. Set viewingKey state to fullKey
  3. Render KeyContentOverlay component
  4. Overlay fetches content via API
  5. Display in modal with close button
\`\`\`

**Copy to Clipboard**:
\`\`\`
onClick Copy button:
  1. Stop event propagation
  2. Call navigator.clipboard.writeText(fullKey)
  3. Set copiedKey state to fullKey
  4. Show checkmark icon
  5. After 2s timeout, clear copiedKey state
  6. Icon returns to copy symbol
\`\`\`

### Type Detection Logic

\`\`\`typescript
function getKeyType(key: string): KeyType {
  if (key.startsWith("redstones:")) return "redstone"
  if (key.startsWith("lattices:") || key.startsWith("lattice:")) return "lattice"
  if (key.startsWith("Forge:")) return "forge"
  if (key.startsWith("Current:")) return "current"
  return "generic"
}

function getKeyTypeClass(type: KeyType): string {
  switch(type) {
    case "redstone": return "bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800/50 hover:bg-red-200 dark:hover:bg-red-800/50"
    case "lattice": return "bg-blue-100 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50 hover:bg-blue-200 dark:hover:bg-blue-800/50"
    case "forge": return "bg-purple-100 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800/50 hover:bg-purple-200 dark:hover:bg-purple-800/50"
    case "current": return "bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800/50 hover:bg-green-200 dark:hover:bg-green-800/50"
    default: return "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700"
  }
}
\`\`\`

### Responsive Design

**Mobile (< 640px)**:
- Full-width layout
- Reduced padding
- Larger touch targets for buttons
- Simplified prefix display (truncate long prefixes)
- Zoom controls always visible

**Tablet (640px - 1024px)**:
- Constrained max-width
- Comfortable spacing
- Multi-column grid for glyphs
- Balanced prefix/suffix columns

**Desktop (> 1024px)**:
- Maximum width: 1280px
- Centered layout
- Optimal reading width
- Hover states emphasized

### Performance Considerations

**Large Result Sets (100+ keys)**:
- Virtual scrolling (optional enhancement)
- Progressive grouping
- Zoom out hint for overview
- Result count warning for very large sets

**Real-time Updates**:
- Client-side filtering for refinement
- No server round-trip for zoom
- Optimistic UI updates for actions

## Data Flow

### Page Load → Visualization

\`\`\`
User navigates to /c/[term]
  ↓
Server component (page.tsx) executes
  ↓
Extract term from URL params: decodeURIComponent(term)
  ↓
Connect to Redis using Upstash client
  ↓
Execute: redis.keys(`*${term}*`)
  ↓
Sort keys alphabetically
  ↓
Pass term + keys to AdvancedClusterView component
  ↓
Component processes keys client-side:
  - Split into prefix/suffix
  - Group by prefix segment
  - Detect types
  - Render visual hierarchy
  ↓
User sees clustered visualization
\`\`\`

### Search Refinement Flow

\`\`\`
User types new term in search box
  ↓
State updates: searchTerm = newValue
  ↓
User submits form
  ↓
Prevent default form submission
  ↓
Navigate to: /c/[newTerm]
  ↓
Page reloads with new term
  ↓
New cluster visualization renders
\`\`\`

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes what users discover through visualization
- ✅ **Structural Dynamics**: Visual patterns emerge from data structure naturally
- ✅ **Advancing Patterns**: Each interaction reveals deeper understanding
- ✅ **Desired Outcomes**: Clear focus on pattern recognition and mental model creation
- ✅ **Natural Progression**: Visual layout guides exploration intuitively

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between search and results"
- ❌ No reactive approach: "Eliminates confusion about key organization"
- ❌ No force-based language: "Users must examine keys to find..."
- ❌ No oscillating patterns: No back-and-forth between views required
- ❌ No traditional table layouts: Visual clustering instead

## Integration Points

### Inbound Navigation

- **Search Entry Page** (`/c`): Primary source of searches
- **Direct URLs**: Bookmarkable cluster views
- **Related Pages**: Links from redstones/lattices to specific clusters

### Outbound Navigation

- **Redstone Detail** (`/redstones/[id]`): Navigate to mutable narrative data
- **Lattice Detail** (`/lattices/[id]`): Navigate to structured collections
- **Refined Searches** (`/c/[refined-term]`): Progressive search narrowing

### Component Dependencies

- **AdvancedClusterView**: Main visualization component
- **GlyphSearchPanel**: Inline glyph search for refinement
- **KeyContentOverlay**: Modal for viewing key contents
- **Redis Client**: Upstash Redis for key retrieval

## Success Validation

Users successfully use this visualization when:

1. **Pattern recognition is instant**: "Oh, I see—there are three types of config keys"
2. **Navigation is intuitive**: Clicking redstone keys feels natural
3. **Refinement is fluid**: Narrowing search happens without friction
4. **Discovery is serendipitous**: "I didn't know these related keys existed!"
5. **Understanding is cumulative**: Each cluster view builds system knowledge

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Hierarchical depth visualization**: Show multi-level prefix hierarchies
- **Graph view**: Network diagram of key relationships
- **Filtering controls**: Show/hide key types dynamically
- **Comparison mode**: Side-by-side cluster comparison
- **Export options**: Save cluster view as image or data
- **Annotations**: Add notes to frequently accessed clusters

All enhancements must preserve the advancing pattern of immediate visual comprehension and natural exploration flow.

---

**Implementation Reference**: `/app/c/[term]/page.tsx`, `/components/advanced-cluster-view.tsx`
**Related Components**: `GlyphSearchPanel`, `KeyContentOverlay`
**Framework Compliance**: RISE Phase 2 - Intent Refinement
**Specification Autonomy**: Codebase-agnostic, sufficient for independent implementation
