# Redstones System - RISE Specifications

This folder contains RISE framework specifications for the Redstones system, a hierarchical narrative content storage and navigation platform that transforms flat Redis key-value pairs into explorable story landscapes.

## What is Redstones?

Redstones enables users to **create and navigate narrative content** through **hierarchical key-based storage**, transforming individual content pieces into interconnected story structures where relationships and reading flow emerge naturally from organization.

Users experience:
- **Hierarchical content organization**: Stories, documentation, and narratives structured via dot-notation keys (`story.chapter1.scene2`)
- **Beautiful content rendering**: Automatic Markdown, JSON, and Mermaid diagram formatting
- **Sequential navigation**: Previous/Next buttons for fluid reading through multi-part content
- **Structural discovery**: Parent-child navigation revealing content relationships
- **Mobile-optimized reading**: Touch swipe gestures for natural page-turning
- **Position awareness**: "X of Y" indicators showing progress through sequences

## RISE Framework Compliance

All specifications in this folder follow the **RISE Framework v1.0** (Reverse-engineer → Intent-extract → Specify → Export):

- **Creative Orientation**: Focuses on what users create (narrative understanding, reading experiences) rather than problems solved
- **Structural Tension**: Describes how features naturally advance users toward desired outcomes
- **Advancing Patterns**: Each interaction moves exploration forward, not in oscillating loops
- **Codebase-Agnostic**: Specifications sufficient for complete re-implementation without original code
- **Implementation Agnostic**: Describes *what* system does and *how* it achieves outcomes, not implementation details

## Specification Files

### Master Specification

- **[00-redstones-master.spec.md](./00-redstones-master.spec.md)**: Overview of entire Redstones system
  - Core creative intent and desired outcomes
  - System component relationships
  - Integration points and success metrics
  - Creative advancement scenarios for major use cases
  - Key naming conventions and content type support

### Component Specifications

1. **[01-redstones-page.spec.md](./01-redstones-page.spec.md)**: RedStones Page Component (`/redstones/[key]`)
   - Server-side component for displaying content
   - Content fetching from Redis with error handling
   - Subkey scanning and parent key extraction
   - Integration with SubkeyNavigator and ContentRenderer
   - Metadata generation for SEO
   - Responsive layout and dark mode support

2. **[02-redstones-api.spec.md](./02-redstones-api.spec.md)**: RedStones API Endpoints
   - **Collection Operations** (`/api/redstones`):
     - GET: Pattern-based gathering and scanning
     - POST: Multi-key collection operations
   - **Individual Operations** (`/api/redstones/[key]`):
     - GET: Single RedStone retrieval
     - POST: Single RedStone storage/update
   - Token-based authentication (read vs. write)
   - Request/response formats for all endpoints
   - Error handling (401, 400, 404, 500)

3. **[03-subkey-navigation.spec.md](./03-subkey-navigation.spec.md)**: Subkey Navigator Component
   - Client-side navigation component
   - Previous/Next sequential navigation
   - Parent navigation (up arrow) for hierarchy climbing
   - Subkey grid showing all siblings
   - Touch gesture support (swipe detection with 50px threshold)
   - Position tracking ("X of Y" display)
   - Multi-system support (RedStones and Lattices)

## Reading These Specifications

### For Developers Implementing Features

Each specification contains:
- **Desired Outcome Definition**: What users want to create
- **Structural Tension Analysis**: How features enable natural progression
- **Creative Advancement Scenarios**: Concrete usage flows (BDD alternative)
- **Technical Implementation Requirements**: Interfaces, data flow, and integration details
- **Quality Criteria Validation**: RISE framework compliance checklist

### For Understanding System Design

Focus on:
- **Core Creative Intent**: What the feature enables users to create
- **Advancing Patterns**: How interactions build cumulative understanding
- **Integration Points**: How components work together
- **Success Validation**: Observable outcomes indicating effective implementation

### For LLMs Implementing From Specs

These specifications are:
- **Complete**: All information needed for implementation is present
- **Autonomous**: No access to original codebase required
- **Conceptual**: References are to other specs, not file paths
- **Outcome-focused**: Describes what users achieve, not how code works

## Key Concepts

### Hierarchical Key Structure

RedStones uses **dot-notation keys** to create hierarchical organization:

**Examples**:
- `story.intro` - Story introduction (top-level)
- `story.chapter1` - First chapter (child of `story`)
- `story.chapter1.scene1` - First scene (child of `chapter1`)
- `docs.api.authentication` - Authentication docs (nested documentation)

**Key Rules**:
- Dots (`.`) separate hierarchy levels
- Parent-child relationships emerge from key structure
- Redis storage: `redstones:` prefix added automatically
- Alphabetical sorting creates natural reading order

