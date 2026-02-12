# Subkey Navigation Component - RISE Specification

**Version**: 1.0
**Document ID**: subkey-navigation-spec-v1.0
**Last Updated**: 2025-11-18
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)

## Overview

The Subkey Navigation Component enables users to **create spatial understanding** of hierarchical content through **visual position indicators** and **interactive navigation controls**, transforming flat key structures into explorable hierarchical landscapes where movement and orientation emerge naturally.

## Core Creative Intent

### What Users Create Through This Component

Users create **navigational awareness** and **structural comprehension** by:
- **Understanding position** within content sequences (X of Y indicators)
- **Navigating sequentially** through previous/next buttons
- **Climbing hierarchies** via parent navigation
- **Discovering siblings** through visual subkey grids
- **Flowing through content** via touch swipe gestures
- **Exploring relationships** through clickable subkey buttons

### Structural Tension Dynamics

**Current Reality**: User views individual content item with no visibility into its position within a hierarchy, related siblings, or parent structure.

**Desired Outcome**: User immediately understands where they are in the content hierarchy, sees all related items at the same level, and can navigate fluidly to previous/next items, parent levels, or any sibling.

**Natural Resolution**: The component visualizes hierarchical relationships through position indicators, button states, and interactive grids—enabling users to orient themselves and move deliberately through content structures without losing their place.

## Desired Outcome Definition

### For Sequential Reading

- **Know current position** through "X of Y" display
- **Navigate forward/backward** using Previous/Next buttons
- **See button states** (enabled/disabled) indicating boundaries
- **Swipe naturally** on mobile devices (left=next, right=previous)
- **Maintain reading flow** without interrupting immersion

### For Hierarchical Exploration

- **Navigate to parent** via up arrow button
- **See all siblings** in visual grid layout
- **Identify current page** through visual highlighting
- **Click any sibling** for immediate navigation
- **Understand structure** through spatial organization

### For Multi-System Consistency

- **Reuse component** across RedStones and Lattices systems
- **Adapt labeling** based on keyType prop ("RedStone" vs "Lattice")
- **Maintain behavior** regardless of content type
- **Support different prefixes** (redstones:, lattices:, lattice:)

## Creative Advancement Scenarios

### Scenario: Reading Through a Story Sequence

**User Intent**: Read a multi-chapter story from beginning to end

**Current Structural Reality**: User is viewing chapter 2 of a 5-chapter story

**Natural Progression Steps**:
1. SubkeyNavigator component renders above content
2. Component displays: "3 / 5" (chapter 2 is 3rd in sorted list)
3. Previous button is enabled (chapters before this one exist)
4. Next button is enabled (chapters after this one exist)
5. User clicks Next button
6. Component calls `navigateNext()` function
7. Function extracts next subkey from array
8. Function routes to: `/redstones/story.chapter3`
9. Next page loads
10. Navigator updates to "4 / 5"
11. User continues clicking Next
12. Reaches final chapter: "5 / 5"
13. Next button becomes disabled (visual feedback: opacity-50)
14. User knows they've reached the end

**Achieved Outcome**: User experiences continuous sequential reading with clear position awareness, knowing exactly where they are in the story and when they've finished

**Supporting Features**:
- Automatic position calculation from subkey array
- Button state management (disabled at boundaries)
- Router integration for navigation
- Visual feedback for button states

### Scenario: Mobile Reading with Touch Gestures

**User Intent**: Read story on mobile device using natural swipe gestures

**Current Structural Reality**: User is on mobile device viewing chapter 1

**Natural Progression Steps**:
1. User places finger on screen and swipes left
2. Touch start event captures initial X coordinate: `touchStartX = 150`
3. Touch move event tracks movement: `touchEndX = 90`
4. Touch end event calculates difference: `150 - 90 = 60px`
5. Difference exceeds minimum swipe distance (50px)
6. Swipe left detected → calls `navigateNext()`
7. User navigates to chapter 2
8. User swipes right to go back
9. Touch events: `startX = 100`, `endX = 160`, difference = `-60px`
10. Negative difference exceeds threshold → calls `navigatePrevious()`
11. User returns to chapter 1
12. Short swipes (<50px) are ignored (prevents accidental navigation)

