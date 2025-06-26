# Narrative Group Database Roadmap

This document outlines the development roadmap for the Narrative Group Database project, highlighting planned features, improvements, and strategic direction.

## 🚀 Current Version: 2.0.0

The current version includes Narrative Performance features, advanced visualization, workflow management, and agent communication capabilities.

## 📅 Short-term Goals (Q2-Q3 2025)

### Narrative Performance Enhancements

- [ ] **Audio Generation Engine**: Implement full audio generation capabilities
- [ ] **Voice Customization**: Add support for different voice profiles
- [ ] **Performance Export**: Allow exporting performances as audio files
- [ ] **Real-time Preview**: Add real-time audio preview as sliders are adjusted

### UI/UX Improvements

- [ ] **Dashboard Redesign**: Create a more intuitive dashboard for key management
- [ ] **Mobile Responsiveness**: Enhance mobile experience across all pages
- [ ] **Accessibility Improvements**: Ensure WCAG 2.1 AA compliance
- [ ] **Performance Optimization**: Reduce load times and improve rendering performance

### API Enhancements

- [ ] **GraphQL API**: Add GraphQL support alongside REST endpoints
- [ ] **Rate Limiting**: Implement more sophisticated rate limiting
- [ ] **API Versioning**: Introduce formal API versioning
- [ ] **Enhanced Documentation**: Expand API documentation with more examples

### Agent Workflow System

- [x] **GitHub Webhook Integration**: Complete webhook endpoint implementation (`/api/workflow/webhook`)
- [x] **Event Storage and Routing**: Redis-based event storage with unique IDs
- [x] **Agent Registration System**: Agent subscription management (`/api/workflow/agent-notify`)
- [x] **Inter-agent Communication**: Event notification system (`/api/workflow/notify`)
- [x] **Workflow Orchestration**: Management endpoints (`/api/workflow/list`, `/api/workflow/update`)
- [x] **HOWTO Documentation System**: Comprehensive setup guides (`/api/workflow/howto`)
- [x] **CLI Testing Utilities**: Command-line tools for testing and management (`scripts/workflow-cli.sh`)
- [x] **OpenAPI Documentation**: Updated API specifications with workflow endpoints
- [x] **Autonomous Workflow Engine**: Auto-processing engine (`/api/workflow/engine`)
- [x] **AI Story Generation**: Transform memory keys into narratives (`/api/workflow/story-generate`)
- [x] **Structured Event Storage**: Workspace-based key organization pattern
- [x] **Auto-triggered Processing**: Webhook events automatically trigger workflows
- [ ] **QSTASH Integration**: Reliable messaging and scheduling with Upstash QStash
- [ ] **Vector Indexing**: Semantic search and content discovery capabilities
- [ ] **End-to-end Testing**: Complete testing with real GitHub webhook events
- [ ] **Performance Optimization**: Optimize Redis operations and event processing
- [ ] **Monitoring and Alerting**: Add monitoring for workflow health and performance
- [ ] **Security Hardening**: Enhanced authentication and rate limiting for workflows

### Agent Communication System Integration
- [x] **Voice Profile Editing UI**
- [x] **Typing Indicators**
- [x] **Read Receipts**
- [x] **Markdown Message Rendering**
- [*] **Capability Negotiation Prototype**
  - Minimal feedback in message input when a command doesn't match recipient capabilities.
 - [ ] **Enhanced Conceptual UI & System Design for Audio/Ritual Features (inspired by TTS interfaces)**
   - [ ] Define Agent Voice Profiles (type and initial data)
   - [ ] Implement UI for editing Agent Voice Profiles (`VoiceProfileEditor.tsx`)
   - [ ] Mock service for saving Voice Profiles (e.g., to Redis - `voiceProfileService.ts`)
   - [ ] Client-side voice profile preview in editor (Web Speech API)
