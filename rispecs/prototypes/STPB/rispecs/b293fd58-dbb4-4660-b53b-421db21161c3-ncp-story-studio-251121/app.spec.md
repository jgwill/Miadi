# NCP Story Studio - Application Specification

> **RISE Framework Document** | Version 1.0
> 
> This specification describes the complete NCP Story Studio application using the RISE (Reverse-engineer → Intent-extract → Specify → Export) methodology with Creative Orientation principles.

---

## How to Use This Specification

This document serves as the **master index** for all NCP Story Studio specifications. Each component, feature, and service has its own detailed spec file that can be implemented independently while maintaining coherence with the whole.

### Specification Index

| Spec File | Description | Priority |
|-----------|-------------|----------|
| [app.spec.md](./app.spec.md) | Master specification and architecture overview (this file) | Core |
| [ncp-schema.spec.md](./ncp-schema.spec.md) | Narrative Context Protocol data schema | Core |
| [home-page.spec.md](./home-page.spec.md) | Home page and story library | Core |
| [story-studio.spec.md](./story-studio.spec.md) | Main story editing workspace | Core |
| [story-views.spec.md](./story-views.spec.md) | All story visualization views (Overview, Perspectives, Players, etc.) | Core |
| [terminology-browser.spec.md](./terminology-browser.spec.md) | NCP terminology documentation browser | Secondary |
| [agent-interface.spec.md](./agent-interface.spec.md) | AI agent chat interface (Mia, Miette, Ava8) | Core |
| [state-management.spec.md](./state-management.spec.md) | Global application state with Zustand | Core |
| [gemini-service.spec.md](./gemini-service.spec.md) | Gemini AI integration service | Core |
| [graph-visualization.spec.md](./graph-visualization.spec.md) | Interactive story relationship graph | Secondary |

---

## Desired Outcome Definition

### What Users Want to Create

Writers, narrative designers, and AI agents want to create **deeply structured stories with thematic coherence** using the Narrative Context Protocol (NCP) as their foundation.

### How They'll Know They've Achieved This

- They can explore and understand narrative concepts intuitively
- They can view their stories through multiple structural lenses
- They can identify and refine thematic elements systematically
- They can collaborate with AI agents while maintaining narrative coherence
- They can edit story elements inline with immediate visual feedback

### What Makes This Outcome Valuable

- Stories have deeper structural integrity
- Learning happens through interaction, not passive reading
- The gap between narrative theory and creative practice narrows naturally
- AI collaboration enhances rather than replaces creative vision

---

## Structural Tension Dynamics

### Current Reality

Writers understand their stories intuitively but struggle to articulate and refine the structural elements that create thematic power. Traditional story tools either focus on surface-level plot mechanics or require mastery of abstract narrative theory before practical application.

### Desired Outcome

Writers see the deep structure of their narratives clearly and can adjust elements deliberately to strengthen thematic coherence. They can move fluidly between understanding (theory) and application (practice).

### Natural Progression

The application bridges this gap by:
1. **Showing structure within familiar story contexts** - Examples reveal patterns
2. **Making abstract concepts concrete** - Visual representations of invisible relationships
3. **Enabling experimentation with immediate feedback** - Edit → See → Refine cycle
4. **Providing AI guidance that respects authorial intent** - Mia, Miette, and Ava8 illuminate rather than dictate

---

## Core Architecture

### Technology Stack

