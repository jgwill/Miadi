# Redstones System - Master Specification

**Version**: 1.0
**Document ID**: redstones-master-spec-v1.0
**Last Updated**: 2025-11-18
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)

## Overview

The Redstones System enables users to **create and navigate narrative content** through **hierarchical key-based storage**, transforming flat key-value pairs into a rich, interconnected story landscape where each piece of content exists within a discoverable, browsable structure.

## Core Creative Intent

### What Users Create Through This System

Users create **narrative understanding and content exploration** by:
- **Storing narrative content** as RedStones (markdown, text, JSON stories)
- **Building hierarchical structures** through dot-notation keys (story.chapter1.scene2)
- **Navigating narrative paths** using previous/next/parent navigation
- **Discovering related content** through subkey scanning
- **Reading formatted content** with automatic Markdown, JSON, and Mermaid rendering

### Structural Tension Dynamics

**Current Reality**: Content exists as isolated strings in Redis with no visible relationships or navigation paths.

**Desired Outcome**: Users fluidly navigate through interconnected narrative content, understanding hierarchical relationships and discovering related stories through intuitive browsing.

**Natural Resolution**: The system reveals hierarchical structure through key parsing, enables sequential navigation through subkey scanning, and renders content beautifully through type-aware formatting—allowing narrative exploration to emerge naturally from storage structure.

## System Components

This master specification references the following component specifications:

1. **[RedStones Page Component](./01-redstones-page.spec.md)** - How users view and navigate narrative content
2. **[RedStones API Endpoints](./02-redstones-api.spec.md)** - Backend services for storage and retrieval
3. **[Subkey Navigation System](./03-subkey-navigation.spec.md)** - Hierarchical browsing component

## Advancing Patterns

The Redstones System creates advancing patterns through:

1. **Hierarchical Discovery**: Users move from parent → children → siblings naturally
2. **Content Rendering**: Automatic format detection (Markdown/JSON/Mermaid) enables immediate comprehension
3. **Sequential Reading**: Previous/Next navigation maintains narrative flow
4. **Touch Gestures**: Swipe navigation on mobile creates fluid browsing
5. **Pattern Recognition**: Dot-notation keys reveal story structure (`story.chapter1.scene2`)

## Desired Outcomes

### For Content Creators

- **Store narrative content** with meaningful hierarchical keys
- **Organize stories** using natural path-like notation
- **Create interconnected narratives** through related subkeys
- **Update content** through authenticated API calls

### For Content Readers

- **Read beautifully formatted** Markdown, JSON, or Mermaid diagrams
- **Navigate hierarchically** through parent/child/sibling relationships
- **Browse sequentially** using previous/next navigation
- **Discover related content** through subkey lists
- **Understand structure** through visual navigation indicators

### For System Administrators

- **Pattern-based retrieval** (gather all `story.*` keys)
- **Batch operations** (collect specific subsets of keys)
- **Authentication** (read vs. write token separation)
- **Monitoring** through API timestamp responses

## Creative Advancement Scenarios

### Scenario: Reading a Multi-Chapter Story

**User Intent**: Read through a complete narrative from beginning to end

**Current Structural Reality**: Story exists as multiple RedStones: `story.intro`, `story.chapter1`, `story.chapter2`, `story.conclusion`

**Natural Progression Steps**:
1. User navigates to `/redstones/story.intro`
2. Page loads showing formatted Markdown story introduction
3. SubkeyNavigator component shows: "1 / 4" with Next button enabled
4. User clicks Next or swipes left
5. Navigates to `/redstones/story.chapter1`
6. Content transitions smoothly to chapter 1
7. Position indicator updates: "2 / 4"
8. User continues clicking Next through all chapters
9. Reaches `story.conclusion`, Next button disabled (end of story)

**Achieved Outcome**: User experiences continuous narrative flow through sequential navigation, maintaining immersion without leaving the reading interface

**Supporting Features**:
- Sequential subkey detection and ordering
- Previous/Next button states (disabled at boundaries)
- Touch swipe gestures for mobile reading
- Position indicators showing progress
- Smooth page transitions maintaining context

### Scenario: Exploring a Hierarchical Documentation Structure

**User Intent**: Understand complete documentation hierarchy for a feature

**Current Structural Reality**: Documentation stored as: `docs.api`, `docs.api.authentication`, `docs.api.endpoints`, `docs.api.endpoints.users`

**Natural Progression Steps**:
1. User navigates to `/redstones/docs.api`
2. Sees API documentation overview
3. SubkeyNavigator shows all child pages as clickable buttons
4. User clicks `docs.api.authentication` button
5. Navigates to authentication documentation
6. Parent button (up arrow) visible in navigator
7. User clicks parent to return to `docs.api`
8. Then navigates to `docs.api.endpoints`
9. Sees endpoints overview with further child pages
10. Drills down to `docs.api.endpoints.users`

**Achieved Outcome**: User creates complete mental map of documentation structure through visual navigation, understanding parent-child relationships without external hierarchy diagrams

