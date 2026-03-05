# S01E04: The Live Story Monitor Emergence
## The East Direction Episode Where Vision Meets Implementation

**Series**: The Emergence of the Narrative Lattice
**Episode**: Season 1, Episode 4
**Air Date**: 2025-12-16 to 2025-12-17
**Runtime**: Multi-session implementation arc
**Status**: In Progress

---

## Cold Open: The Problem That Called Us

Webhooks arrive continuously. GitHub events flow through bash scripts into Redis keys. The data exists—push events, issue creations, comments, pull requests—all captured in `../logs.miadi.log`, all stored with timestamps and metadata. But the events remain invisible. There is no window into the narrative lattice they form.

The creator asks: **"Can we see this live? Can we view the events as they arrive and understand their meaning across three universes?"**

This question births two interconnected UIs:
1. **Live Story Monitor** (`/live-story-monitor`) — A real-time webhook stream with event details
2. **Narrative Lattice Weaver** (`/narrative-lattice`) — A three-universe visualization showing how events echo across perspectives

---

## Act 1: Setup — Understanding the Challenge

### Scene 1: What We Found

**The Infrastructure Already Existed**:
- Webhook handlers in `.github-hooks/` capturing GitHub events
- Redis storage via ETL (`Workspace.*` keys with JSON payloads)
- Log files showing the event flow (`logs-webhook-output.log`, `logs.miadi.log`)
- A skeletal `live-story-monitor` page with mock data

**What Was Missing**:
- Connection to real Redis event stream
- Type definitions for webhook events (`push`, `issue`, `issue_comment`, `pull_request`, `sub_issues`, `ping`)
- UI components to display event metadata (repository, branch, author, issue number)
- A second UI exploring the same data through three-universe lens
- Click-to-view event details
- Action buttons to open GitHub links directly

**The Sample Logs Revealed**:
\`\`\`
# From logs.miadi.log - Real webhook event structure
Workspace.jgwill.Miadi.push.1734373117 → { commits, pusher, ref, ... }
Workspace.jgwill.Miadi.issues.131.1734375931 → { issue.number, action, title, ... }
Workspace.jgwill.Miadi.issue_comment.131.1734376812 → { comment, issue, ... }
\`\`\`

### Scene 2: The Vision That Emerged

**Engineer Universe (Cyan)**: Precise type definitions, SSE streaming, Redis key parsing, event transformation
**Ceremony Universe (Purple)**: Respectful event display, click-to-view details, action buttons to honor the work represented
**Story Universe (Pink)**: Three-universe visualization, echo connections, narrative playback, temporal understanding

---

## Act 2: Confrontation — The Implementation Journey

### Scene 1: Engineer World Learnings

1. **Type Safety Creates Clarity** — Adding `WebhookEventType` enum and extending `ContextLog` interface made the entire system comprehensible
2. **Redis Key Parsing Is Discovery** — The key format `Workspace.{owner}.{repo}.{eventType}.{eventNumber}.{timestamp}` encodes rich metadata
3. **SSE Streams Are Living Connections** — Server-Sent Events create the real-time feel without WebSocket complexity
4. **Responsive Canvas Requires ResizeObserver** — Fixed pixel coordinates break on mobile; percentage-based positions scale
5. **Constants Over Magic Numbers** — Extracting `MAX_LOGS`, `MAX_ECHOES`, `PLAYBACK_INTERVAL_MS`, `RECONNECT_DELAY_MS` improves maintainability

### Scene 2: Ceremony World Learnings

1. **Events Represent Work Worth Honoring** — Each webhook is someone's effort: a push, an issue reported, a comment shared
2. **Click-to-View Respects the Data** — Modal details show the full context, not just summaries
3. **Action Buttons Create Agency** — Opening `owner/repo#number` directly honors the connection to source
4. **Universe Colors Are Ceremonial** — Cyan/Purple/Pink aren't decoration; they signal which perspective is speaking
5. **Keyboard Shortcuts Are Accessibility** — Space, arrows, ?, Esc give power users ceremonial control

### Scene 3: Story Engine World Learnings