### Content Types Supported

1. **Markdown**: Text with `#` headings or markdown syntax → Rendered with formatting
2. **JSON**: Valid JSON strings or objects → Syntax-highlighted viewer
3. **Mermaid**: Diagrams (`graph`, `flowchart`, `sequenceDiagram`, etc.) → Visual rendering
4. **Plain Text**: Everything else → Monospace display with whitespace preservation

### Structural Tension

The dynamic relationship between:
- **Current Reality**: User's starting state (e.g., "I found one chapter of a story")
- **Desired Outcome**: What user wants to create (e.g., "read the complete story sequentially")
- **Natural Resolution**: How the system enables progression (sequential navigation reveals all chapters)

### Advancing vs. Oscillating Patterns

**Advancing** (what Redstones does):
- Sequential navigation builds reading momentum without backtracking
- Subkey lists reveal structure without guessing
- Parent navigation climbs hierarchy deliberately
- Content renders immediately (no mode switching)
- Position indicators maintain orientation

**Oscillating** (what Redstones avoids):
- Toggling between content view and navigation view
- Back-and-forth searching for related pages
- Manual tracking of reading position
- Trial-and-error navigation
- Refresh cycles to see updates

### Creative Advancement Scenarios

Replace traditional BDD (Given-When-Then) with focus on creation:

\`\`\`
**Creative Advancement Scenario**: [Scenario Name]
**User Intent**: [Desired outcome they want to create]
**Current Structural Reality**: [Starting state/context]
**Natural Progression Steps**:
  1. [Structural dynamic enables...]
  2. [System responds by...]
  3. [User advances toward...]
**Achieved Outcome**: [Manifested desired result]
**Supporting Features**: [Application capabilities enabling advancement]
\`\`\`

## Implementation Guidelines

### Language Patterns to Use

- "Enables users to navigate..."
- "Creates reading flow through..."
- "Advances users toward comprehension..."
- "Structural dynamics reveal relationships..."
- "Natural progression through content..."

### Language Patterns to Avoid

- "Solves the problem of..."
- "Eliminates the difficulty of..."
- "Bridges the gap between..."
- "Forces users to..."
- "Requires determination to..."

### Quality Assurance Checklist

For each implementation, validate:

- ✅ **Creating Focus**: Emphasizes what users read/create/discover
- ✅ **Structural Dynamics**: Natural forces enable progression
- ✅ **Advancing Patterns**: Inevitable movement toward outcomes
- ✅ **Desired Outcomes**: Clear, specific results users want
- ✅ **Natural Progression**: Movement through structural dynamics, not forced effort

## Integration with Broader System

### Related Specifications

- **Cluster Search** (`/c`) - Discovery mechanism leading to RedStone pages
- **Lattices System** - Similar hierarchical navigation for structured collections
- **Memory System** - Underlying Redis key-value storage
- **Glyph System** - Symbolic categorization and discovery

### Data Dependencies

- **Redis Database**: Content stored in Upstash Redis with `redstones:` prefix
- **Key Namespaces**: Convention-based organization (e.g., `story.*`, `docs.*`)
- **Authentication Tokens**:
  - `ITERAX_TOKEN` - Read-only access
  - `ITERAX_TOKEN_WRITER` - Read-write access
- **Environment Variables**: `KV_REST_API_URL`, `KV_REST_API_TOKEN`

### Shared Components

- **SubkeyNavigator**: Reused by Lattices system with keyType prop
- **ContentRenderer**: Shared across RedStones and Lattices
- **scanSubkeys()**: Library function for hierarchical key discovery
- **getParentKey()**: Library function for parent extraction
- **extractTitle()**: Library function for metadata generation

## System Architecture

### Route Structure

\`\`\`
/redstones/[key]              → Page: Display content + navigation
/api/redstones                → API: Pattern gathering, batch collection
/api/redstones/[key]          → API: Individual get/set operations
\`\`\`

### Data Flow

**User visits `/redstones/story.chapter1`**:
1. Server extracts key from URL: `"story.chapter1"`
2. Server formats Redis key: `"redstones:story.chapter1"`
3. Server fetches content from Redis
4. Server scans subkeys: all `redstones:story.chapter1*` keys
5. Server extracts parent: `"redstones:story"`
6. Server renders page with:
   - ContentRenderer showing formatted Markdown
   - SubkeyNavigator with siblings and position
7. Client hydrates interactive navigation
8. User can navigate via buttons or touch gestures

**Developer stores content via API**:
1. POST to `/api/redstones/story.chapter2`
2. Header: `Authorization: Bearer <ITERAX_TOKEN_WRITER>`
3. Body: `{ "value": "# Chapter 2..." }`
4. API validates writer token
5. API stores in Redis: `redstones:story.chapter2`
6. API returns confirmation with timestamp
7. Content immediately available at `/redstones/story.chapter2`

## Success Metrics

The Redstones system succeeds when:

1. **Creators store narratives** using intuitive hierarchical keys
2. **Readers navigate fluidly** through previous/next without confusion
3. **Discovery happens naturally** through subkey lists
4. **Content renders beautifully** (Markdown, JSON, Mermaid)
5. **Mobile reading flows** via touch swipe gestures
6. **Position always clear** through "X of Y" indicators
7. **Hierarchies understandable** through visual navigation
8. **API workflows seamless** for automated content management

## Common Use Cases

### Narrative Storytelling

**Structure**: `story.intro`, `story.chapter1`, `story.chapter2`, `story.conclusion`

**Flow**:
- Authors store chapters via API
- Readers navigate sequentially through story
- Position indicators show progress
- Parent navigation returns to story overview

### Technical Documentation

**Structure**: `docs.api`, `docs.api.authentication`, `docs.api.endpoints`, `docs.api.errors`

**Flow**:
- Technical writers organize nested documentation
- Developers explore hierarchy visually
- Parent navigation moves between detail levels
- Subkey grid shows all related topics

### Educational Content

**Structure**: `course.module1`, `course.module1.lesson1`, `course.module1.lesson2`, `course.module1.quiz`

**Flow**:
- Instructors structure course progression
- Students advance through lessons sequentially
- Position tracking shows course completion
- Parent navigation accesses module overviews

## Future Enhancement Opportunities

Potential additions maintaining RISE principles:

- **Edit mode**: In-place content editing with preview
- **Version history**: Track changes to RedStones over time
- **Comments/annotations**: Reader notes on content sections
- **Table of contents**: Auto-generated from hierarchy
- **Search within content**: Full-text search across RedStones
- **Export formats**: Download as PDF, EPUB, or Markdown
- **Collaborative editing**: Multi-user content creation
- **Tags and metadata**: Additional organization beyond hierarchy
- **Reading analytics**: Track user navigation patterns
- **Content recommendations**: Suggest related RedStones

All enhancements must preserve:
- Advancing (not oscillating) navigation patterns
- Natural progression through content
- Creative orientation (what users create)
- Structural tension resolution

## Contributing to Specifications

When adding or updating specs:

1. **Maintain RISE framework compliance**: Check quality criteria
2. **Focus on desired outcomes**: What users create, not problems solved
3. **Describe structural dynamics**: How features enable natural progression
4. **Use Creative Advancement Scenarios**: Not traditional BDD
5. **Ensure codebase agnosticism**: No file paths or implementation details
6. **Validate advancing patterns**: Each interaction moves forward

## Document Standards

All specification files follow:
- **LLMS-txt Standard v1.0**: Optimized for LLM consumption
- **RISE Framework v1.0**: Creative orientation principles
- **Markdown formatting**: Clear structure with headers and code blocks
- **Version tracking**: Document version and update dates
- **Cross-references**: Links to related specifications

## Questions or Clarifications

For questions about these specifications:
- Review the master specification first ([00-redstones-master.spec.md](./00-redstones-master.spec.md))
- Check component specifications for implementation details
- Refer to RISE framework documentation (`/__llms/llms-rise-framework.txt`)
- Examine Creative Advancement Scenarios for concrete usage examples

## Comparison with Similar Systems

### Redstones vs. Lattices

**Redstones**:
- Narrative-focused content (stories, documentation)
- Markdown/Mermaid rendering emphasis
- Sequential reading flow priority
- Prefix: `redstones:`

**Lattices**:
- Structured data collections
- JSON rendering emphasis
- Collection browsing priority
- Prefix: `lattices:` or `lattice:`

**Shared Components**:
- SubkeyNavigator (with keyType differentiation)
- ContentRenderer
- Scan/parent key utilities

### Redstones vs. Cluster Search

**Redstones**:
- Content display and navigation
- Hierarchical structure emphasis
- Known-key direct access
- Reading experience focus

**Cluster Search**:
- Content discovery and exploration
- Pattern-based searching
- Unknown-key exploration
- Discovery experience focus

**Integration**: Cluster Search leads users to RedStone pages

---

**Framework**: RISE v1.0 (Reverse-engineer → Intent-extract → Specify → Export)
**Compliance**: LLMS-txt Standard v1.0
**Autonomy**: Codebase-agnostic, sufficient for complete re-implementation
**Last Updated**: 2025-11-18
**Purpose**: Enable narrative content creation and navigation through hierarchical storage
