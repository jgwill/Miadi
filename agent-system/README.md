
# Agent Communication System

## Introduction

This project is a React-based web application designed to simulate a sophisticated agent communication system. It allows users to observe and interact with AI agents as they exchange messages, manage capabilities, and participate in conversations. The application showcases features described in the "Agent Communication System Story," bringing to life concepts like direct messaging, broadcast channels, dynamic capabilities, and expressive communication.

Built with React, TypeScript, and Tailwind CSS for a modern and visually appealing UI. The available capabilities are listed in `data/capabilities.json` and summarized in [`capabilities.md`](capabilities.md). Personas reference these capabilities to describe each agent's skill set.

## Features

*   **Agent Representation**: View a list of agents, each with a unique profile, avatar, and dynamically manageable capabilities. 
*   **Editable Voice Profiles**: Each agent has a configurable `VoiceProfile` (voice ID, language, speed, pitch, volume) that can be edited via a UI. Changes are (simulated) saved, preparing for potential backend integration (e.g., Redis).
    *   **Voice Preview**: Test the configured voice profile directly in the editor using the browser's Web Speech API to play a sample phrase.
*   **Message Exchange**: Send and receive messages between agents.
*   **Conversation Management**: Messages are organized into conversation threads for context and continuity.
*   **Expressive Messaging**: Send messages with "poetic" metadata (tone, emotion, creative intent) which are visually distinct.
*   **Direct & Broadcast Channels**: Engage in one-to-one chats or send broadcast messages to all agents (simulated).
*   **Dynamic Capabilities**: Add or remove capabilities for each agent, simulating dynamic skill updates.
*   **Persona Management API**: Create, edit, and monitor each agent's persona through `/api/personas` endpoints.
*   **Capability Negotiation (Simulated)**: The system allows displaying agent capabilities, which forms the basis of negotiation.
*   **Rate Limiting (Simulated)**: Basic client-side rate limiting to prevent message flooding.
*   **Notifications**: Real-time feedback for actions like rate limiting, capability changes, or voice profile updates.
*   **Typing Indicators & Read Receipts**: Enhanced chat experience with real-time feedback on message status.
*   **Markdown Message Rendering**: Supports GitHub-flavored Markdown in messages for richer formatting.
*   **Imported Stories**: A dedicated section to display the narrative background and lore of the agent system.
*   **Advanced Audio & Ritual Systems (Conceptual)**: A dedicated panel outlines the vision for features like Polyphonic Ritual Orchestration, Vocal Token Systems, and Mood Mapping, inspired by sophisticated TTS interfaces. This includes conceptual agent voice customization and ritual scripting.
*   **Responsive Design**: Styled with Tailwind CSS for a clean and modern look.

## Tech Stack

*   **React 18+**: For building the user interface.
*   **TypeScript**: For type safety and improved developer experience.
*   **Tailwind CSS**: For utility-first CSS styling.
*   **React Context API**: For state management.
*   **Web Speech API**: For client-side voice profile preview.

## Getting Started (Conceptual)

This application is designed to run in a web browser. Conceptually, to run it locally:

1.  Ensure you have Node.js and npm/yarn installed.
2.  Clone the repository.
3.  Install dependencies: `npm install` or `yarn install`.
4.  Start the development server: `npm start` or `yarn start`.
5.  Open your browser and navigate to the provided local URL (usually `http://localhost:3000`).

**Note**: As this code is generated for a specific environment, direct local execution might require adjustments to the build setup (e.g., `vite` or `create-react-app` configurations), which are not included in this output. The provided `index.html` directly loads Tailwind via CDN and uses ES modules, suitable for simple static serving or integration into a larger project.

## Project Structure

*   `/index.html`: Main HTML entry point.
*   `/index.tsx`: React application root.
*   `/App.tsx`: Main application component and layout.
*   `/types.ts`: TypeScript type definitions (including `VoiceProfile`).
*   `/constants.ts`: Global constants, initial agent data (with `VoiceProfile` examples), and stories.
*   `/services/`: Contains mock services.
    *   `voiceProfileService.ts`: Mock service for saving agent voice profiles.
*   `/components/`: Contains reusable UI components.
    *   `AgentCard.tsx`: Displays individual agent information, capability management, and voice profile editing.
    *   `AgentList.tsx`: Lists all available agents.
    *   `AgentCommunicationPanel.tsx`: Core UI for sending/receiving messages.
    *   `AudioFeaturesPanel.tsx`: Displays conceptual UI for advanced audio/ritual features.
    *   `CapabilityManager.tsx`: UI for adding/removing agent capabilities.
    *   `ConversationView.tsx`: Displays message history with typing indicators.
    *   `MessageDisplay.tsx`: Renders a single message with read receipts.
    *   `MessageInput.tsx`: Input field for composing messages, including expressive metadata and typing notifications.
    *   `NotificationArea.tsx`: Shows system notifications.
    *   `StoryDisplay.tsx`: Presents the imported stories and lore.
    *   `VoiceProfileEditor.tsx`: Modal UI for editing an agent's voice profile with sample playback.
    *   `/icons/`: SVG icon components (including `PlayIcon.tsx`).
*   `/contexts/`: React Context API providers for state management.
    *   `AgentContext.tsx`: Manages agent data, capabilities, and voice profiles.
    *   `MessageContext.tsx`: Manages messages, conversations, notifications, typing, and read receipts.
*   `/README.md`: This file.
*   `/ROADMAP.md`: Project roadmap.
*   **Component Specs**: See the `miagem` specification archive for detailed
    descriptions of each UI module (downloadable via `droxul download /dist/miagem /tmp/miagem`).