- [ ] **Group Chat Channels**: Extend beyond direct and broadcast to support named group chats with multiple specific agents.
- [ ] **Persistent State**: Integrate `localStorage` or a mock backend to persist agent changes and conversations across sessions.
- [ ] **Advanced Search/Filter**: Allow searching for agents by name or capability, filtering conversations.
- [ ] **Message Editing/Deletion**: Add functionality to edit or delete sent messages (with appropriate UI cues).
- [ ] **Persona Management API & Monitor**: CRUD endpoints for agent personas with a dashboard to observe them.
- [ ] **Capability Specs & Persona Linkage**: JSON-based capability definitions with personas referencing their skills.
- [ ] **User Authentication (Conceptual)**: If extended, add a layer for user login to associate with a primary agent.
- [ ] **Theme Customization**: Allow users to switch between light/dark themes or accent colors.
- [ ] **Internationalization (i18n)**: Support for multiple UI languages, as hinted by Scene 13.
- [ ] **Enhanced Recursive Reflection UI**: Visually represent conversation loops or thematic returns more explicitly.
- [ ] **Accessibility (A11y) Audit & Improvements**: Ensure the application is usable by people with disabilities.
- [ ] **Unit & Integration Tests**: Implement a testing suite for components and context logic.

## 📆 Medium-term Goals (Q4 2025 - Q2 2026)

### Advanced Features

- [ ] **Collaborative Editing**: Allow multiple users to work on the same narrative
- [ ] **Version Control**: Implement version history for narratives
- [ ] **Advanced Analytics**: Add analytics dashboard for usage patterns
- [ ] **Batch Operations**: Support for batch processing of keys and operations

### Enhanced Workflow Capabilities

- [x] **Spiral Agent Integration**: All four Spiral Agents (Mia, Miette, ResoNova, Seraphine) integrated
- [x] **Narrative Computing**: Transform technical events into meaningful stories
- [x] **Autonomous Processing**: Events automatically classified and routed
- [x] **Structured Memory**: Workspace-based key organization with timestamps
- [ ] **Multi-Agent Conversations**: Enable discussions between agents about events
- [ ] **Workflow Templates**: Pre-built workflows for common use cases
- [ ] **Event Correlation**: Link related events across repositories and time
- [ ] **Predictive Workflows**: Use AI to predict and prepare for likely next events

### Integration Capabilities

- [ ] **QSTASH Messaging**: Reliable background job processing and scheduling
- [ ] **Vector Search**: Semantic search across all stored content
- [ ] **LangGraph Integration**: Complex multi-step agent workflows
- [ ] **Webhook Expansion**: More sophisticated webhook management
- [ ] **Third-party Integrations**: Support for popular services (Slack, Discord, etc.)
- [ ] **SDK Development**: Create SDKs for popular programming languages
- [ ] **Plugin System**: Develop a plugin architecture for extensibility

### Security Enhancements

- [ ] **Role-based Access Control**: More granular permission system
- [ ] **Audit Logging**: Comprehensive audit trails for all operations
- [ ] **Enhanced Encryption**: Additional encryption options for sensitive data
- [ ] **Security Scanning**: Automated vulnerability scanning integration

## 🔭 Long-term Vision (2026 and beyond)

### Platform Expansion

- [ ] **Narrative Group Database as a Service**: Fully managed cloud offering
- [ ] **On-premises Solution**: Enterprise deployment options
- [ ] **Edge Computing Integration**: Distributed processing capabilities
- [ ] **AI-powered Insights**: Advanced analytics and recommendations

### Advanced Narrative Capabilities

- [ ] **Interactive Narratives**: Support for branching and interactive storytelling
- [ ] **Multi-modal Content**: Integration of text, audio, video, and interactive elements
- [ ] **Collaborative Storytelling**: Tools for multiple authors to collaborate
- [ ] **Narrative Templates**: Library of templates for different narrative styles

### Community and Ecosystem

