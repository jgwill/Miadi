# Changelog

All notable changes to the Narrative Group Database project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Fixed deployment error by removing Yarn-specific configuration to allow pnpm usage
- Removed react-syntax-highlighter dependency that was causing module loading errors
- Fixed duplicate keyboard shortcut hints in mobile editor view
- Fixed save functionality for both "Save" and "Done" buttons in key content editor
- Fixed UI consistency issues between view and edit modes in key content overlay

### Enhanced
- Improved key content editor with separate "Save" and "Done" buttons
- Added better error handling and logging for save operations
- Enhanced mobile responsiveness for key content editing
- Improved content type handling for Redis key updates

## [2.1.0] - 2025-01-09

### Added
- **Redis Memory API**: Comprehensive API for agent interactions with Redis data
  - Enhanced GET endpoint with automatic type detection and pattern matching
  - Intelligent POST endpoint for admin data management
  - Support for JSON objects, strings, and complex data structures
- **Agent Memory Guide**: Documentation for agents on memory system usage
- **Key Content Editing**: In-place editing of Redis key content with markdown support
- **Advanced Error Handling**: Improved error handling for memory operations and text processing
- **Mobile UI Improvements**: Better mobile experience for key editing and navigation

### Fixed
- Memory store failure due to unrecognized field handling
- "e.split is not a function" initialization error in text processing
- Duplicate API endpoint issues in memory management
- Token-related saving issues in key content editor
- Redis client initialization errors

### Enhanced
- Improved memory API documentation with comprehensive examples
- Better content type detection and handling
- Enhanced UI feedback for error states and loading conditions
- Improved keyboard navigation and shortcuts

## [2.0.0] - 2024-12-15

### Added
- **Narrative Performance System**: Complete live performance orchestration
  - Real-time narrative state management
  - Performance transition controls
  - Slider-based parameter adjustment
  - Redis-backed state persistence
- **Advanced Cluster Visualization**: Enhanced Redis key exploration
  - Glyph-based pattern recognition
  - Interactive cluster navigation
  - Advanced search and filtering
- **Key Navigation Components**: Reusable navigation system
  - Keyboard shortcuts (e/u for navigation)
  - Content viewer with edit capabilities
  - Navigation controls and shortcuts display
- **Workflow System**: Comprehensive workflow management
  - Agent workflow notifications
  - GitHub webhook integration
  - Story generation workflows
  - QStash integration for reliable delivery
- **AI Integration**: Multiple AI model support
  - OpenAI configuration management
  - Model selection and testing
  - AI-powered content generation

### Enhanced
- **Documentation System**: Comprehensive guides and API documentation
  - Kids-friendly documentation
  - API specifications with Swagger UI
  - Usage guides and examples
- **Admin Interface**: Enhanced administrative controls
  - Workflow management dashboard
  - AI model configuration
  - System monitoring and controls
- **Theme System**: Improved dark/light mode support
- **Mobile Responsiveness**: Better mobile experience across all components

### Fixed
- Redis connection stability issues
- Memory leak in auto-refresh components
- Navigation state persistence
- Error handling in async operations

## [1.0.0] - 2024-10-01

### Added
- **Core Redis Interface**: Basic Redis key-value operations
  - Key browsing and search functionality
  - Content viewing and basic editing
  - Redstones and Lattices key management
- **Basic UI Framework**: Foundation interface components
  - Responsive design with Tailwind CSS
  - Dark/light theme support
  - Navigation and layout components
- **API Foundation**: Core API endpoints
  - Redis data access APIs
  - Basic authentication and security
  - Error handling and logging
- **Documentation**: Initial project documentation
  - README and installation guides
  - Basic API documentation
  - Development setup instructions

### Technical Foundation
- Next.js 15 with App Router
- TypeScript for type safety
- Tailwind CSS for styling
- shadcn/ui component library
- Upstash Redis integration
- Vercel deployment optimization

---

## Development Notes

This project has evolved significantly from a basic Redis interface to a comprehensive narrative performance and memory management system. Key architectural decisions include:

- **Modular Design**: Components are designed for reusability and maintainability
- **Type Safety**: Comprehensive TypeScript usage throughout the codebase
- **Performance**: Optimized for real-time operations and large datasets
- **Accessibility**: WCAG compliant interface design
- **Mobile-First**: Responsive design prioritizing mobile experience

## Migration Notes

### From 1.x to 2.x
- The Narrative Performance system introduces new Redis key patterns
- Workflow system requires additional environment variables
- AI integration may require API key configuration

### From 2.0 to 2.1
- Memory API introduces new endpoints that may affect existing integrations
- Key editing functionality changes the way content is managed
- Mobile UI improvements may affect custom styling
</Changelog>
