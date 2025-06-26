
# Project Roadmap: Agent Communication System

## Core Functionality

*   [x] Basic React App Setup (TypeScript, Tailwind CSS)
*   [x] Agent Data Modeling (`types.ts`, `constants.ts`)
*   [x] Agent State Management (`AgentContext.tsx`)
*   [x] Message & Conversation State Management (`MessageContext.tsx`)
*   [x] Display Agent List (`AgentList.tsx`, `AgentCard.tsx`)
*   [x] Dynamic Capability Management UI (`CapabilityManager.tsx`, `AgentCard.tsx`)
*   [x] Direct Message Exchange (`AgentCommunicationPanel.tsx`, `ConversationView.tsx`, `MessageInput.tsx`)
*   [x] Broadcast Message Functionality
*   [x] Expressive/Poetic Messaging (Metadata & UI)
*   [x] Basic Message Validation (e.g., non-empty)
*   [x] Simulated Rate Limiting
*   [x] System Notifications (`NotificationArea.tsx`)
*   [x] Display Imported Stories (`StoryDisplay.tsx`)
*   [x] UI to select current acting agent.

## Advanced Features & Refinements

*   [x] **Typing Indicators**
*   [x] **Read Receipts**
*   [x] **Markdown Message Rendering**
*   [x] **Enhanced Conceptual UI & System Design for Audio/Ritual Features (inspired by TTS interfaces)**
    *   [x] Define Agent Voice Profiles (type and initial data)
    *   [x] Implement UI for editing Agent Voice Profiles (`VoiceProfileEditor.tsx`)
    *   [x] Mock service for saving Voice Profiles (e.g., to Redis - `voiceProfileService.ts`)
    *   [x] Client-side voice profile preview in editor (Web Speech API)
*   [*] **Capability Negotiation Logic**: 
    *   [x] Minimal demonstration: UI feedback (warning) in `MessageInput` based on keywords in message content and target agent's capabilities.
*   [ ] **Group Chat Channels**: Extend beyond direct and broadcast to support named group chats with multiple specific agents.
*   [ ] **Persistent State**: Integrate `localStorage` or a mock backend to persist agent changes and conversations across sessions.
*   [ ] **Advanced Search/Filter**: Allow searching for agents by name or capability, filtering conversations.
*   [ ] **Message Editing/Deletion**: Add functionality to edit or delete sent messages (with appropriate UI cues).
*   [ ] **Persona Management API & Monitor**: CRUD endpoints for personas and a dashboard to observe them.
*   [ ] **Capability Specs & Persona Linkage**: JSON-based capability definitions with personas referencing their skills.
*   [ ] **User Authentication (Conceptual)**: If extended, add a layer for user login to associate with a primary agent.
*   [ ] **Theme Customization**: Allow users to switch between light/dark themes or accent colors.
*   [ ] **Internationalization (i18n)**: Support for multiple UI languages, as hinted by Scene 13.
*   [ ] **Enhanced Recursive Reflection UI**: Visually represent conversation loops or thematic returns more explicitly.
*   [ ] **Accessibility (A11y) Audit & Improvements**: Ensure the application is usable by people with disabilities.
*   [ ] **Unit & Integration Tests**: Implement a testing suite for components and context logic.

## Future Vision / "Blue Sky"

*   [ ] **Gemini API Integration**: For features like AI-assisted message drafting, summarization, or agent response simulation based on capabilities and personality (if project scope expands to include actual AI generation). Also, for powering the TTS capabilities conceptually outlined in the Audio/Ritual features.
*   [ ] **Real-time Collaboration Backend**: Replace simulated logic with a real-time backend (e.g., Firebase, Socket.io) for multi-user interaction.
*   [ ] **Visual Narrative Graph**: A D3.js or similar visualization of how conversations and narrative threads connect agents and stories.
*   [ ] **Plugin System for Agent Capabilities**: Allow new capabilities to be "plugged in" with associated UI or logic handlers.

**Legend**:
*   `[ ]` Planned
*   `[*]` In Progress
*   `[x]` Completed
