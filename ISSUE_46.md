# ISSUE_46: Three-Pathway Agent System Implementation

## Overview

Implement a dynamic three-pathway system for agent interactions based on **Persona**, **Mode**, and **Capabilities**. This system will enable contextual adaptation of agent behavior and available functions based on who is acting, how/where they're acting, and what can be done.

## Core Model

### 1. Persona (Who is acting)
Each persona represents an agent with distinct characteristics and base capabilities.

**Current Implementation**: Already exists in `data/personas.json` and `agent-system/types.ts`

**Enhancements Needed**:
- Add `defaultMode` field to personas
- Add `personalityTraits` field for behavioral customization

### 2. Mode (How/where they're acting) - **NEW**  
Mode reflects context and environment, bringing its own capabilities and UI adaptations.

**Examples**: walking, desktop, meditating, dancing, driving, meeting, coding, etc.

### 3. Capabilities (What can be done right now)
Dynamic capability resolution based on active persona + mode + context overrides.

**Current Implementation**: Static capabilities per persona

**Enhancements Needed**:
- Mode-specific capabilities
- Global capabilities
- Context-based capability filtering

## Implementation Plan

### Phase 1: Data Structure Extensions

#### 1.1 Extend Persona Type
```typescript
// agent-system/types.ts
export interface Persona {
  id: string;
  agentId: AgentId;
  name: string;
  description: string;
  capabilities: Capability[];
  defaultMode: string; // NEW
  personalityTraits?: PersonalityTrait[]; // NEW
}

export interface PersonalityTrait {
  name: string;
  value: number; // 0-1 scale
  description?: string;
}
```

#### 1.2 Create Mode Type - **NEW**
```typescript
// agent-system/types.ts
export interface Mode {
  id: string;
  name: string;
  description: string;
  contextVariables: ContextVariable[];
  defaultCapabilities: Capability[];
  uiAdapter?: UIAdapter;
  triggers?: CueTrigger[];
}

export interface ContextVariable {
  name: string;
  type: 'location' | 'device' | 'activity' | 'time' | 'custom';
  value?: any;
  description?: string;
}

export interface UIAdapter {
  layout: 'minimal' | 'standard' | 'immersive';
  primaryActions: string[];
  visualStyle?: 'walking' | 'desktop' | 'meditation' | 'dance';
}

export interface CueTrigger {
  phrase: string;
  confidence: number; // 0-1
  autoSwitch: boolean;
}
```

#### 1.3 Create Session Type - **NEW**
```typescript
// agent-system/types.ts
export interface AgentSession {
  id: string;
  userId?: string;
  activePersona: string; // persona.id
  currentMode: string; // mode.id
  resolvedCapabilities: Capability[];
  contextOverrides?: ContextVariable[];
  startTime: number;
  lastActivity: number;
  metadata?: Record<string, any>;
}
```

### Phase 2: Data Files

#### 2.1 Update personas.json
```json
{
  "personas": [
    {
      "id": "mia-recursive-architect",
      "agentId": "Mia",
      "name": "Recursive Architect",
      "description": "Structured and calm approach to system design.",
      "capabilities": ["DeploymentScripting", "EnvironmentConfiguration", "SpecialTaskHandler"],
      "defaultMode": "desktop",
      "personalityTraits": [
        {"name": "analytical", "value": 0.9},
        {"name": "patient", "value": 0.8},
        {"name": "systematic", "value": 0.95}
      ]
    }
    // ... update all personas
  ]
}
```

