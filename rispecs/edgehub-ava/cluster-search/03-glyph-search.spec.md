# Glyph Search System Specification

**Version**: 1.0
**Component**: Glyph Search Panel
**Component File**: `GlyphSearchPanel`
**Framework**: RISE Phase 2 (Intent Refinement)

## Desired Outcome Definition

### What Users Want to Create

Users want to **create meaning through symbols** by:
- **Expressing concepts** using visual glyphs instead of text
- **Discovering semantic relationships** between glyph-tagged keys
- **Building search queries** through symbolic composition
- **Exploring system vocabulary** through available glyphs

### How Users Know They've Achieved This Outcome

- Selected glyphs clearly represent their intended concept
- Search reveals keys tagged with matching symbols
- Glyph combinations create refined semantic queries
- Visual feedback confirms selections and search execution
- Results demonstrate the system's symbolic categorization scheme

### What Makes This Outcome Valuable

- **Intuitive discovery** without knowing text-based key names
- **Language-agnostic** search through universal symbols
- **Conceptual navigation** beyond literal string matching
- **System vocabulary learning** through glyph exploration
- **Multi-dimensional search** through glyph combination

## Structural Tension Analysis

### Current Structural Reality

- User knows a concept but not exact key names
- System uses glyphs to tag keys semantically (personas, capabilities, modes)
- Glyphs represent meanings: 🧠 (strategic), 🎨 (creative), 🌸 (nurturing), etc.
- User wants to search by meaning rather than text
- Available glyphs are not immediately visible

### Desired Structural State

- User understands which glyphs represent which concepts
- Selected glyphs accurately express search intent
- Search query combines multiple glyphs meaningfully
- System responds with semantically relevant keys
- User builds vocabulary of symbolic search patterns

### How Tension Naturally Progresses Toward Desired State

The panel creates progression through:
1. **Progressive disclosure**: Expandable panel doesn't overwhelm initially
2. **Visual browsing**: Grid layout invites exploration
3. **Selection feedback**: Chosen glyphs appear in dedicated area
4. **Composition building**: Multiple glyphs combine into compound query
5. **Immediate execution**: CTRL+click provides instant results
6. **Learning reinforcement**: Successful searches teach glyph meanings

## Creative Advancement Scenarios

### Scenario: Learning System's Symbolic Vocabulary

**User Intent**: Understand how the system categorizes data using glyphs

**Current Structural Reality**: User is new to glyph-based categorization

**Natural Progression Steps**:
1. User sees "Glyph Search" panel header on cluster page
2. Clicks to expand panel (curiosity-driven)
3. Sees grid of 13 glyphs with visual clarity
4. Hovers/clicks brain glyph 🧠 (recognizable symbol)
5. Glyph appears in selection area with clear highlight
6. Types nothing in search box, clicks Search
7. Views cluster of all keys containing 🧠
8. Discovers: persona keys, capability keys, mode keys
9. Returns and tries combining 🧠 + 🎨
10. Discovers keys that blend strategic + creative concepts

**Achieved Outcome**: User learns the system's symbolic language through exploration, building vocabulary of glyph meanings and combination patterns

**Supporting Features**:
- Collapsible panel (non-intrusive until needed)
- Clear glyph grid with visual spacing
- Selection area showing chosen glyphs
- Combined text + glyph search support
- Result clustering reveals glyph semantics

### Scenario: Precise Concept Discovery via Glyph Composition

**User Intent**: Find capabilities that combine analytical and creative traits

**Current Structural Reality**: User understands glyph system basics

**Natural Progression Steps**:
1. User opens glyph panel directly
2. Clicks 🧠 (strategic thinking)
3. Sees it appear in selection area
4. Clicks 🎨 (creative expression)
5. Selection area now shows: 🧠 🎨
6. Search box updates to "🧠🎨"
7. User clicks Search
8. Cluster view shows capabilities tagged with both glyphs
9. Discovers "creative strategy" and "strategic design" capabilities

**Achieved Outcome**: User creates precise semantic query through glyph composition, discovering capabilities that blend multiple conceptual dimensions

**Supporting Features**:
- Multi-select glyph support
- Visual selection display
- Automatic search term building
- Glyph sequence preservation (order may matter)
- Deselection by clicking selected glyph