**Supporting Features**:
- Subkey button grid showing all related pages
- Parent navigation (up arrow) for hierarchy climbing
- Visual highlighting of current page in subkey list
- Breadcrumb-like understanding through key structure

### Scenario: Storing New Narrative Content via API

**User Intent**: Create a new story chapter through programmatic storage

**Current Structural Reality**: Authenticated API client wants to add `adventure.desert.oasis` RedStone

**Natural Progression Steps**:
1. Client sends POST to `/api/redstones/adventure.desert.oasis`
2. Request includes writer token in Authorization header
3. Body contains: `{ "value": "# The Oasis\n\nThe weary travelers discovered..." }`
4. API validates writer token
5. Formats key with `redstones:` prefix
6. Stores in Redis: `redstones:adventure.desert.oasis`
7. Returns success: `{ "key": "adventure.desert.oasis", "value": "...", "timestamp": "..." }`
8. User navigates to `/redstones/adventure.desert.oasis` in browser
9. Sees beautifully rendered Markdown content

**Achieved Outcome**: Content creator programmatically builds narrative structure, with readers immediately able to discover and navigate new content through existing hierarchies

**Supporting Features**:
- RESTful POST endpoint for storage
- Writer token authentication
- Automatic key prefix handling
- JSON response with confirmation
- Integration with page rendering system

## Supporting Structures

### Application Features Enabling Natural Progression

1. **Key Formatting System**
   - Automatic `redstones:` prefix addition
   - URL decoding for safe routing
   - Duplicate prefix prevention
   - Clean display names (prefix stripped)

2. **Content Type Detection**
   - Markdown: Rendered with formatting and syntax highlighting
   - JSON: Syntax-highlighted viewer with expand/collapse
   - Mermaid: Diagrams rendered visually
   - Plain text: Monospace with whitespace preservation

3. **Hierarchical Navigation**
   - Dot-notation parsing: `story.chapter1.scene2` → hierarchy
   - Subkey scanning: Find all `story.*` children
   - Parent key extraction: `story.chapter1.scene2` → parent: `story.chapter1`
   - Sibling discovery: All keys at same hierarchy level

4. **Sequential Reading Flow**
   - Alphabetically sorted subkeys for natural order
   - Current position tracking (X of Y)
   - Previous/Next button states
   - Touch swipe support (50px minimum distance)
   - Keyboard shortcuts (optional future enhancement)

5. **Authentication Layers**
   - Read tokens: Browse and retrieve content
   - Write tokens: Store and update content
   - Bearer token format: `Authorization: Bearer <token>`
   - Separate endpoints for individual vs. batch operations

6. **Batch Operations**
   - Pattern-based gathering: `GET /api/redstones?pattern=story.*`
   - Selective collection: `POST /api/redstones { "keys": ["a", "b", "c"] }`
   - Configurable limits: Prevent overwhelming responses
   - Metadata: Count, scanned, total statistics

### How Features Support Advancing Rather Than Oscillating Patterns

**Advancing**:
- Sequential navigation naturally progresses through content
- Subkey lists reveal structure without backtracking
- Parent navigation climbs hierarchy deliberately
- Content rendering happens immediately (no mode switching)
- API responses confirm actions with timestamps

**Not Oscillating**:
- No toggling between list view and content view
- No manual index management (position auto-tracked)
- No refresh needed after API writes
- No ambiguity about current location in hierarchy
- No nested modal dialogs or popups

### Structural Relationships Ensuring Inevitable Movement Toward Desired Outcomes

1. **Key Structure → Hierarchy**: Dot-notation naturally reveals parent-child relationships
2. **Subkey Scanning → Discovery**: Automatic finding of related content
3. **Sequential Ordering → Flow**: Alphabetical sort creates narrative progression
4. **Touch Gestures → Fluidity**: Physical swipes mirror page-turning
5. **Position Indicators → Orientation**: Always know where you are in the story
6. **Content Rendering → Understanding**: Automatic formatting enables immediate comprehension

## Technical Implementation Requirements

### Route Structure

\`\`\`
/redstones/[key]              → Page: Display content + navigation
/api/redstones                → API: Pattern gathering, batch collection
/api/redstones/[key]          → API: Individual get/set operations
\`\`\`

### Key Naming Convention

**Format**: `redstones:{hierarchical.path.to.content}`

**Examples**:
- `redstones:story.intro`
- `redstones:docs.api.authentication`
- `redstones:adventure.desert.oasis`

**Rules**:
- Use dots (`.`) for hierarchy levels
- Avoid special characters in path segments
- Keep segments readable (lowercase, alphanumeric, hyphens ok)
- No trailing dots

### Content Types Supported

1. **Markdown**: Text starting with `#` or containing markdown syntax
2. **JSON**: Valid JSON strings or objects
3. **Mermaid**: Text starting with `graph`, `flowchart`, `sequenceDiagram`, etc.
4. **Plain Text**: Everything else