**Achieved Outcome**: User navigates fluidly through content using natural touch gestures mirroring physical page-turning, creating immersive mobile reading experience

**Supporting Features**:
- Touch event listeners (start, move, end)
- Swipe distance calculation
- Minimum threshold (50px) prevents accidents
- Direction detection (positive=next, negative=previous)

### Scenario: Exploring Documentation Hierarchy

**User Intent**: Navigate through nested API documentation structure

**Current Structural Reality**: User is at `docs.api.authentication` and wants to explore other API topics

**Natural Progression Steps**:
1. SubkeyNavigator displays parent button (up arrow)
2. Component shows subkey grid with all siblings:
   - `docs.api.authentication` (highlighted, current page)
   - `docs.api.endpoints`
   - `docs.api.errors`
   - `docs.api.rate-limits`
3. User clicks parent button (up arrow)
4. Component calls `navigateToParent()` function
5. Function extracts parent key: "redstones:docs.api"
6. Function routes to `/redstones/docs.api`
7. Parent page loads showing API overview
8. Navigator now shows children: authentication, endpoints, errors, rate-limits
9. User clicks `docs.api.endpoints` button in grid
10. Component calls `navigateToKey("redstones:docs.api.endpoints")`
11. Navigates to endpoints documentation
12. Parent button still visible for returning to API level

**Achieved Outcome**: User creates mental map of documentation hierarchy through visual exploration, understanding parent-child relationships without needing external structure diagrams

**Supporting Features**:
- Parent key extraction from dot notation
- Parent button visibility (only if parent exists)
- Subkey grid with all siblings
- Current page highlighting (blue background)
- Click handlers for each subkey button

### Scenario: Using Component for Lattices (Multi-System Support)

**User Intent**: Navigate through lattice data structures

**Current Structural Reality**: Component is used on `/lattices/config.servers` page

**Natural Progression Steps**:
1. Page passes props to SubkeyNavigator:
   - `keyType="lattice"` (instead of "redstone")
   - `currentKey="lattices:config.servers"`
   - Subkeys with "lattices:" prefix
2. Component detects keyType="lattice"
3. Label displays: "Lattice Navigation" (instead of "RedStone Navigation")
4. navigateToKey function detects "lattices:" prefix
5. Routes to `/lattices/...` (instead of `/redstones/...`)
6. All other behavior identical (buttons, gestures, grid)
7. Component seamlessly supports different content type

**Achieved Outcome**: Component serves multiple content systems without code duplication, maintaining consistent navigation UX across RedStones and Lattices

**Supporting Features**:
- keyType prop for labeling adaptation
- Prefix detection for routing logic
- Conditional path construction
- Shared component architecture

## Technical Implementation Requirements

### Component Architecture

**Type**: Next.js Client Component ("use client")

**Location**: `/components/subkey-navigator.tsx`

**Purpose**: Shared navigation component for hierarchical content

### Props Interface