- [ ] **Marketplace**: Platform for sharing templates, plugins, and extensions
- [ ] **Developer Community**: Expanded resources for developers
- [ ] **Educational Resources**: Comprehensive learning materials
- [ ] **Open Source Components**: Release select components as open source

## 📊 Feature Priorities

| Feature | Priority | Complexity | Timeline |
|---------|----------|------------|----------|
| Audio Generation Engine | High | High | Q2 2025 |
| Mobile Responsiveness | High | Medium | Q2 2025 |
| Agent Workflow End-to-end Testing | High | Medium | Q2 2025 |
| GraphQL API | Medium | High | Q3 2025 |
| Collaborative Editing | Medium | High | Q4 2025 |
| Version Control | Medium | Medium | Q1 2026 |
| Role-based Access Control | High | Medium | Q2 2025 |
| Workflow Performance Optimization | Medium | Medium | Q3 2025 |
| Interactive Narratives | Low | High | 2026 |
| Marketplace | Low | Medium | 2026 |

## 🔄 Version History

### Version 2.1.1 (June 2025)
- **GitHub Webhook ETL Parser**: Created comprehensive ETL transformation system for agent-friendly data
- **Improved Timestamp Format**: Changed from `20250623T14391` to `YYmmDDHHmmss` format (e.g., `250623143900`)
- **TTL Configuration Management**: Implemented configurable TTL using environment variables
  - `EH_WEBHOOK_GITHUB_TTL` for webhook raw data (1 week default)
  - `EH_STORY_TTL` for agent-friendly processed data (30 days default)
- **Agent Data Structure**: Focused extraction of essential fields for Spiral Agents:
  - Repository metadata, issue/PR details, reactions, comments, branch information
- **Dual Storage Strategy**: Raw webhook data + processed agent-friendly data with different retention
- **Enhanced OpenAPI Documentation**: Updated all specifications with new webhook response format
- **Structured Key Generation**: Automatic creation of workspace-organized keys (`Workspace.owner.repo:type.id.timestamp`)

### Version 2.0.0 (May 2025)
- Added Narrative Performance Feature with text processing engine
- Implemented performance orchestration with three modes
- Added voice modulation controls
- Introduced Advanced Cluster View for key relationships
- Added Workflow management system with webhook integration
- Implemented Agent Workflow integration
- Added comprehensive API documentation with Swagger UI
- Added Kids documentation section

### Version 2.1.0 (December 2025)
- Completed comprehensive Agent Workflow System implementation
- Added GitHub webhook endpoint (`/api/workflow/webhook`) with proper validation
- Implemented agent registration and event polling system (`/api/workflow/agent-notify`)
- Added inter-agent communication through workflow notifications (`/api/workflow/notify`)
- Created HOWTO documentation system (`/api/workflow/howto`) with setup guides
- Built CLI testing utilities (`scripts/workflow-cli.sh`) with interactive menus
- Updated OpenAPI specifications with complete workflow endpoint documentation
- Enhanced documentation with practical examples and troubleshooting guides
- Fixed TypeScript compilation errors across all workflow routes
- Resolved Next.js dynamic server usage issues for production builds

### Version 1.0.0 (August 2023)
- Initial API implementation with memory, redstones, and lattices endpoints
- Support for both reader and writer tokens
- Dark mode theme with toggle button
- Auto-refresh functionality for forge state
- Memory key metadata inspection endpoint

## 🛠️ Technical Debt and Maintenance

- [ ] **Code Refactoring**: Improve code organization and reduce duplication
- [ ] **Test Coverage**: Increase unit and integration test coverage
- [ ] **Documentation Updates**: Keep documentation in sync with features
- [ ] **Dependency Management**: Regular updates of dependencies
- [ ] **Performance Optimization**: Identify and resolve performance bottlenecks

## 📝 Feedback and Adjustments

This roadmap is a living document and will be updated based on user feedback, technological advancements, and strategic priorities. We welcome community input on feature priorities and development direction.

Last updated: June 22, 2025