### Scenario: Rapid Exploration with Immediate Search

**User Intent**: Quickly try different glyph combinations to explore

**Current Structural Reality**: User is experimenting with glyph meanings

**Natural Progression Steps**:
1. User CTRL+clicks 🌸 (nurturing glyph)
2. System immediately navigates to /c/🌸
3. User sees nurturing-related keys
4. Returns via browser back button
5. CTRL+clicks 🔮 (mystical/intuitive)
6. Immediately sees mystical/intuitive keys
7. Builds understanding through rapid iteration

**Achieved Outcome**: User explores glyph vocabulary efficiently through instant feedback, creating mental map of symbolic categories without friction

**Supporting Features**:
- CTRL+click immediate search
- Fast navigation (no form submission delay)
- Browser history preserves exploration path
- Back button returns to previous view
- Visual tip communicates CTRL+click feature

## Supporting Structures

### Application Features Enabling Natural Progression

1. **Expandable Panel Design**
   - Collapsed by default (progressive disclosure)
   - Clear toggle button with chevron icon
   - "Glyph Search" label indicates purpose
   - Smooth expansion animation
   - Maintains state during use

2. **Glyph Grid Interface**
   - 13 available glyphs from GlyphMap
   - Responsive grid: 7/9/13 columns (mobile/tablet/desktop)
   - Large touch targets for mobile
   - Clear visual spacing between glyphs
   - Consistent size and alignment

3. **Selection Display Area**
   - Dedicated section shows chosen glyphs
   - Selected glyphs appear as colored badges
   - Click-to-remove interaction (with × symbol)
   - Clear all button for reset
   - Minimum height maintains layout stability
   - Helper text when empty guides usage

4. **Dual Search Mode Integration**
   - Glyph selection updates main search input
   - Text input also accepts manual glyph entry
   - Combined searches possible (text + glyphs)
   - Search button works for both modes

5. **Visual State Communication**
   - Selected glyphs highlighted in grid (blue background)
   - Border emphasis on selected glyphs
   - Hover states on all interactive elements
   - Clear button appears only when selections exist

6. **Interaction Modes**
   - **Standard click**: Add/remove from selection
   - **CTRL+click**: Immediate search (cumulative selection + instant execute)
   - **Type in box**: Manual entry of glyphs or text
   - **Click Search**: Execute composed query

### How Features Support Advancing Rather Than Oscillating Patterns

**Advancing**:
- Panel expansion reveals full capability (no trial-and-error)
- Glyph selection builds toward search execution
- CTRL+click enables rapid exploration without backtracking
- Selection area confirms progress toward query composition
- Results teach glyph meanings through successful discovery

**Not Oscillating**:
- No toggling between selection and execution modes
- No clearing and restarting required
- No ambiguity about what selected glyphs represent
- No hidden glyphs requiring navigation to find
- No modal dialogs interrupting flow

### Structural Relationships Ensuring Inevitable Movement Toward Desired Outcomes

1. **Visibility → Discovery**: Panel expansion reveals full vocabulary
2. **Selection → Composition**: Each click builds semantic query
3. **Composition → Execution**: Single action executes search
4. **Results → Understanding**: Clusters reveal glyph meanings
5. **Understanding → Refinement**: Knowledge enables better queries
6. **Tip → Efficiency**: CTRL+click hint accelerates exploration

## Technical Implementation Requirements

### Component Structure

