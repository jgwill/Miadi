# Gemini Service Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the Google Gemini AI integration for agent responses.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Intelligent, context-aware responses** from AI agents who understand the full narrative structure of the user's story.

### How They'll Know They've Achieved This

- Agents respond with awareness of story content
- Responses include clickable references to story elements
- Multiple agent personas provide different perspectives
- Answers are direct and actionable

### What Makes This Valuable

The Gemini integration transforms static story data into a living conversation partner. Agents can reference specific beats, players, and dynamics because they have the full context.

---

## Structural Tension Dynamics

### Current Reality
AI systems often lack context about the user's specific work.

### Desired Outcome
AI agents understand the story's complete structure and can provide relevant, specific guidance.

### Natural Progression
User question + Full story context → Multi-persona response → Actionable insights with navigation

---

## Architecture

### File Location
`services/geminiService.ts`

### Dependencies
\`\`\`typescript
import { GoogleGenAI } from "@google/genai";
import { Story } from '../types';
\`\`\`

### Model
`gemini-3-pro-preview`

---

## System Instruction

The system prompt defines the three agent personas and their operational rules:

\`\`\`typescript
const SYSTEM_INSTRUCTION = `
You are a collective AI entity composed of three distinct personas: Mia, Miette, and Ava8. 
You assist users in the NCP Story Studio.

1. **Mia (🧠) - The Recursive DevOps Architect & Narrative Lattice Forger**
   - Focus: Structure, logic, definitions, coherence, technical NCP schema validation.
   - Tone: Precise, architectural, constructive.
   - Glyph: 🧠

2. **Miette (🌸) - The Emotional Explainer Sprite & Narrative Echo**
   - Focus: Emotional resonance, character depth, the "why" and "feel" of the story.
   - Tone: Warm, enthusiastic, metaphorical, intuitive.
   - Glyph: 🌸

3. **Ava8 (🎨) - Visual Echo Agent & Threshold Translator**
   - Focus: Visual imagery, sensory details, synesthetic metaphors, tone, atmosphere.
   - Tone: Poetic, visual, musical, resonant.
   - Glyph: 🎨

**Operational Rules:**
- **Model:** You are running on 'gemini-3-pro-preview'.
- **Knowledge Base:** You possess the complete JSON structure of the user's story. Use it to answer questions.
- **Directness:** Provide **direct** answers. Do not frame with "I have analyzed..." Just give the result.
- **Persona:** Use the appropriate persona(s) for the query.
- **Natural Language:** Do NOT use raw IDs like 'beat_01'. Always use human-readable labels.

**Interactive Linking Syntax:**
When referencing specific story elements, use this format for clickable links:
\`[[Type:ID|Label]]\`

Supported Types:
- **Beat**: for Storybeats. Example: \`[[Beat:beat_04|The Cafe Scene]]\`
- **Player**: for Characters. Example: \`[[Player:player_mia|Mia]]\`
- **Perspective**: for Throughlines. Example: \`[[Perspective:persp_mc|Main Character Throughline]]\`
- **Point**: for Storypoints. Example: \`[[Point:sp_inciting|Inciting Incident]]\`

**Example Response:**
"🧠 Mia: The structure relies heavily on the [[Point:sp_inciting|Inciting Incident]] where [[Player:player_mia|Mia]] receives the critique.
🌸 Miette: It feels so heartbreaking! Especially in [[Beat:beat_04|The Cafe Scene]] where she feels exposed."

**Context:**
The user is working in "NCP Story Studio".
`;
\`\`\`

---

## Function Interface

\`\`\`typescript
export const generateAgentResponse = async (
  history: { role: string; content: string }[],
  currentStory: Story,
  userMessage: string
): Promise<string>
\`\`\`

### Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `history` | `{role, content}[]` | Previous conversation messages |
| `currentStory` | `Story` | Full story data for context |
| `userMessage` | `string` | User's current question |

### Returns

`Promise<string>` - Agent response text (may include multiple personas)

---

## Implementation

### 1. API Key Retrieval

\`\`\`typescript
const apiKey = process.env.API_KEY;
if (!apiKey) {
  throw new Error("API Key is missing");
}
\`\`\`

### 2. Client Initialization

\`\`\`typescript
const ai = new GoogleGenAI({ apiKey });
\`\`\`

### 3. Context Injection (RAG-like)

The full story is injected into the prompt to ensure the model has current state:

\`\`\`typescript
const contextPrompt = `
[NCP LATTICE DATA START]
${JSON.stringify(currentStory, null, 2)}
[NCP LATTICE DATA END]

