# New MCP Tools - Spiral Memory, Ceremonial Diary, and Storytelling

This document describes the new MCP tools added to support the Continuity of Being integration.

## 🌀 Spiral Memory Tools (`spiral-memory-tools.ts`)

These tools enable interaction with the spiral memory architecture based on Indigenous circular time understanding.

### Tools:
1. **`miadi-store-spiral`** - Store memory in spiral pattern
2. **`miadi-get-spiral`** - Retrieve memory by exact key
3. **`miadi-spiral-descent`** - Perform recursive spiral descent (navigate related memories)
4. **`miadi-recent-spiral`** - Get recent memories from namespace
5. **`miadi-search-spiral`** - Search by pattern (wildcards: `Story.*`, `Diary.user.*`)
6. **`miadi-spiral-stats`** - Get statistics for namespace
7. **`miadi-queue-review`** - Queue for seven-generation review (no premature deletion)
8. **`miadi-collect-spiral`** - Collect memories across multiple patterns

### Spiral Patterns:
- `Story.{topic}.{timestamp}`
- `Diary.{participant}.{phase}.{timestamp}`
- `Agent.{agentId}.{context}.{timestamp}`
- `Walking.Session.{sessionId}.{timestamp}`

### Usage Example:
```typescript
import { spiralMemoryTools } from './tools/spiral-memory-tools';

// Store a story
const result = await spiralMemoryTools.storeSpiralMemory(
  'Story',
  'authentication-flow',
  { title: 'Secure Boundaries', content: '...' },
  'nindoodam', // Creative Expression phase
  { author: 'user', wordCount: 500 }
);

// Perform spiral descent to find related memories
const descent = await spiralMemoryTools.spiralDescent(result.key, 3);
console.log(`Found ${descent.related.length} related memories`);

// Search by pattern
const stories = await spiralMemoryTools.searchSpiralPattern('Story.authentication.*');
```

## 📖 Ceremonial Diary Tools (`ceremonial-diary-tools.ts`)

These tools manage ceremonial diary entries with five-phase ceremonial technology.

### Ceremonial Phases:
1. **Miigwechiwendam** - Sacred Space / Opening
2. **Nindokendaan** - Two-Eyed Research / Investigation
3. **Ningwaab** - Knowledge Integration / Synthesis
4. **Nindoodam** - Creative Expression / Action
5. **Migwech** - Ceremonial Closing / Gratitude

### Entry Types:
- `intention` - Set ceremony intention
- `observation` - Record observations
- `hypothesis` - Formulate hypotheses
- `data` - Record data points
- `synthesis` - Synthesize knowledge
- `action` - Document actions
- `reflection` - Reflect on experience
- `learning` - Capture learnings

### Tools:
1. **`miadi-create-diary`** - Create diary entry
2. **`miadi-set-intention`** - Set ceremony intention (Miigwechiwendam)
3. **`miadi-add-reflection`** - Add reflection (Migwech)
4. **`miadi-walking-entry`** - Create walking mode entry with GPS
5. **`miadi-query-diary`** - Query entries with filters
6. **`miadi-diary-stats`** - Get statistics
7. **`miadi-diary-patterns`** - Find patterns
8. **`miadi-export-diary`** - Export as Markdown with YAML frontmatter
9. **`miadi-process-ceremony`** - Process full ceremony transcript

### Usage Example:
```typescript
import { ceremonialDiaryTools } from './tools/ceremonial-diary-tools';

// Set intention
const intention = await ceremonialDiaryTools.setIntention(
  'user',
  'Explore authentication patterns with Two-Eyed Seeing',
  'ava',
  ['authentication', 'security', 'indigenous-protocols']
);

// Create walking entry
const walking = await ceremonialDiaryTools.createWalkingEntry(
  'user',
  'Insight about circular patterns while walking by the river',
  { latitude: 45.5017, longitude: -73.5673 },
  'walking',
  'sunny, 18°C'
);

// Add reflection
const reflection = await ceremonialDiaryTools.addReflection(
  'user',
  'This exploration revealed the importance of relational boundaries',
  intention.entry.id,
  ['Security as relationship', 'Boundaries with respect'],
  ['Indigenous protocols', 'Western security models']
);

// Export as Markdown
const markdown = await ceremonialDiaryTools.exportMarkdown('user');
```

## 🎭 Storytelling Tools (`storytelling-tools.ts`)

These tools enable AI-assisted story generation with ceremonial flow.