**GlyphSearchPanel Component**:
\`\`\`typescript
Props:
  - className?: string (optional styling)

State:
  - isExpanded: boolean (panel visibility)
  - searchTerm: string (combined text + glyphs)
  - selectedGlyphs: string[] (chosen glyphs array)

Available Glyphs:
  ["🧠", "🌸", "🎵", "🌿", "🎨", "⚔️", "🛡️", "🔮", "🌊", "🦉", "💧", "🌀", "🔥"]
\`\`\`

### Interaction Handlers

**Glyph Click Handler**:
\`\`\`typescript
function handleGlyphClick(glyph: string, event: MouseEvent) {
  event.preventDefault()

  // CTRL+click mode: immediate search
  if (event.ctrlKey) {
    const newGlyphs = [...selectedGlyphs, glyph]
    setSelectedGlyphs(newGlyphs)
    handleSearch(newGlyphs.join("")) // Execute immediately
    return
  }

  // Standard mode: toggle selection
  setSelectedGlyphs(prev => {
    const isSelected = prev.includes(glyph)
    const newGlyphs = isSelected
      ? prev.filter(g => g !== glyph)  // Remove if already selected
      : [...prev, glyph]                // Add if not selected

    setSearchTerm(newGlyphs.join(""))   // Update search box
    return newGlyphs
  })
}
\`\`\`

**Search Execution**:
\`\`\`typescript
function handleSearch(term: string) {
  if (term.trim()) {
    router.push(`/c/${encodeURIComponent(term.trim())}`)
  }
}

function handleSubmit(e: FormEvent) {
  e.preventDefault()
  handleSearch(searchTerm)
}
\`\`\`

**Clear Selection**:
\`\`\`typescript
function clearSelection() {
  setSelectedGlyphs([])
  setSearchTerm("")
}
\`\`\`

### Visual Layout

**Panel Structure**:
\`\`\`
┌─ Panel Container ─────────────────────────────────┐
│ ┌─ Toggle Button ───────────────────────────────┐ │
│ │  Glyph Search                         ⌄ or ⌃  │ │
│ └───────────────────────────────────────────────┘ │
│                                                    │
│ [If Expanded:]                                     │
│ ┌─ Search Form ─────────────────────────────────┐ │
│ │  [🔍 Input: "🧠🎨"          ] [Search Button]  │ │
│ └───────────────────────────────────────────────┘ │
│                                                    │
│ ┌─ Selection Display ──────────────────────────┐ │
│ │  [🧠 ×] [🎨 ×] [Clear]                        │ │
│ │  Or: "Select glyphs below or type..."        │ │
│ └───────────────────────────────────────────────┘ │
│                                                    │
│ ┌─ Glyph Grid ─────────────────────────────────┐ │
│ │  🧠  🌸  🎵  🌿  🎨  ⚔️  🛡️                    │ │
│ │  🔮  🌊  🦉  💧  🌀  🔥                        │ │
│ └───────────────────────────────────────────────┘ │
│                                                    │
│ Tip: Hold CTRL and click a glyph to search        │
└────────────────────────────────────────────────────┘
\`\`\`

### Styling Requirements

**Panel Container**:
- White background (dark: gray-800)
- Rounded corners
- Subtle shadow
- Border (gray-200 / gray-700)

**Toggle Button**:
- Full width
- Padding for touch targets
- Hover state (gray-50 / gray-750)
- Flex layout (space-between for icon)

**Glyph Grid**:
- Responsive columns: 7 (sm), 9 (md), 13 (lg)
- Gap between items
- Each glyph button:
  - Equal size (square aspect)
  - Centered content
  - Large emoji text (text-xl)
  - Rounded corners
  - Background: white/gray-700
  - Hover: gray-100/gray-600
  - Selected: blue-100/blue-900 with blue border

**Selection Display**:
- Flex wrap layout
- Minimum height (prevents layout shift)
- Selected badges:
  - Blue background
  - White text
  - Rounded
  - × close button
- Clear button:
  - Gray background
  - Smaller text
  - Appears only when selections exist

### Responsive Behavior

**Mobile (< 640px)**:
- 7 columns in glyph grid
- Full-width layout
- Larger touch targets (min 44px)
- Stacked search button below input

**Tablet (640px - 1024px)**:
- 9 columns in glyph grid
- Inline search button
- Comfortable spacing

**Desktop (> 1024px)**:
- 13 columns in glyph grid (full width)
- Optimal click targets
- Enhanced hover states

### Dark Mode Support

All elements adapt to dark theme:
- Panel background and borders
- Toggle button hover
- Glyph button backgrounds
- Selection badge colors
- Input field styling
- Tip text color

## Data Flow

### Glyph Selection Flow

\`\`\`
User clicks 🧠 (not holding CTRL)
  ↓
handleGlyphClick(🧠, event)
  ↓
Check: event.ctrlKey? → false
  ↓
Check: selectedGlyphs.includes(🧠)? → false
  ↓
newGlyphs = [...selectedGlyphs, 🧠] = [🧠]
  ↓
setSelectedGlyphs([🧠])
  ↓
setSearchTerm("🧠")
  ↓
UI updates:
  - Selection area shows: [🧠 ×]
  - Glyph 🧠 highlighted in grid
  - Search input value: "🧠"
\`\`\`

### CTRL+Click Immediate Search Flow

\`\`\`
User CTRL+clicks 🎨
  ↓
handleGlyphClick(🎨, event)
  ↓
Check: event.ctrlKey? → true
  ↓
newGlyphs = [...selectedGlyphs, 🎨] = [🧠, 🎨]
  ↓
setSelectedGlyphs([🧠, 🎨])
  ↓
handleSearch("🧠🎨")
  ↓
router.push("/c/%F0%9F%A7%A0%F0%9F%8E%A8")
  ↓
Page navigates to cluster view
  ↓
Cluster view searches for keys containing "🧠🎨"
\`\`\`

### Clear Selection Flow

\`\`\`
User clicks Clear button
  ↓
clearSelection()
  ↓
setSelectedGlyphs([])
  ↓
setSearchTerm("")
  ↓
UI updates:
  - Selection area shows: "Select glyphs below..."
  - All glyphs unhighlighted in grid
  - Search input cleared
\`\`\`

## Integration Points

### Glyph Vocabulary Source

**GlyphMap Library** (`lib/glyph-map.ts`):
- Defines available glyphs
- Maps glyphs to personas, capabilities, modes
- Provides pattern matching for search
- Source of truth for glyph meanings

Example structure:
\`\`\`typescript
const GlyphMap = {
  "🧠": { name: "Strategic", type: "persona", ... },
  "🎨": { name: "Creative", type: "persona", ... },
  "🌸": { name: "Nurturing", type: "persona", ... },
  // ... etc
}
\`\`\`

### Search Integration

- Updates parent search input when glyphs selected
- Combines with text searches (user can type + select glyphs)
- Executes via same search handler as text input
- Navigates to standard cluster view (`/c/[term]`)

### Used In

- **Search Entry Page** (`/c`): Optional search enhancement
- **Cluster Results Page** (`/c/[term]`): Inline search refinement
- **Future**: Any page where semantic search is valuable

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes what users discover through symbolic search
- ✅ **Structural Dynamics**: Glyph combinations create meaningful queries naturally
- ✅ **Advancing Patterns**: Each selection builds toward search execution
- ✅ **Desired Outcomes**: Clear focus on semantic discovery through symbols
- ✅ **Natural Progression**: Visual exploration reveals glyph vocabulary organically

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between symbols and keys"
- ❌ No reactive approach: "Eliminates difficulty of text-based search"
- ❌ No force-based language: "Users must understand glyphs..."
- ❌ No oscillating patterns: No trial-and-error glyph experimentation required
- ❌ No hidden meanings: Grid shows all available glyphs upfront

## Success Validation

Users successfully use glyph search when:

1. **Discovery is intuitive**: First-time users expand panel and understand immediately
2. **Selection is fluid**: Multi-glyph queries compose naturally
3. **Learning is organic**: Successful searches teach glyph meanings
4. **Exploration is rapid**: CTRL+click enables quick vocabulary building
5. **Results are meaningful**: Glyph searches return semantically relevant keys

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Glyph descriptions on hover**: Tooltip shows glyph meaning
- **Recent glyph searches**: Remember frequently used combinations
- **Suggested combinations**: System proposes meaningful glyph pairs
- **Glyph categories**: Group glyphs by type (personas, capabilities, modes)
- **Custom glyph sets**: Users create personal glyph collections
- **Glyph legends**: Visual guide to glyph meanings

All enhancements must preserve the advancing pattern of visual exploration and immediate semantic discovery.

---

**Implementation Reference**: `/components/glyph-search-panel.tsx`
**Related Libraries**: `lib/glyph-map.ts`
**Framework Compliance**: RISE Phase 2 - Intent Refinement
**Specification Autonomy**: Codebase-agnostic, sufficient for independent implementation
