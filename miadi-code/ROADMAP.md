# Miadi-Code Development Roadmap

This document outlines the planned features, enhancements, and architectural goals for the `miadi-code` CLI.

## Phase 1: Core Engine & Interactive CLI (Complete)

- [x] **Interactive CLI**: Basic readline interface for user input.
- [x] **Configuration System**: Load and save configuration from `~/.miadi/config.json`.
- [x] **Engine Runner**: Abstracted engine execution logic.
- [x] **Session Management**: Remember and resume previous sessions.
- [x] **Three-Universe Processor**: Initial implementation of Engineer, Ceremony, and Story Engine perspectives.

## Phase 2: Enhanced Agent & Tool Integration (In Progress)

- [ ] **Advanced Session Resume**: Allow picking from a list of recent sessions for a project.
- [ ] **Langfuse Integration**: Implement full tracing for all operations, including universe analysis and tool calls.
- [ ] **Ollama Engine Support**: Integrate local LLM execution via Ollama.
- [ ] **Claude Engine Support**: Add official support for Anthropic's Claude models.
- [ ] **Gemini Engine Support**: Add official support for Google's Gemini models.
- [x] **`/charts` Command Integration**: Implement a functional `/charts` command that connects to the `coaia-narrative` MCP server to display a rich, formatted list of all active structural tension charts. This replaces the current in-memory mock and provides a real-time view into the user's creative projects.

## Phase 3: Narrative & Memory Deepening (Planned)

- [ ] **Narrative Beat Generation**: Automatically create and store narrative beats from user interactions and system events.
- [ ] **Full `coaia-narrative` Integration**: Implement all `CoaiaClient` methods (`createChart`, `addActionStep`, etc.) to allow managing charts directly from the `miadi-code` CLI.
- [ ] **Narrative Position Tracking**: Develop and display a dynamic `NarrativePosition` based on the story beats and chart progress.
- [ ] **LangGraph State Machine**: Refactor the core engine logic into a more robust and introspectable LangGraph state machine.

## Architectural Goals

- [ ] **Decouple Engines**: Create a modular engine architecture to easily add or swap LLM providers.
- [ ] **Formalize Universe State**: Develop a more structured state object for the Three-Universe processor.
- [ ] **CLI as MCP Client**: Position `miadi-code` as a premier client for interacting with various MCP-compliant servers, especially `coaia-narrative`.