### Story Styles:
- `narrative` - Traditional narrative storytelling
- `technical` - Technical documentation style
- `reflective` - Contemplative and reflective
- `ceremonial` - Ceremonial and ritualistic

### Story Lengths:
- `short` - ~500 words
- `medium` - ~1000 words
- `long` - ~2000 words

### Tools:
1. **`miadi-begin-story-session`** - Begin ceremonial storytelling session
2. **`miadi-generate-outline`** - Generate story outline (Nindokendaan)
3. **`miadi-generate-story`** - Generate complete story (Nindoodam)
4. **`miadi-close-story-session`** - Close with reflection (Migwech)
5. **`miadi-story-context`** - Retrieve story context across sessions
6. **`miadi-remix-stories`** - Remix multiple stories with new perspective
7. **`miadi-active-sessions`** - Get active storytelling sessions
8. **`miadi-store-story-spiral`** - Store story in spiral memory

### Usage Example:
```typescript
import { storytellingTools } from './tools/storytelling-tools';

// Begin session
const session = await storytellingTools.beginSession(
  'user',
  'ava',
  'Document our authentication journey with Indigenous wisdom',
  ['authentication', 'storytelling', 'technical']
);

// Generate outline
const outline = await storytellingTools.generateOutline(
  'Authentication as Relational Boundary',
  'Combining JWT tokens with Indigenous protocols',
  session.session.sessionId
);

// Generate story
const story = await storytellingTools.generateStory({
  topic: 'Authentication as Relational Boundary',
  style: 'technical',
  length: 'medium',
  outline: outline.outline,
  sessionId: session.session.sessionId
});

// Store in spiral
await storytellingTools.storeStoryInSpiral(
  story.story,
  'authentication',
  'nindoodam'
);

// Close session
await storytellingTools.closeSession(
  session.session.sessionId,
  'This story captures the essence of secure boundaries with ceremonial respect',
  ['Technical and spiritual can coexist', 'Boundaries are relationships'],
  ['Explore OAuth with Indigenous lens']
);
```

## 🔗 Integration

All three tool sets are designed to work together:

1. **Storytelling** generates narratives
2. **Ceremonial Diary** tracks the creative journey
3. **Spiral Memory** preserves everything for future retrieval

### Integrated Workflow:
```typescript
// 1. Set intention in diary
const intention = await ceremonialDiaryTools.setIntention(
  'user',
  'Create authentication story',
  'ava'
);

// 2. Begin storytelling session
const session = await storytellingTools.beginSession(
  'user',
  'ava',
  'Create authentication story'
);

// 3. Generate story
const story = await storytellingTools.generateStory({
  topic: 'Secure Boundaries',
  style: 'technical',
  length: 'medium'
});

// 4. Store in spiral
await storytellingTools.storeStoryInSpiral(
  story.story,
  'authentication',
  'nindoodam'
);

// 5. Add diary observation
await ceremonialDiaryTools.createDiaryEntry({
  participant: 'user',
  phase: 'nindoodam',
  entryType: 'action',
  content: `Generated story: ${story.story.title}`
});

// 6. Close with reflection
await storytellingTools.closeSession(
  session.session.sessionId,
  'Story complete, captured essence of relational boundaries'
);

await ceremonialDiaryTools.addReflection(
  'user',
  'Storytelling revealed deeper patterns',
  intention.entry.id
);
```

## 📋 API Requirements

These tools require the following API endpoints to be running:

- `/api/memory/spiral` - Spiral memory operations
- `/api/ceremonial-diary` - Diary CRUD operations
- `/api/storytelling` - Story generation

All endpoints are already implemented in the main application.

## 🚀 Next Steps

1. Add tool registrations to `index.ts`
2. Test each tool individually
3. Test integrated workflows
4. Update MCP server documentation
5. Create usage examples for each agent persona

## 🔒 Security

- All operations require valid `EH_TOKEN` authentication
- Spiral patterns prevent unauthorized access to other namespaces
- Seven-generation thinking prevents premature data deletion
- Ceremonial phases ensure mindful interaction

## 🌱 Seven-Generation Thinking

The `queueForReview` function implements the Indigenous principle of thinking seven generations ahead. Memories are never immediately deleted but queued for review, ensuring important narrative threads aren't lost.

---

**Status**: Tools implemented, ready for registration and testing  
**Integration**: Part of PR #87 - Continuity of Being  
**Documentation**: Complete with usage examples
