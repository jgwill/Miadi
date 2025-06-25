# Narrative Group Database Changelog

## [Unreleased]

### Added
- Enhanced key content editor with dual save options:
  - "Save" button to save and continue editing
  - "Done" button to save and close the editor
- Improved mobile experience with optimized UI and fixed duplicate keyboard hints
- Added tooltips to editor buttons for better usability
- Added `gather-memory` endpoint to retrieve multiple values at once
- Added `collect-memory` endpoint for exporting keys and values
- Updated CLI scripts to support bulk memory operations
- Improved documentation with usage examples for new endpoints and CLI
- TTL support for memory entries via optional expiration times

### Fixed
- Fixed save functionality in the key content editor
- Fixed issue where "Done" button wasn't closing the editor after saving
- Fixed duplicate keyboard shortcut hints on mobile devices
- Fixed inconsistent sizing between view and edit modes
- Fixed UI flashing when opening keys in the viewer
- Fixed `react-syntax-highlighter` import error in Next.js environment by replacing with native code styling
- Unified OpenAPI spec version across YAML files (3.0.43)
- Restored Redis key scanning with `redis.keys` for better client compatibility
- Switched scan route to `redis.scan` to support large datasets
- Fixed dynamic route param handling in cluster view

### Changed
- Replaced `react-syntax-highlighter` with simpler native code highlighting for better compatibility
- Improved code block styling with consistent dark/light theme support

## [2.1.0] - 2025-05-10

### Added
- Redis Memory API with comprehensive error handling and type detection
  - GET endpoint with automatic type detection, explicit type requests, and pattern matching
  - POST endpoint for intelligent data storage based on structure
  - Metadata inspection endpoint for key status checking
- Key content editing feature in cluster view
  - Markdown editor for editing key content
  - Save functionality to update Redis keys
  - Keyboard shortcuts for editing (Ctrl+E to edit, Ctrl+S to save)
- Enhanced keyboard navigation for cluster view (E for previous, U for next)
- Comprehensive documentation:
  - Redis Memory API Guide
  - Agent Memory Guide
  - Updated OpenAPI specifications

### Fixed
- Fixed "e.split is not a function" error in Redis client initialization
- Fixed memory store failure due to unrecognized field
- Fixed token-related saving issues
- Improved error handling in text processing logic
- Enhanced UI feedback for error states

### Changed
- Renamed "EdgeHub" to "Narrative Group Database" throughout the application
- Improved content type handling for better data consistency
- Enhanced server actions for more reliable data operations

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