\`\`\`typescript
interface SubkeyNavigatorProps {
  subkeys: SubkeyInfo[]     // Array of sibling keys
  currentKey: string         // Full key with prefix (e.g., "redstones:story.chapter1")
  parentKey: string | null   // Parent key or null if top-level
  keyType: "redstone" | "lattice"  // Content type for labeling/routing
}

interface SubkeyInfo {
  key: string          // Full key with prefix
  displayKey: string   // Clean key without prefix
  isActive: boolean    // Currently unused (always false)
}
\`\`\`

### State Management

**React State**:
\`\`\`typescript
const [touchStartX, setTouchStartX] = useState<number | null>(null)
const [touchEndX, setTouchEndX] = useState<number | null>(null)
const [currentIndex, setCurrentIndex] = useState<number>(0)
\`\`\`

**State Purpose**:
- `touchStartX/touchEndX`: Track swipe gesture coordinates
- `currentIndex`: Current position in subkeys array

**Index Calculation**:
\`\`\`typescript
useEffect(() => {
  const index = subkeys.findIndex((subkey) => subkey.key === currentKey)
  if (index !== -1) {
    setCurrentIndex(index)
  }
}, [subkeys, currentKey])
\`\`\`

### Navigation Functions

#### navigateToKey(key: string)

**Purpose**: Route to any key with prefix-aware path construction

**Logic**:
1. Extract navigable part (remove prefix)
2. Detect prefix type:
   - "redstones:" → `/redstones/${key}`
   - "lattices:" → `/lattices/${key}`
   - "lattice:" → `/lattice/${key}`
3. URL encode key (handle special characters)
4. Call `router.push(path)`

**Example**:
\`\`\`typescript
const navigateToKey = (key: string) => {
  let navigateKey = key
  if (key.startsWith("redstones:")) {
    navigateKey = key.substring("redstones:".length)
    router.push(`/redstones/${encodeURIComponent(navigateKey)}`)
  } else if (key.startsWith("lattices:")) {
    navigateKey = key.substring("lattices:".length)
    router.push(`/lattices/${encodeURIComponent(navigateKey)}`)
  } else if (key.startsWith("lattice:")) {
    navigateKey = key.substring("lattice:".length)
    router.push(`/lattice/${encodeURIComponent(navigateKey)}`)
  }
}
\`\`\`

#### navigatePrevious()

**Purpose**: Move to previous item in sequence

**Logic**:
1. Check: `currentIndex > 0`
2. If true: Get `subkeys[currentIndex - 1].key`
3. Call `navigateToKey(previousKey)`

**Boundary Handling**: Function does nothing if already at first item

#### navigateNext()

**Purpose**: Move to next item in sequence

**Logic**:
1. Check: `currentIndex < subkeys.length - 1`
2. If true: Get `subkeys[currentIndex + 1].key`
3. Call `navigateToKey(nextKey)`

**Boundary Handling**: Function does nothing if already at last item

#### navigateToParent()

**Purpose**: Navigate to parent level in hierarchy

**Logic**:
1. Check: `parentKey !== null`
2. If true: Call `navigateToKey(parentKey)`

**Note**: Parent button only visible when parentKey exists

### Touch Gesture System

#### Event Handlers

**handleTouchStart(e: React.TouchEvent)**:
\`\`\`typescript
const handleTouchStart = (e: React.TouchEvent) => {
  setTouchStartX(e.touches[0].clientX)
}
\`\`\`

**handleTouchMove(e: React.TouchEvent)**:
\`\`\`typescript
const handleTouchMove = (e: React.TouchEvent) => {
  setTouchEndX(e.touches[0].clientX)
}
\`\`\`

**handleTouchEnd()**:
\`\`\`typescript
const handleTouchEnd = () => {
  if (!touchStartX || !touchEndX) return

  const difference = touchStartX - touchEndX
  const minSwipeDistance = 50  // Minimum pixels for valid swipe

  if (difference > minSwipeDistance) {
    // Swiped left → next
    navigateNext()
  } else if (difference < -minSwipeDistance) {
    // Swiped right → previous
    navigatePrevious()
  }

  // Reset state
  setTouchStartX(null)
  setTouchEndX(null)
}
\`\`\`

**Swipe Direction Logic**:
- `difference > 50`: Swipe left (finger moved right-to-left) → Next
- `difference < -50`: Swipe right (finger moved left-to-right) → Previous
- `-50 < difference < 50`: Too short, ignored

### UI Rendering Structure

**Component Layout**:
\`\`\`typescript
<div
  className="w-full bg-gray-50 dark:bg-gray-900 rounded-md mb-4 p-2"
  onTouchStart={handleTouchStart}
  onTouchMove={handleTouchMove}
  onTouchEnd={handleTouchEnd}
>
  {/* Header Row */}
  <div className="flex items-center justify-between">
    {/* Left: Label + Parent Button */}
    <div className="flex items-center">
      {parentKey && (
        <button onClick={navigateToParent} className="...">
          <ArrowUp size={16} />
        </button>
      )}
      <span>{keyType === "redstone" ? "RedStone" : "Lattice"} Navigation</span>
    </div>

    {/* Right: Navigation Controls */}
    <div className="flex items-center">
      <button onClick={navigatePrevious} disabled={currentIndex <= 0}>
        <ChevronLeft size={16} />
      </button>
      <span>{currentIndex + 1} / {subkeys.length}</span>
      <button onClick={navigateNext} disabled={currentIndex >= subkeys.length - 1}>
        <ChevronRight size={16} />
      </button>
    </div>
  </div>

  {/* Subkey Grid */}
  {subkeys.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-1">
      {subkeys.map((subkey) => (
        <button
          key={subkey.key}
          onClick={() => navigateToKey(subkey.key)}
          className={subkey.isActive ? "active-style" : "default-style"}
        >
          {subkey.displayKey}
        </button>
      ))}
    </div>
  )}
</div>
\`\`\`

### Styling Classes

**Container**:
- `w-full`: Full width
- `bg-gray-50 dark:bg-gray-900`: Light/dark mode backgrounds
- `rounded-md`: Rounded corners
- `mb-4`: Bottom margin
- `p-2`: Padding

**Parent Button**:
- `p-1 mr-2`: Compact padding, right margin
- `text-gray-600 dark:text-gray-300`: Themed text
- `hover:bg-gray-200 dark:hover:bg-gray-700`: Hover state
- `rounded`: Rounded button

**Navigation Buttons**:
- `p-1`: Compact padding
- `disabled:opacity-50`: Visual feedback when disabled
- `hover:bg-gray-200 dark:hover:bg-gray-700`: Hover effect

**Position Indicator**:
- `text-xs text-gray-500 dark:text-gray-400`: Small, muted text
- `mx-2`: Horizontal margins for spacing

**Subkey Buttons**:
- Active: `bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300`
- Inactive: `bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300`
- Hover: `hover:bg-gray-200 dark:hover:bg-gray-700`
- Sizing: `text-xs px-2 py-1 rounded-md`

### Conditional Rendering

**Hide Component When**:
\`\`\`typescript
if (subkeys.length <= 1 && !parentKey) {
  return null
}
\`\`\`

**Rationale**:
- No navigation needed if only one subkey and no parent
- Reduces UI clutter for standalone pages
- Component only appears when navigation is possible

### External Dependencies

**React Hooks**:
- `useState`: Touch gesture state, current index
- `useEffect`: Index calculation on prop changes

**Next.js**:
- `useRouter` from `next/navigation`: Client-side routing

**Icons**:
- `lucide-react`: ChevronLeft, ChevronRight, ArrowUp icons

**Type Imports**:
- `@/lib/scan-subkeys`: SubkeyInfo interface

## Supporting Structures

### How This Component Enables Natural Progression

1. **Visual Position**: "X of Y" immediately orients users
2. **Button States**: Disabled states signal boundaries without experimentation
3. **Touch Gestures**: Physical swipes mirror page-turning mental model
4. **Parent Navigation**: Up arrow suggests hierarchical climbing
5. **Subkey Grid**: Spatial layout reveals sibling relationships
6. **Current Highlighting**: Blue background shows "you are here"

### Advancing vs Oscillating Patterns

**Advancing** (what this component creates):
- Sequential navigation builds reading momentum
- Subkey grid reveals all options at once (no hunting)
- Parent button climbs hierarchy deliberately
- Touch gestures flow naturally (no menu navigation)
- Position always visible (no orientation loss)

**Not Oscillating** (patterns avoided):
- No toggling between navigation and content views
- No back-and-forth to find siblings
- No trial-and-error to determine position
- No ambiguity about what "next" means
- No hidden navigation options

### Structural Relationships Ensuring Desired Outcomes

1. **Array Index → Position**: Mathematical relationship determines "X of Y"
2. **Touch Distance → Navigation**: Physical gesture maps to action
3. **Parent Key → Hierarchy**: Dot notation reveals structure
4. **Button State → Capability**: Visual feedback matches functionality
5. **Prefix → Routing**: Systematic path construction

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes spatial understanding and fluid navigation
- ✅ **Structural Dynamics**: Hierarchical keys naturally reveal relationships
- ✅ **Advancing Patterns**: Sequential navigation and gestures build momentum
- ✅ **Desired Outcomes**: Clear focus on orientation and movement
- ✅ **Natural Progression**: Navigation emerges from structure, not forced UI

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between pages"
- ❌ No reactive approach: "Eliminates difficulty of finding next page"
- ❌ No force-based language: "Users must swipe to navigate..."
- ❌ No oscillating patterns: No back-and-forth between views
- ❌ No traditional BDD: Using Creative Advancement Scenarios

## Integration Points

### Referenced Specifications

- **[RedStones Page Component](./01-redstones-page.spec.md)** - Primary consumer of this component
- **Lattices Page Component** - Secondary consumer for lattice navigation
- **[RedStones Master Spec](./00-redstones-master.spec.md)** - Overall system context

### Related Systems

- **Scan Subkeys Library**: Provides SubkeyInfo interface and data
- **Next.js Router**: Enables client-side navigation
- **ContentRenderer**: Appears below this component in page layout

### Data Flow

**Incoming Props**:
- `subkeys`: Array from server-side `scanSubkeys()` call
- `currentKey`: Full Redis key with prefix
- `parentKey`: From server-side `getParentKey()` call
- `keyType`: String literal from page component

**Outgoing Actions**:
- Router navigation calls (`router.push()`)
- State updates (touch coordinates, current index)

**State Management**:
- Local component state only (no global state)
- React hooks for ephemeral UI state
- Props flow down from server components

## Success Validation

The Subkey Navigation Component succeeds when:

1. **Position is always clear** through "X of Y" display
2. **Buttons work predictably** (disabled at boundaries)
3. **Touch gestures feel natural** (50px threshold feels right)
4. **Parent navigation climbs** hierarchy correctly
5. **Subkey grid reveals** all siblings at once
6. **Current page is obvious** through highlighting
7. **Component adapts** to both RedStones and Lattices
8. **Mobile experience flows** via touch gestures
9. **Desktop clicking works** for all navigation
10. **Component hides** when navigation isn't needed

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Keyboard shortcuts**: Arrow keys for Previous/Next
- **URL hash navigation**: Deep linking to specific positions
- **Breadcrumb trail**: Visual path from root to current
- **Swipe animations**: Visual feedback during gesture
- **Progress bar**: Linear indicator of position in sequence
- **Jump to**: Quick navigation to arbitrary position
- **Collapse/expand**: Hide subkey grid to focus on content
- **Favorites**: Star frequently accessed siblings
- **History tracking**: Show recently visited keys
- **Search within siblings**: Filter subkey list

All enhancements must preserve:
- Advancing (not oscillating) navigation patterns
- Natural progression through content
- Creative orientation (what users discover)
- Structural tension resolution

---

**Framework**: RISE v1.0 (Reverse-engineer → Intent-extract → Specify → Export)
**Compliance**: LLMS-txt Standard v1.0
**Autonomy**: Codebase-agnostic, sufficient for independent implementation
**Purpose**: Enable spatial understanding and fluid navigation through hierarchical content structures