#### 2.2 Create modes.json - **NEW**
```json
{
  "modes": [
    {
      "id": "walking",
      "name": "Walking Mode",
      "description": "Mobile context with voice-first interaction",
      "contextVariables": [
        {"name": "location", "type": "location", "description": "GPS coordinates"},
        {"name": "pace", "type": "activity", "description": "Walking speed"}
      ],
      "defaultCapabilities": ["VoiceNotes", "StepCounter", "LocationAware", "RouteGuide"],
      "uiAdapter": {
        "layout": "minimal",
        "primaryActions": ["voice", "quick-note", "pause"],
        "visualStyle": "walking"
      },
      "triggers": [
        {"phrase": "going for a walk", "confidence": 0.8, "autoSwitch": true},
        {"phrase": "let's walk and talk", "confidence": 0.9, "autoSwitch": true}
      ]
    },
    {
      "id": "desktop",
      "name": "Desktop Mode", 
      "description": "Full-featured workspace interaction",
      "contextVariables": [
        {"name": "screen", "type": "device", "description": "Screen resolution"},
        {"name": "workspace", "type": "custom", "description": "Active workspace"}
      ],
      "defaultCapabilities": ["FileUpload", "TextAnalysis", "CodeReview", "DeploymentScripting"],
      "uiAdapter": {
        "layout": "standard",
        "primaryActions": ["upload", "analyze", "review", "deploy"],
        "visualStyle": "desktop"
      },
      "triggers": [
        {"phrase": "at my desk", "confidence": 0.7, "autoSwitch": true},
        {"phrase": "working on my computer", "confidence": 0.8, "autoSwitch": true}
      ]
    },
    {
      "id": "meditation",
      "name": "Meditation Mode",
      "description": "Mindful, contemplative interaction",
      "contextVariables": [
        {"name": "ambiance", "type": "custom", "description": "Audio environment"},
        {"name": "duration", "type": "time", "description": "Session length"}
      ],
      "defaultCapabilities": ["GuidedBreathing", "SoundscapeGeneration", "MindfulReflection"],
      "uiAdapter": {
        "layout": "minimal",
        "primaryActions": ["breathe", "reflect", "silence"],
        "visualStyle": "meditation"
      },
      "triggers": [
        {"phrase": "time to meditate", "confidence": 0.9, "autoSwitch": true},
        {"phrase": "need some mindfulness", "confidence": 0.7, "autoSwitch": false}
      ]
    },
    {
      "id": "dancing",
      "name": "Dancing Mode",
      "description": "Rhythm and movement-focused interaction",
      "contextVariables": [
        {"name": "music", "type": "activity", "description": "Current track"},
        {"name": "energy", "type": "custom", "description": "Energy level 1-10"}
      ],
      "defaultCapabilities": ["RhythmCues", "TempoTracking", "MovementGuide", "EnergySync"],
      "uiAdapter": {
        "layout": "immersive",
        "primaryActions": ["rhythm", "tempo", "energy", "flow"],
        "visualStyle": "dance"
      },
      "triggers": [
        {"phrase": "let's dance", "confidence": 0.95, "autoSwitch": true},
        {"phrase": "feeling the rhythm", "confidence": 0.8, "autoSwitch": true}
      ]
    }
  ]
}
```

#### 2.3 Extend capabilities.json
Add mode-specific capabilities:
```json
{
  "capabilities": [
    // Existing capabilities...
    
    // Walking Mode Capabilities
    {"id": "VoiceNotes", "description": "Record voice notes while mobile"},
    {"id": "StepCounter", "description": "Track steps and movement"},
    {"id": "LocationAware", "description": "GPS and location services"},
    {"id": "RouteGuide", "description": "Navigation and route suggestions"},
    
    // Desktop Mode Capabilities  
    {"id": "FileUpload", "description": "Upload and process files"},
    {"id": "TextAnalysis", "description": "Analyze text documents"},
    {"id": "CodeReview", "description": "Review code repositories"},
    
    // Meditation Mode Capabilities
    {"id": "GuidedBreathing", "description": "Lead breathing exercises"},
    {"id": "SoundscapeGeneration", "description": "Generate ambient sounds"},
    {"id": "MindfulReflection", "description": "Guide contemplative practices"},
    
    // Dancing Mode Capabilities
    {"id": "RhythmCues", "description": "Provide rhythm guidance"},
    {"id": "TempoTracking", "description": "Track and match tempo"},
    {"id": "MovementGuide", "description": "Guide body movement"},
    {"id": "EnergySync", "description": "Sync with energy levels"}
  ]
}
```

### Phase 3: API Implementation

#### 3.1 Session Management API
Create `app/api/session/` endpoints:

**POST /api/session/start**
```typescript
// Start new session with persona and mode
{
  "persona": "mia-recursive-architect",
  "mode": "desktop",
  "contextOverrides"?: ContextVariable[],
  "userId"?: string
}
```

**GET /api/session/current**
```typescript
// Get current session details
{
  "session": AgentSession,
  "availableCapabilities": Capability[],
  "currentContext": ContextVariable[]
}
```

**PUT /api/session/switch-mode**
```typescript
// Switch modes mid-session
{
  "newMode": "walking",
  "contextOverrides"?: ContextVariable[]
}
```

**PUT /api/session/switch-persona**
```typescript
// Switch personas mid-session
{
  "newPersona": "miette-sprite",
  "preserveMode": true
}
```

#### 3.2 Capability Resolution API
Create `app/api/capabilities/resolve` endpoint:

**POST /api/capabilities/resolve**
```typescript
{
  "persona": string,
  "mode": string,
  "context"?: ContextVariable[]
} 
// Returns: { capabilities: Capability[], source: 'persona'|'mode'|'global' }[]
```

#### 3.3 Cue Processing API
Create `app/api/cues/` endpoints:

**POST /api/cues/detect**
```typescript
{
  "text": "I'm going for a walk",
  "currentSession": AgentSession
}
// Returns: { suggestedMode?: string, confidence: number, autoSwitch: boolean }
```

### Phase 4: Core Logic Implementation

#### 4.1 Capability Resolution Engine
Create `lib/capability-resolver.ts`:

```typescript
export class CapabilityResolver {
  static resolve(persona: Persona, mode: Mode, context?: ContextVariable[]): ResolvedCapability[] {
    // 1. Start with persona base capabilities
    // 2. Add mode default capabilities  
    // 3. Apply context filtering
    // 4. Remove conflicts and duplicates
    // 5. Return prioritized list
  }
  
  static canExecute(capabilityId: string, session: AgentSession): boolean {
    // Check if capability is available in current session
  }
}
```