### API Authentication

**Read Operations** (either token works):
- `ITERAX_TOKEN` (read-only)
- `ITERAX_TOKEN_WRITER` (read-write)

**Write Operations** (writer token required):
- `ITERAX_TOKEN_WRITER` only

**Header Format**:
\`\`\`
Authorization: Bearer <token>
\`\`\`

### Error Handling

**404 Not Found**: Key doesn't exist in Redis
- Triggers Next.js `notFound()` function
- Shows custom 404 page

**401 Unauthorized**: Missing or invalid token
- Returns JSON error with WWW-Authenticate header
- Clear message about token requirement

**500 Server Error**: Redis connection or unexpected errors
- Logs error details
- Returns generic error message to client

## Data Flow

### Page Load Flow

\`\`\`
User navigates to /redstones/story.chapter1
  ↓
[Server Component Execution]
  ↓
Extract key from URL params: "story.chapter1"
  ↓
Format key: "redstones:story.chapter1"
  ↓
Fetch content from Redis
  ↓
[If null] → notFound() → 404 page
  ↓
Scan for subkeys: redis.keys("redstones:story.chapter1*")
  ↓
Get parent key: "redstones:story" (or null if top-level)
  ↓
Render page with:
  - SubkeyNavigator (subkeys, current, parent, type="redstone")
  - ContentRenderer (content)
  ↓
[Client-Side Hydration]
  ↓
User sees formatted content + navigation
\`\`\`

### API Storage Flow

\`\`\`
POST /api/redstones/story.chapter2
Authorization: Bearer <writer-token>
{ "value": "# Chapter 2\n\n..." }
  ↓
[Validate writer token]
  ↓
[If invalid] → 401 Unauthorized
  ↓
Extract key: "story.chapter2"
  ↓
Parse body: { value: "..." }
  ↓
[If no value] → 400 Bad Request
  ↓
Format key: "redstones:story.chapter2"
  ↓
Store in Redis: SET redstones:story.chapter2 "# Chapter 2..."
  ↓
Return success:
{
  "key": "story.chapter2",
  "value": "# Chapter 2...",
  "timestamp": "2025-11-18T...",
  "message": "RedStone stored successfully"
}
\`\`\`

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes narrative creation and exploration
- ✅ **Structural Dynamics**: Hierarchical keys naturally reveal relationships
- ✅ **Advancing Patterns**: Sequential navigation builds narrative flow
- ✅ **Desired Outcomes**: Clear focus on storytelling and discovery
- ✅ **Natural Progression**: Touch gestures and position indicators guide users

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between storage and navigation"
- ❌ No reactive approach: "Eliminates difficulty of finding related content"
- ❌ No force-based language: "Users must understand dot notation..."
- ❌ No oscillating patterns: No back-and-forth between index and content
- ❌ No traditional BDD: Using Creative Advancement Scenarios

## Integration Points

### Related Systems

- **Cluster Search** (`/c`): Discover RedStones by pattern (e.g., search "story")
- **Memory API** (`/api/memory`): Underlying Redis storage layer
- **Lattices** (`/lattices/[key]`): Similar pattern for structured collections

### Shared Components

- **ContentRenderer**: Automatic Markdown/JSON/Mermaid rendering
- **SubkeyNavigator**: Reused by Lattices system
- **scanSubkeys / getParentKey**: Library functions from `lib/scan-subkeys.ts`

### Dependencies

- **Redis Client**: `@upstash/redis` for storage operations
- **Next.js 15**: App Router, Server Components, dynamic routes
- **Authentication**: Token-based via environment variables

## Success Metrics

The Redstones System succeeds when:

1. **Creators store narratives** using intuitive hierarchical keys
2. **Readers navigate fluidly** through previous/next without confusion
3. **Discovery happens naturally** through subkey lists
4. **Content renders beautifully** (Markdown, JSON, Mermaid)
5. **Mobile reading flows** via touch swipe gestures
6. **Position always clear** through X of Y indicators
7. **Hierarchies understandable** through visual navigation

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Edit mode**: In-place content editing with preview
- **Version history**: Track changes to narrative content over time
- **Comments/annotations**: Reader notes on story sections
- **Table of contents**: Auto-generated from hierarchy
- **Search within content**: Full-text search across RedStones
- **Export formats**: Download as PDF, EPUB, or single Markdown file
- **Collaborative editing**: Multi-user story creation
- **Tags and metadata**: Additional organization beyond hierarchy

All enhancements must preserve:
- Advancing (not oscillating) navigation patterns
- Natural progression through content
- Creative orientation (what users create)
- Structural tension resolution

---

**Framework**: RISE v1.0 (Reverse-engineer → Intent-extract → Specify → Export)
**Compliance**: LLMS-txt Standard v1.0
**Autonomy**: Codebase-agnostic, sufficient for complete re-implementation
**Purpose**: Enable narrative content creation and exploration through hierarchical storage
