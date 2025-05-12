# Narrative Group Database Changelog

## [Unreleased]

### Added
- Key content editing feature in cluster view
  - Markdown editor for editing key content
  - Save functionality to update Redis keys
  - Keyboard shortcuts for editing (Ctrl+E to edit, Ctrl+S to save)
- New API endpoint for updating key content
- Toast notifications for key content operations
- Enhanced keyboard shortcuts in key content overlay

### Changed
- Updated OpenAPI specifications to version 3.0.42
- Improved error handling in API routes
- Enhanced UI for key content overlay with better error messages

### Fixed
- Fixed issue with transitioning to Visual Presence section in Narrative Performance
- Fixed authentication in Narrative Performance
- Fixed "e.split is not a function" error in Narrative Performance

## [2.0.0] - 2025-05-03

### Added
- Narrative Performance Feature integration
  - Text processing engine for AVEN-structured narratives
  - Performance orchestration with three modes: Very Soft Ritual, Emotional Storytelling, and Technical Epic
  - Voice modulation controls with intensity, musical presence, and breathing cadence adjustments
  - Section navigation between Breath, Voice, and Visual Presence components
  - Glyphic moment detection and enhancement
- Advanced Cluster View for visualizing key relationships
- Key Content Overlay for quick previews
- Workflow management system
  - Webhook integration for external triggers
  - Agent notification system
  - Workflow listing, updating, and deletion capabilities
- Agent Workflow integration
  - Agent-to-agent communication framework
  - Notification system for workflow state changes
- API documentation with Swagger UI
- Kids documentation section with simplified explanations
- Theme toggle with dark/light mode support
- Auto-refresh functionality with visual indicator

### Enhanced
- Improved navbar with horizontal scrolling
- Enhanced key scanning capabilities
- Subkey navigation system
- Markdown and Mermaid diagram rendering
- Content type detection and appropriate rendering

## [1.0.0] - 2023-08-30

### Added
- Initial API implementation with memory, redstones, and lattices endpoints
- Support for both reader and writer tokens
- Dark mode theme with toggle button
- Auto-refresh functionality for forge state
- Memory key metadata inspection endpoint
  - Returns key existence, TTL, inferred type, and a short preview
  - Designed for agent use to efficiently check key status
