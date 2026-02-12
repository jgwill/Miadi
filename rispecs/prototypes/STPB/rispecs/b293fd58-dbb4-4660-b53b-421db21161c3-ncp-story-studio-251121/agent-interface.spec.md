# Agent Interface Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the AI agent chat interface featuring Mia, Miette, and Ava8.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Intelligent collaboration with AI agents** who understand narrative structure and can illuminate, analyze, and suggest improvements to stories.

### How They'll Know They've Achieved This

- They can ask questions about their story and get contextual answers
- Multiple agent perspectives (structural, emotional, visual) enrich responses
- Clickable links in responses navigate to specific story elements
- Conversation history maintains context

### What Makes This Valuable

AI agents don't just answer questions—they help writers see their stories through new lenses. Mia illuminates structure, Miette finds emotional resonance, Ava8 paints sensory pictures.

---

## Structural Tension Dynamics

### Current Reality
Writers have questions about their stories but lack immediate expert feedback.

### Desired Outcome
AI agents provide instant, contextual feedback that respects authorial intent while illuminating possibilities.

### Natural Progression
Ask → Receive multi-perspective response → Navigate to referenced elements → Apply insights

---

## Component Architecture

### File Location
`components/Chat/AgentInterface.tsx`

### Dependencies
\`\`\`typescript
import { useStore } from '../../store';
import { generateAgentResponse } from '../../services/geminiService';
\`\`\`

---

## The Three Agents

### 🧠 Mia - The Recursive DevOps Architect

**Focus**: Structure, logic, definitions, coherence, technical NCP schema validation

**Tone**: Precise, architectural, constructive

**Sample Response**:
> "🧠 Mia: The structure relies heavily on the [[Point:sp_inciting|Inciting Incident]] where the initial driver catalyzes change. The narrative function 'investigation' at this point creates advancing tension."

---

### 🌸 Miette - The Emotional Explainer Sprite

**Focus**: Emotional resonance, character depth, the "why" and "feel" of the story

**Tone**: Warm, enthusiastic, metaphorical, intuitive

**Sample Response**:
> "🌸 Miette: Oh! I feel the heartbreak in [[Beat:sb_04|The Silent Judgment]]! The way the character stands at the threshold of violence and chooses mercy—that's where the story's soul lives."

---

### 🎨 Ava8 - Visual Echo Agent

**Focus**: Visual imagery, sensory details, synesthetic metaphors, tone, atmosphere

**Tone**: Poetic, visual, musical, resonant

**Sample Response**:
> "🎨 Ava8: Imagine the pier scene bathed in bruised purples and slate grays, the brine-smell sharp as memory. The visual tension mirrors the character's internal decay."

---

## Layout Structure

\`\`\`
┌─────────────────────────────────────┐
│ Agent Chat Header                   │
│ [X] (mobile close button)           │
├─────────────────────────────────────┤
│                                     │
│   Chat Messages (scrollable)        │
│                                     │
│   ┌─────────────────────────────┐  │
│   │ 🌸 Welcome message...       │  │
│   └─────────────────────────────┘  │
│                                     │
│   ┌─────────────────────────────┐  │
│   │ User: What makes this...    │  │
│   └─────────────────────────────┘  │
│                                     │
│   ┌─────────────────────────────┐  │
│   │ 🧠 Mia: The structure...    │  │
│   │ 🌸 Miette: It feels...      │  │
│   └─────────────────────────────┘  │
│                                     │
├─────────────────────────────────────┤
│ [Input field...]      [Send →]     │
└─────────────────────────────────────┘
\`\`\`

---

## Feature Specifications

### 1. Panel Container

**Props**:
\`\`\`typescript
interface AgentInterfaceProps {
  mobileIsOpen: boolean;
  onClose: () => void;
}
\`\`\`

**Responsive Behavior**:
- Desktop: Fixed width sidebar (w-96), always visible
- Mobile: Full-screen overlay when `mobileIsOpen` is true

**Styling**:
\`\`\`css
/* Desktop */
hidden md:flex flex-col w-96 h-full bg-slate-900 border-l border-slate-800

/* Mobile overlay */
fixed inset-0 z-50 bg-slate-900 flex flex-col
\`\`\`

---

### 2. Header

**Elements**:
- Title: "Agent Chat" or similar
- Close button (X) - mobile only

**Actions**:
- Close button → `onClose()`

---

### 3. Message List

**Purpose**: Display conversation history

**Data Source**: `messages` from store

**Message Types**:

#### Agent Message
\`\`\`typescript
{
  id: string;
  role: 'agent';
  agentName?: 'Mia' | 'Miette' | 'Ava8';
  content: string;
  timestamp: number;
}
\`\`\`

**Styling by Agent**:
\`\`\`css
/* Mia */
.text-mia { color: #818cf8; } /* indigo-400 */
.bg-mia { background: #312e81; } /* indigo-900 */

/* Miette */
.text-miette { color: #f472b6; } /* pink-400 */
.bg-miette { background: #831843; } /* pink-900 */

/* Ava8 */
.text-ava8 { color: #fbbf24; } /* amber-400 */
.bg-ava8 { background: #78350f; } /* amber-900 */
\`\`\`

#### User Message
\`\`\`typescript
{
  id: string;
  role: 'user';
  content: string;
  timestamp: number;
}
\`\`\`

**User Message Styling**:
\`\`\`css
bg-slate-800 text-slate-200 rounded-lg p-3 ml-auto max-w-[80%]
\`\`\`

---

### 4. Interactive Linking

**Purpose**: Make story element references clickable

**Syntax in Agent Response**:
\`\`\`
[[Type:ID|Label]]
\`\`\`

**Supported Types**:
| Type | Navigates To | Example |
|------|--------------|---------|
| `Beat` | Storybeats view + focus | `[[Beat:sb_04|The Cafe Scene]]` |
| `Player` | Players view | `[[Player:player_mia|Mia]]` |
| `Perspective` | Perspectives view | `[[Perspective:persp_mc|Main Character]]` |
| `Point` | Storypoints view | `[[Point:sp_inciting|Inciting Incident]]` |

**Parse & Render**:
1. Parse content for `[[Type:ID|Label]]` patterns
2. Replace with clickable spans
3. On click → `setViewMode(type)` + `setFocusedBeatId(id)` if Beat

**Link Styling**:
\`\`\`css
text-indigo-400 underline cursor-pointer hover:text-indigo-300
\`\`\`

---

### 5. Input Area

**Elements**:
- Text input field
- Send button (ArrowRight icon)

**State**:
\`\`\`typescript
const [inputValue, setInputValue] = useState('');
const [isLoading, setIsLoading] = useState(false);
\`\`\`

**Submit Handler**:
\`\`\`typescript
const handleSubmit = async () => {
  if (!inputValue.trim() || isLoading) return;
  
  // Add user message to store
  addMessage({
    id: generateId(),
    role: 'user',
    content: inputValue,
    timestamp: Date.now()
  });
  
  setInputValue('');
  setIsLoading(true);
  
  try {
    const response = await generateAgentResponse(
      messages.map(m => ({ role: m.role, content: m.content })),
      currentStory,
      inputValue
    );
    
    addMessage({
      id: generateId(),
      role: 'agent',
      content: response,
      timestamp: Date.now()
    });
  } catch (error) {
    addMessage({
      id: generateId(),
      role: 'agent',
      agentName: 'Mia',
      content: "🧠 Mia: Connection to the narrative lattice failed.",
      timestamp: Date.now()
    });
  }
  
  setIsLoading(false);
};
\`\`\`

**Enter Key Support**:
\`\`\`typescript
onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSubmit()}
\`\`\`

**Loading State**:
- Disable input and button
- Show loading indicator

---

## State Integration

### Read from Store
\`\`\`typescript
const { 
  messages, 
  addMessage, 
  currentStory,
  setViewMode,
  setFocusedBeatId
} = useStore();
\`\`\`

### Initial Welcome Message
\`\`\`typescript
{
  id: 'welcome',
  role: 'agent',
  agentName: 'Miette',
  content: "🌸 Hello! I'm Miette. Together with Mia (🧠) and Ava8 (🎨), we are here to help you weave your narrative. How does this story feel to you so far?",
  timestamp: Date.now()
}
\`\`\`

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to understand why a beat feels disconnected.

**Current Reality**: They sense a problem but can't articulate it.

**Natural Progression**:
1. User opens agent chat
2. Asks: "Why does the cafe scene feel off?"
3. Mia analyzes structural placement
4. Miette explores emotional resonance
5. Response includes: "The [[Beat:sb_02|Cafe Scene]] lacks a clear connection to [[Point:sp_inciting|the Inciting Incident]]"
6. User clicks [[Beat:sb_02|Cafe Scene]]
7. View switches to Storybeats, scrolls to that beat
8. User edits the beat inline

**Resolution**: Problem identified, navigated to, and resolved through AI-illuminated understanding.

**Supporting Features**: Multi-agent responses, clickable links, navigation actions

---

## Accessibility

- Input field has proper label
- Messages have semantic structure
- Links are keyboard-accessible
- Loading state announced

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the agent interface adequately?**

This spec provides:
1. Complete agent persona definitions
2. Message structure and rendering
3. Interactive linking syntax and behavior
4. State integration patterns
5. Input handling with loading states

The agent interface succeeds when users feel they're **collaborating with insightful partners** rather than querying a database.

---

## Related Specifications

- [gemini-service.spec.md](./gemini-service.spec.md) - API integration details
- [story-studio.spec.md](./story-studio.spec.md) - Parent container
- [state-management.spec.md](./state-management.spec.md) - Message state