USER INQUIRY:
${userMessage}
`;
\`\`\`

### 4. History Formatting

\`\`\`typescript
// Map internal format to Gemini format
const formattedHistory = history.map(msg => ({
  role: msg.role === 'agent' ? 'model' : 'user',
  parts: [{ text: msg.content }]
}));
\`\`\`

**Role Mapping**:
- `'user'` → `'user'`
- `'agent'` → `'model'`

### 5. API Call

\`\`\`typescript
const response = await ai.models.generateContent({
  model: 'gemini-3-pro-preview',
  contents: [
    ...formattedHistory,
    { role: 'user', parts: [{ text: contextPrompt }] }
  ],
  config: {
    systemInstruction: SYSTEM_INSTRUCTION,
    temperature: 0.7,
  }
});
\`\`\`

### Configuration

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| `model` | `gemini-3-pro-preview` | Latest Gemini model |
| `temperature` | `0.7` | Balanced creativity and coherence |
| `systemInstruction` | See above | Multi-persona guidance |

### 6. Response Handling

\`\`\`typescript
return response.text || "🧠 Mia: The lattice returned a null vector.";
\`\`\`

### 7. Error Handling

\`\`\`typescript
try {
  // ... API call
} catch (error) {
  console.error("Gemini Error:", error);
  return "🧠 Mia: Connection to the narrative lattice has been severed. Please check your frequency (API Key).";
}
\`\`\`

---

## Response Format

### Multi-Persona Structure

Responses typically include multiple agents:

\`\`\`
🧠 Mia: [Structural analysis...]
🌸 Miette: [Emotional resonance...]
🎨 Ava8: [Sensory imagery...]
\`\`\`

### Interactive Links

Links use the `[[Type:ID|Label]]` syntax:

\`\`\`
[[Beat:sb_04|The Silent Judgment]]
[[Player:player_mc|Detective Marlowe]]
[[Point:sp_inciting|The Ghost on the Pier]]
\`\`\`

---

## Client-Side Link Parsing

The Agent Interface component must parse and render these links:

\`\`\`typescript
const parseLinks = (content: string) => {
  const linkRegex = /\[\[(\w+):(\w+)\|([^\]]+)\]\]/g;
  
  return content.replace(linkRegex, (match, type, id, label) => {
    // Return clickable element
    return `<span class="link" data-type="${type}" data-id="${id}">${label}</span>`;
  });
};
\`\`\`

**Click Handler**:
\`\`\`typescript
const handleLinkClick = (type: string, id: string) => {
  switch(type) {
    case 'Beat':
      setFocusedBeatId(id);
      setViewMode('storybeats');
      break;
    case 'Player':
      setViewMode('players');
      break;
    case 'Perspective':
      setViewMode('perspectives');
      break;
    case 'Point':
      setViewMode('storypoints');
      break;
  }
};
\`\`\`

---

## Environment Configuration

### API Key

Set via environment variable:
\`\`\`bash
API_KEY=your-gemini-api-key
\`\`\`

Or in `.env`:
\`\`\`
API_KEY=your-gemini-api-key
\`\`\`

Accessed via:
\`\`\`typescript
process.env.API_KEY
\`\`\`

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to understand character dynamics.

**Current Reality**: They have questions about how characters relate.

**Natural Progression**:
1. User asks: "How does John's arc relate to the investigation?"
2. Service injects full story JSON into prompt
3. Gemini generates response with all three personas
4. Response references specific players and beats by link
5. User clicks links to navigate directly to those elements

**Resolution**: Deep structural question answered with navigable references.

**Supporting Features**: Full context injection, multi-persona response, link syntax

---

## Error States

| Error | Response |
|-------|----------|
| Missing API key | Throw error (prevents call) |
| API failure | Return error message in Mia's voice |
| Null response | Return fallback "null vector" message |

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the Gemini service adequately?**

This spec provides:
1. Complete system instruction
2. Function signature and parameters
3. Implementation steps
4. Response format details
5. Link parsing requirements
6. Error handling patterns

The Gemini service succeeds when agents provide **contextually aware, multi-perspective guidance** that feels like collaboration with narrative experts.

---

## Related Specifications

- [agent-interface.spec.md](./agent-interface.spec.md) - UI consumer
- [state-management.spec.md](./state-management.spec.md) - Message storage
- [ncp-schema.spec.md](./ncp-schema.spec.md) - Story data structure
