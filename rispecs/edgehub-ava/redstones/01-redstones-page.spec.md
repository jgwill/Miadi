# RedStones Page Component - RISE Specification

**Version**: 1.0
**Document ID**: redstones-page-spec-v1.0
**Last Updated**: 2025-11-18
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)

## Overview

The RedStones Page Component enables users to **create narrative understanding** by displaying hierarchical content with contextual navigation, transforming individual content keys into explorable story landscapes where relationships and reading flow emerge naturally from structure.

## Core Creative Intent

### What Users Create Through This Component

Users create **immersive reading experiences** and **structural comprehension** by:
- **Viewing formatted content** rendered beautifully as Markdown, JSON, or Mermaid diagrams
- **Understanding position** within narrative hierarchies through visual indicators
- **Discovering relationships** via subkey navigation grids
- **Flowing through sequences** using previous/next navigation
- **Navigating hierarchies** by climbing to parent levels

### Structural Tension Dynamics

**Current Reality**: User arrives at a URL (`/redstones/story.chapter1`) with no context about the content, its position in a hierarchy, or related content.

**Desired Outcome**: User immediately comprehends the content, understands where they are in the narrative structure, and sees clear paths to related content and sequential reading.

**Natural Resolution**: The page component fetches content and hierarchical metadata server-side, renders beautiful formatted content, and displays contextual navigation that reveals structure—enabling users to orient themselves and advance naturally through related content.

## Desired Outcome Definition

### For Content Readers

- **Read beautifully formatted content** immediately upon page load
- **Understand current position** in content hierarchy (X of Y)
- **See all related content** at the same hierarchy level
- **Navigate sequentially** through previous/next buttons
- **Climb hierarchy** via parent navigation
- **Experience fluid page transitions** maintaining reading context

### For Content Structure

- **Reveal hierarchical relationships** through dot-notation key parsing
- **Display sequential ordering** via alphabetically sorted subkeys
- **Show position context** through navigation indicators
- **Enable discovery** through visible subkey lists

## Creative Advancement Scenarios

### Scenario: Discovering and Reading a Multi-Part Story

**User Intent**: Read a complete narrative story from beginning to end

**Current Structural Reality**: User knows the story exists at `redstones:story.intro` but doesn't know how many parts there are or what order to read them in

**Natural Progression Steps**:
1. User navigates to `/redstones/story.intro`
2. Page server component extracts key: "story.intro"
3. Component formats Redis key: "redstones:story.intro"
4. Server fetches content from Redis
5. Server scans for subkeys: all keys matching "redstones:story.intro*"
6. Server identifies parent key: "redstones:story" (by removing last segment)
7. Page renders with:
   - Formatted Markdown content showing story introduction
   - SubkeyNavigator showing "1 / 4" (intro is first of 4 parts)
   - Next button enabled, Previous disabled (at beginning)
   - Grid of all subkeys: intro, chapter1, chapter2, conclusion
8. User clicks Next button
9. Navigates to `/redstones/story.chapter1`
10. New page loads showing chapter 1 content
11. Position updates to "2 / 4"
12. User continues clicking Next through entire story
13. Reaches conclusion, Next button disabled (at end)

**Achieved Outcome**: User experiences continuous narrative flow, understanding position at every step, with clear navigation maintaining immersion without leaving the reading interface

**Supporting Features**:
- Server-side content fetching for immediate display
- Subkey scanning revealing complete structure
- Position calculation (current index + 1 / total count)
- Sequential button state management
- Clean page transitions preserving context

### Scenario: Exploring Documentation Hierarchy

**User Intent**: Understand complete documentation structure for an API

**Current Structural Reality**: User arrives at `/redstones/docs.api` seeking overview

**Natural Progression Steps**:
1. User navigates to `/redstones/docs.api`
2. Server component fetches "redstones:docs.api" content
3. Server scans for subkeys: finds `docs.api.authentication`, `docs.api.endpoints`, `docs.api.errors`
4. Server determines parent: "redstones:docs"
5. Page renders showing:
   - API documentation overview (formatted Markdown)
   - Parent button (up arrow) to navigate to `docs`
   - Subkey grid with three child pages
   - Position indicator showing "1 / 3" (if at first subkey level)
6. User clicks `docs.api.authentication` button
7. Navigates to authentication documentation
8. Sees detailed auth content
9. Parent button still visible for returning to API overview
10. User clicks parent button (up arrow)
11. Returns to `docs.api` overview
12. User explores other subkeys similarly

**Achieved Outcome**: User creates mental map of documentation structure through visual exploration, understanding parent-child relationships and finding specific topics without external diagrams or table of contents

**Supporting Features**:
- Parent key extraction from dot notation
- Subkey grid showing all siblings
- Parent navigation button (up arrow icon)
- Visual highlighting of current position
- Persistent navigation across page loads

### Scenario: Handling Missing Content

**User Intent**: Access a RedStone that doesn't exist

**Current Structural Reality**: User navigates to `/redstones/nonexistent.key`