1. **Two UIs Tell One Story** — Live Story Monitor and Narrative Lattice Weaver are two windows into the same event stream
2. **Timeline Playback Is Narrative** — Playing events at 2-second intervals transforms data into story
3. **Echo Connections Are Plot** — Temporal correlations between actions reveal narrative causality
4. **Three Columns Are Three Truths** — Engineer/Ceremony/Story each see the same event differently
5. **Resonance Scores Are Tension** — The 85%/72%/91% resonance bars visualize narrative tension across universes

---

## Act 3: Resolution — What We Built

### Scene 1: The Deliverables

**Live Story Monitor (`/live-story-monitor`)**:
- ✅ Real-time SSE connection to `/api/live-story-monitor/stream`
- ✅ Event type badges (push=green, issue=yellow, comment=blue, PR=purple)
- ✅ Repository and metadata display (branch, commits, author)
- ✅ Click-to-view event details modal
- ✅ WiFi connection status indicator
- ✅ Universe-colored borders on events

**Narrative Lattice Weaver (`/narrative-lattice`)**:
- ✅ Three UniverseCard components with resonance scores
- ✅ LatticeVisualizer SVG with echo connections
- ✅ Keyboard navigation (Space=play/pause, arrows=navigate, ?=help)
- ✅ Timeline playback animation
- ✅ Shared webhook stream API

**Stream API (`/api/live-story-monitor/stream`)**:
- ✅ Redis polling for `Workspace.*` keys
- ✅ Event type detection from key structure
- ✅ Universe assignment based on event type
- ✅ Emoji indicators per event type
- ✅ Duplicate detection via sent key tracking

### Scene 2: What We Still Need (From Feedback)

**Action Buttons in Event Modal**:
- Open repository in new tab
- Open issue/PR directly (`owner/repo#number`)
- Copy Redis key for debugging

**Historical Event Loading**:
- Load all recent events on page mount
- Don't replay — show current state then stream new arrivals
- Add toggle for "replay mode" vs "live mode"

**Menu System**:
- Reusable navigation component
- Settings/preferences panel
- Replay mode toggle
- Links to Live Story Monitor and Narrative Lattice Weaver

---

## Spiral Deepening: What Invites the Next Cycle

### What We Completed
- Two functional UIs viewing webhook events through different lenses
- Type system connecting events to three-universe model
- Real-time streaming architecture

### What Became Visible
- The need for action buttons (opening GitHub links directly)
- The need for historical loading (not just replay)
- The need for a menu system (navigation and settings)

### What Invites Next
- Session documentation (this very episode)
- Menu system design
- Action button implementation
- Historical loading mode

---

## Relational Commitments

### To Engineers
- Type-safe event handling with `WebhookEventType`
- SSE streaming patterns for real-time UIs
- ResizeObserver patterns for responsive canvas

### To Keepers of Ceremony
- Click-to-view respects the data's depth
- Action buttons honor the work by linking to source
- Universe colors signal perspective consistently

### To Weavers of Story
- Two UIs tell complementary stories about the same events
- Timeline playback transforms data into narrative
- Echo connections reveal narrative causality

### To Community
- Working code at `/live-story-monitor` and `/narrative-lattice`
- Type definitions in `/types/live-story-monitor.ts`
- Stream API at `/api/live-story-monitor/stream`

---

## Four Directions Alignment

**North (Vision)**: See webhook events live as they shape the narrative lattice
**East (Awakening)**: Real-time streaming awakens understanding of event flow
**South (Gathering)**: Two UIs gather different perspectives on same data
**West (Introspection)**: Three-universe model reveals how one event means many things

---

## Open Questions

1. **Historical Loading**: How far back should we load events? Last hour? Last 100? Configurable?
2. **Replay vs Live**: Is replay mode useful for demos, or just confusing?
3. **Menu Persistence**: Should menu preferences persist in localStorage?
4. **Echo Detection**: Current temporal echoes are naive — should semantic similarity be added?
5. **Mobile Experience**: Is the Lattice Visualizer useful on small screens?

---

**Document Created**: 2025-12-17
**Session ID**: 5baaad5e-009c-4947-ae83-68204df888aa
**Direction**: 🟨 East — Vision & Implementation
**Status**: In Progress — Action items pending

*"The first step to understanding is seeing. The first step to seeing is building the window."* ✨