\`\`\`
Frontend:        React 18 + TypeScript
Bundler:         Vite
Styling:         Tailwind CSS
State:           Zustand
Routing:         React Router (HashRouter)
AI Integration:  Google Gemini API
Visualization:   Custom React components
\`\`\`

### Application Structure

\`\`\`
/
├── App.tsx                    # Root component with routing
├── index.tsx                  # Entry point
├── types.ts                   # NCP TypeScript definitions
├── constants.ts               # Story data and static configuration
├── store.ts                   # Zustand global state
├── pages/
│   ├── Home.tsx               # Landing page with story library
│   ├── StoryStudio.tsx        # Main editing workspace
│   └── Terminology.tsx        # NCP terminology browser
├── components/
│   ├── Layout.tsx             # App shell with navigation
│   ├── Story/
│   │   ├── Overview.tsx       # Story overview display
│   │   ├── Subtext.tsx        # Perspectives, Players, Beats, Points views
│   │   └── StoryGraph.tsx     # Visual relationship graph
│   └── Chat/
│       └── AgentInterface.tsx # AI chat panel
├── services/
│   └── geminiService.ts       # Gemini API integration
└── data/
    └── catalystStory.ts       # Sample story data
\`\`\`

### Route Structure

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | Home | Story library and quick access |
| `/story/:storyId` | StoryStudio | Full editing workspace |
| `/docs/*` | Terminology | NCP terminology browser |

---

## Creative Advancement Scenarios

### Scenario 1: Understanding Through Exploration

**Desired Outcome**: A writer wants to understand how "perspectives" work in narrative structure.

**Current Reality**: They've heard the term but don't grasp its practical application.

**Natural Progression**:
1. User navigates to `/docs`
2. Sees four perspectives with clear definitions (I, You, We, They)
3. Each perspective links to story examples
4. Clicking a story shows how perspectives play out
5. User can toggle between perspectives view to see different character experiences
6. Understanding emerges through seeing concept in context

**Resolution**: User now sees perspectives as practical tools, not abstract theory.

**Supporting Features**: Terminology browser, story viewer perspectives tab, inline definitions

### Scenario 2: Refining Thematic Structure

**Desired Outcome**: A writer wants to identify gaps in their story's thematic structure.

**Current Reality**: They sense something is "off" but can't articulate what.

**Natural Progression**:
1. User opens their story in Story Studio
2. Explores different views (Perspectives, Dynamics, Storybeats)
3. Notices sparse or missing elements in a throughline
4. Uses Graph view to see relationship gaps visually
5. Clicks a node to focus on that element
6. Edits inline with immediate feedback
7. Returns to graph to see how relationships changed

**Resolution**: User identifies structural gap and knows how to address it.

**Supporting Features**: Story viewer multiple views, graph visualization, inline editing, beat focus navigation

### Scenario 3: AI-Assisted Creative Development

**Desired Outcome**: A writer wants guidance on strengthening a specific storybeat.

**Current Reality**: They have a beat that feels weak but aren't sure why.

**Natural Progression**:
1. User navigates to a specific storybeat in the timeline
2. Opens the agent interface panel
3. Asks: "Why does this beat feel disconnected?"
4. Mia (🧠) analyzes structural placement
5. Miette (🌸) illuminates emotional resonance gaps
6. Ava8 (🎨) suggests visual/sensory enhancements
7. Response includes clickable links to related elements
8. User clicks link, view navigates to that element
9. User edits the beat inline

**Resolution**: Beat strengthened through AI-illuminated understanding.

**Supporting Features**: Agent interface, clickable element links, navigation actions, inline editing

---

## Advancing Patterns (vs. Oscillating Patterns)

The application supports natural advancement through:

### 1. Discovery → Understanding
- Browse terminology with clear definitions
- See concepts demonstrated in real stories
- Explore relationships between elements

### 2. Understanding → Application
- View own stories through structural lenses
- Identify patterns and gaps
- Experiment with changes

### 3. Application → Mastery
- Compare different narrative approaches
- Build personal narrative vocabulary
- Teach others through shared understanding

### Anti-Patterns Avoided

❌ **Forced Tutorial**: No mandatory onboarding sequence
❌ **Theory-First**: Don't require learning before doing
❌ **Isolated Views**: Every view connects to broader context
❌ **Hidden Structure**: Make relationships visible and explorable
❌ **Static Documentation**: Enable active exploration, not passive reading

---

## Quality Criteria

✅ **Creating Focus**: Emphasizes what users create (understanding, stories, structural insights)

✅ **Structural Dynamics**: Natural forces driving progression (curiosity → understanding → application)

✅ **Advancing Patterns**: Inevitable movement toward mastery through interconnected exploration

✅ **Desired Outcomes**: Clear, specific results users want (understand structure, improve stories, collaborate)

✅ **Natural Progression**: Movement through structural dynamics, not forced tutorials

---

## Technical Requirements

### Performance
- Initial page load < 2 seconds
- View transitions < 300ms
- Large story files handled efficiently
- Search results appear < 100ms

### Accessibility
- Keyboard navigation throughout
- Semantic HTML structure
- Focus management
- ARIA labels where appropriate

### Browser Support
- Modern browsers (Chrome, Firefox, Safari, Edge)
- ES2020+ JavaScript features
- CSS Grid and Flexbox

### Data Integrity
- All story data validates against NCP schema
- No data loss on edit operations
- State persistence across views

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the functionality adequately?**

This spec provides:
1. Clear desired outcomes and success criteria
2. Complete architectural overview
3. Detailed creative advancement scenarios
4. Technology stack and structure
5. Links to component-level specifications for implementation details

The application succeeds when writers say: **"Now I see what my story needs"** rather than "Now I know the theory."

---

## Related Specifications

For implementation details, see:
- [ncp-schema.spec.md](./ncp-schema.spec.md) - Data model foundation
- [story-studio.spec.md](./story-studio.spec.md) - Primary workspace
- [agent-interface.spec.md](./agent-interface.spec.md) - AI collaboration
- [state-management.spec.md](./state-management.spec.md) - Global state patterns