**Natural Progression Steps**:
1. User navigates to `/redstones/nonexistent.key`
2. Server component extracts key: "nonexistent.key"
3. Component formats Redis key: "redstones:nonexistent.key"
4. Server fetches from Redis
5. Redis returns null (key doesn't exist)
6. Component calls `notFound()` function
7. Next.js renders custom 404 page
8. User sees clear "RedStone not found" message
9. User can navigate back or try different key

**Achieved Outcome**: User receives clear feedback about missing content without cryptic errors, maintaining trust in the navigation system

**Supporting Features**:
- Null check on Redis response
- Next.js `notFound()` integration
- Custom 404 page handling
- Debug logging for troubleshooting

## Technical Implementation Requirements

### Component Architecture

**Type**: Next.js 15 Server Component

**Route**: `/app/redstones/[key]/page.tsx`

**Dynamic Routing**:
- Parameter: `{ key: string }`
- URL decoding: `decodeURIComponent(key)`
- Prefix handling: Automatic "redstones:" prepending

### Key Interfaces

\`\`\`typescript
// Page Props
interface RedstonePageProps {
  params: { key: string }
}

// Metadata Generation Function
async function generateMetadata(
  { params }: RedstonePageProps
): Promise<Metadata>

// Page Component
async function RedstonePage(
  { params }: RedstonePageProps
): Promise<JSX.Element>
\`\`\`

### Server-Side Data Fetching

**Redis Client Initialization**:
\`\`\`typescript
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN
})
\`\`\`

**Content Retrieval Flow**:
1. Extract key from URL params
2. Format key using `formatRedstoneKey(key)`
3. Fetch content: `await redis.get(redisKey)`
4. Check for null → call `notFound()` if missing
5. Scan subkeys: `await scanSubkeys(redisKey, redisKey)`
6. Get parent: `getParentKey(redisKey)`
7. Render with data

### Helper Functions

**formatRedstoneKey(key: string): string**
- URL decode the key first
- Remove any existing "redstones:" prefix (avoid double prefixing)
- Add "redstones:" prefix
- Return formatted key

**Example**:
\`\`\`typescript
function formatRedstoneKey(key: string): string {
  const decodedKey = decodeURIComponent(key)
  const cleanKey = decodedKey.replace(/^redstones:/, "")
  return `redstones:${cleanKey}`
}
\`\`\`

### Metadata Generation

**SEO Optimization**:
- Extract title using `extractTitle(content, key)` function
- Set page title: `RedStone: ${title}`
- Fallback to key name if content unavailable or error occurs

**extractTitle Function Behavior**:
- For Markdown: Extract first `# Heading` or underlined heading
- For JSON objects: Look for `title`, `name`, `heading` fields
- Fallback: Use first line (if under 100 chars)
- Ultimate fallback: Use key name

### Component Rendering

**Page Layout Structure**:
\`\`\`typescript
<main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
  <div className="w-full max-w-6xl">
    <SubkeyNavigator
      subkeys={subkeys}
      currentKey={redisKey}
      parentKey={parentKey}
      keyType="redstone"
    />
    <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
      <ContentRenderer content={content} />
    </div>
  </div>
</main>
\`\`\`

**Responsive Design**:
- Padding: `p-2` (mobile), `p-4` (tablet+)
- Top padding: `pt-16` (account for fixed header)
- Content padding: `p-3` (mobile), `p-4` (tablet), `p-6` (desktop)
- Max width: `max-w-6xl` for readable line lengths
- Dark mode support via Tailwind classes

### Component Integration

**SubkeyNavigator Component**:
- Props: `{ subkeys, currentKey, parentKey, keyType: "redstone" }`
- Displays navigation controls (Previous/Next/Parent)
- Shows position indicator (X of Y)
- Renders subkey grid for exploration
- Handles touch gestures for mobile

**ContentRenderer Component**:
- Props: `{ content }`
- Auto-detects content type (Markdown/JSON/Mermaid)
- Renders formatted output
- Handles null/undefined content gracefully

### Error Handling

**404 Not Found**:
- Trigger: Redis returns `null` for key
- Action: Call Next.js `notFound()` function
- Result: Custom 404 page displayed
- Debug: Console log for missing keys

**Server Errors**:
- Catch: Any exception during fetch/render
- Response: Error page with user-friendly message
- Logging: Console.error with full error details
- Debug info: Show attempted key in error message

**Error Page Structure**:
\`\`\`typescript
<main className="flex min-h-screen flex-col items-center p-2 sm:p-4 pt-16">
  <div className="w-full max-w-6xl">
    <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold text-red-500 dark:text-red-400 mb-4">
        Error Loading RedStone
      </h2>
      <p className="dark:text-gray-300">
        There was an error loading the content for this RedStone key.
        Please try again later.
      </p>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
        Debug info: Attempted to load key "{key}"
      </p>
    </div>
  </div>
</main>
\`\`\`

### Library Dependencies

**External Imports**:
- `@upstash/redis` - Redis client
- `next/navigation` - `notFound()` function
- `next` - `Metadata` type

**Internal Imports**:
- `@/components/content-renderer` - Content display
- `@/components/subkey-navigator` - Navigation UI
- `@/lib/scan-subkeys` - `scanSubkeys()`, `getParentKey()`
- `@/lib/extract-title` - Title extraction for metadata

### Environment Variables

Required configuration:
- `KV_REST_API_URL` - Upstash Redis REST URL
- `KV_REST_API_TOKEN` - Upstash Redis authentication token

## Supporting Structures

### How This Component Enables Natural Progression

1. **Immediate Content Display**: Server-side rendering eliminates loading states
2. **Contextual Navigation**: Subkeys and position visible without additional clicks
3. **Sequential Flow**: Previous/Next buttons maintain reading momentum
4. **Hierarchical Understanding**: Parent navigation reveals structure
5. **Discovery Affordance**: Subkey grid shows exploration options
6. **Error Clarity**: Missing content communicated clearly without confusion

### Advancing vs Oscillating Patterns

**Advancing** (what this component creates):
- Content loads immediately on page load (no waiting)
- Navigation options visible with content (no mode switching)
- Sequential progression maintains flow (no backtracking)
- Subkey list reveals structure (no guessing)
- Position always clear (no disorientation)

**Not Oscillating** (patterns avoided):
- No toggling between content view and navigation view
- No back-and-forth to find related content
- No refresh needed to update navigation
- No ambiguity about current location
- No manual tracking of reading position

### Structural Relationships Ensuring Desired Outcomes

1. **URL → Key**: Direct mapping enables bookmarking and sharing
2. **Key → Hierarchy**: Dot notation naturally reveals parent-child structure
3. **Subkeys → Discovery**: Scanning shows all related content automatically
4. **Position → Orientation**: Index calculation shows progress
5. **Content → Understanding**: Formatting makes information immediately comprehensible

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes narrative understanding and structural comprehension
- ✅ **Structural Dynamics**: Hierarchical keys and subkey scanning naturally reveal relationships
- ✅ **Advancing Patterns**: Sequential navigation builds continuous reading flow
- ✅ **Desired Outcomes**: Clear focus on reading experience and discovery
- ✅ **Natural Progression**: Navigation emerges from content structure, not forced UI

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between content and navigation"
- ❌ No reactive approach: "Eliminates difficulty of finding related pages"
- ❌ No force-based language: "Users must understand dot notation..."
- ❌ No oscillating patterns: No toggling between views
- ❌ No traditional BDD: Using Creative Advancement Scenarios

## Integration Points

### Referenced Specifications

- **[SubkeyNavigator Component](./03-subkey-navigation.spec.md)** - Navigation UI used by this page
- **ContentRenderer Component** - Content display (shared with Lattices)
- **[RedStones API](./02-redstones-api.spec.md)** - Backend storage enabling this page
- **Scan Subkeys Library** - Hierarchical key scanning functions

### Related Systems

- **Lattices Page**: Similar pattern for structured collection navigation
- **Cluster Search**: Discovery mechanism leading to RedStone pages
- **Memory System**: Underlying Redis storage layer

### Data Flow

**Incoming**:
- URL parameter: `{ key: string }`
- Redis content: String/JSON/object stored at key
- Subkeys: Array from hierarchical scan
- Parent key: Extracted from dot notation

**Outgoing**:
- Rendered HTML with formatted content
- Metadata for SEO (title, description)
- Navigation props to SubkeyNavigator
- Content props to ContentRenderer

## Success Validation

The RedStones Page Component succeeds when:

1. **Content appears immediately** on page load without loading states
2. **Position is always clear** through X of Y indicators
3. **Related content is visible** via subkey navigation grid
4. **Sequential reading flows** using Previous/Next buttons
5. **Hierarchy is understandable** through parent navigation
6. **Format is beautiful** (Markdown/JSON/Mermaid rendered properly)
7. **Errors are helpful** (404s and server errors communicated clearly)
8. **Mobile experience is fluid** (responsive design, touch-ready)

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Breadcrumb navigation**: Visual path from root to current key
- **Keyboard shortcuts**: Arrow keys for Previous/Next navigation
- **Search within content**: Find text within current RedStone
- **Share buttons**: Copy URL or export content
- **Table of contents**: Auto-generated from Markdown headings
- **Reading time estimate**: Based on content length
- **Edit mode**: In-place content editing (for authenticated users)
- **Version history**: Show content changes over time

All enhancements must preserve:
- Advancing navigation patterns (no oscillation)
- Natural progression through content
- Creative orientation (what users discover)
- Structural tension resolution

---

**Framework**: RISE v1.0 (Reverse-engineer → Intent-extract → Specify → Export)
**Compliance**: LLMS-txt Standard v1.0
**Autonomy**: Codebase-agnostic, sufficient for independent implementation
**Purpose**: Enable immersive reading and structural comprehension through hierarchical content display