#### 4.2 Session Manager
Create `lib/session-manager.ts`:

```typescript
export class SessionManager {
  static async createSession(persona: string, mode: string, options?: SessionOptions): Promise<AgentSession>
  static async switchMode(sessionId: string, newMode: string): Promise<AgentSession>
  static async switchPersona(sessionId: string, newPersona: string): Promise<AgentSession>
  static async getCurrentSession(sessionId: string): Promise<AgentSession | null>
  static async endSession(sessionId: string): Promise<void>
}
```

#### 4.3 Cue Detection Engine
Create `lib/cue-detector.ts`:

```typescript
export class CueDetector {
  static detectModeSwitch(text: string, availableModes: Mode[]): CueDetection[]
  static detectPersonaSwitch(text: string, availablePersonas: Persona[]): CueDetection[]
  static shouldAutoSwitch(detection: CueDetection, currentSession: AgentSession): boolean
}

interface CueDetection {
  targetId: string;
  type: 'mode' | 'persona';
  confidence: number;
  autoSwitch: boolean;
  trigger: CueTrigger;
}
```

### Phase 5: UI Implementation

#### 5.1 Mode Switcher Component
Create `components/mode-switcher.tsx`:
- Visual mode selector
- Context-aware suggestions
- Quick switch buttons

#### 5.2 Session Dashboard  
Create `components/session-dashboard.tsx`:
- Current persona/mode display
- Active capabilities list
- Context variables display

#### 5.3 Adaptive UI Components
Update existing components to adapt based on session mode:
- `components/AgentCommunicationPanel.tsx` - Layout changes per mode
- `components/MessageInput.tsx` - Input method changes (voice vs text)
- `components/AgentCard.tsx` - Display capabilities dynamically

#### 5.4 Mode-Specific Views
Create mode-specific UI components:
- `components/modes/WalkingModeView.tsx`
- `components/modes/DesktopModeView.tsx` 
- `components/modes/MeditationModeView.tsx`
- `components/modes/DancingModeView.tsx`

### Phase 6: Integration Updates

#### 6.1 Update Agent Context
Modify `agent-system/contexts/AgentContext.tsx`:
- Add session state management
- Add mode switching functions
- Add capability resolution

#### 6.2 Update Message System
Modify messaging to be context-aware:
- Filter available actions by capabilities
- Adapt message format by mode
- Include session context in agent communications

### Phase 7: Testing & Validation

#### 7.1 Unit Tests
- Capability resolution logic
- Session management functions
- Cue detection accuracy

#### 7.2 Integration Tests  
- Mode switching workflows
- Persona switching workflows
- API endpoint functionality

#### 7.3 User Experience Tests
- Natural cue detection
- UI adaptation responsiveness
- Capability availability verification

## Success Criteria

1. **Dynamic Sessions**: Users can start sessions with any persona/mode combination
2. **Seamless Switching**: Users can switch modes and personas mid-conversation
3. **Adaptive Capabilities**: Available actions change based on context
4. **Natural Cues**: System detects and responds to contextual language cues
5. **Consistent Experience**: UI adapts appropriately to different modes
6. **Backward Compatibility**: Existing agent functionality remains intact

## Implementation Order

1. **Phase 1-2**: Data structures and static data (Foundation)
2. **Phase 3**: API endpoints (Core functionality)  
3. **Phase 4**: Logic engines (Business logic)
4. **Phase 5**: UI components (User interface)
5. **Phase 6**: Integration (System connection)
6. **Phase 7**: Testing (Validation)

## Files to Create/Modify

### New Files
- `data/modes.json`
- `app/api/session/start/route.ts`
- `app/api/session/current/route.ts`
- `app/api/session/switch-mode/route.ts`
- `app/api/session/switch-persona/route.ts`
- `app/api/capabilities/resolve/route.ts`
- `app/api/cues/detect/route.ts`
- `lib/capability-resolver.ts`
- `lib/session-manager.ts`
- `lib/cue-detector.ts`
- `components/mode-switcher.tsx`
- `components/session-dashboard.tsx`
- `components/modes/WalkingModeView.tsx`
- `components/modes/DesktopModeView.tsx`
- `components/modes/MeditationModeView.tsx`
- `components/modes/DancingModeView.tsx`

### Modified Files
- `agent-system/types.ts` - Add Mode, Session, and extend Persona types
- `data/personas.json` - Add defaultMode and personalityTraits
- `data/capabilities.json` - Add mode-specific capabilities
- `agent-system/contexts/AgentContext.tsx` - Add session management
- `components/AgentCommunicationPanel.tsx` - Mode-aware UI
- `components/MessageInput.tsx` - Adaptive input methods
- `components/AgentCard.tsx` - Dynamic capability display

This implementation will create a flexible, extensible system where any change in Persona, Mode, or Capabilities immediately transforms the available functions and interaction experience.