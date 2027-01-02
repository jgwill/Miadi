# Miadi MCP Server - Changelog

All notable changes to the Miadi MCP Server will be documented in this file.

## [Unreleased] (Issue jgwill/Miadi#982)

- **CHANGED**: zod 3 becomes zod 4 (`^4.6.6`), because zod 3 has no release patched for GHSA-mrhx-c7xc-m3w5. The 91 tools keep their names, descriptions and parameters.
- **CHANGED**: `miadi-store-lattice`, `miadi-store-redstone`, `miadi-store-spiral-memory`, `miadi-story-store-in-spiral` and `miadi-live-story-archive-scene` now list the value they store as required, and refuse a call without it. zod 3 let such a call through to the tool.

## [1.5.0] - 2026-09-22 (Issue jgwill/Miadi#676)

### Three perspectives, not three universes
- **CHANGED**: the live story monitor tools take `perspective`; `universe` is still accepted.
- **REMOVED**: `miadi-get-multiverse-state` and `miadi-sync-multiverse`. They only reached three echo-stub routes, which are deleted, and never returned data.
- **CHANGED**: types and descriptions name the engineer, ceremony and story perspectives.

## [1.4.8] - 2026-06-07 (Issue jgwill/Miadi#408)

### 🔄 Scoped Package Rebirth
- **RENAMED**: Package officially moved to `[@miadi/mcp](https://www.npmjs.com/package/@miadi/mcp)`.
- **LEGACY**: Final `miadi-mcp-server@1.4.8` published with deprecation notice and registry warning.
- **UPDATED**: Binary commands renamed for brevity:
  - `miadi-mcp-server` → `miadi-mcp`
  - `miadi-mcp-server-remote` → `miadi-mcp-remote`
- **CLEANUP**: Removed deprecation notices from documentation.
- **SYNCHRONIZED**: All internal server identifiers and versions updated to `@miadi/mcp@1.4.8`.

## [2.1.0] - 2025-02-12

### 🔍 Tool Quality & Transparency

#### Tool Status Tracking System
- **NEW**: Every tool now has a `status` field (working ✅, broken ❌, partial ⚠️, untested ❔)
- **NEW**: Tool descriptions include visible status warnings for LLMs and developers
- **NEW**: `statusNote` field provides specific details about issues

#### Production-Ready Filtering
- **NEW**: `MIADI_HIDE_UNACCEPTABLE` environment variable
  - Set to `true` to hide broken/partial tools from available tools list
  - Automatically enabled for non-developer roles (storyteller, researcher, etc.)
  - Developer role default: `false` (see all tools for debugging)
- **ENHANCED**: ToolRegistry now filters tools based on status during registration
- **ENHANCED**: Logging reports hidden broken tools on startup

#### Documentation & Transparency
- **NEW**: `TOOL_STATUS.md` - Complete tool status reference based on rispec analysis
  - Lists all broken tools with reasons
  - Documents partially working tools
  - Identifies untested v2.0 tools
  - Provides recommendations by role
- **ENHANCED**: README.md includes tool quality warnings
- **ENHANCED**: .env.example warns about broken tools
- **ENHANCED**: ROLES.md updated with status considerations

#### Known Issues Documented
- ❌ **Broken**: 
  - `miadi-register-agent`, `miadi-get-agent-events` (agent subscription never worked)
  - `miadi-switch-mode`, `miadi-switch-persona` (persona/mode system non-functional)
- ⚠️ **Partial**: 
  - `miadi-start-session`, `miadi-get-current-session`, `miadi-end-session` (basic lifecycle works but limited value)
  - `miadi-resolve-capabilities`, `miadi-detect-cues` (not connected to actual behaviors)
- ❔ **Untested**: 
  - All narrative-performance tools (v2.0 additions need API validation)
  - All data-structures tools (implementation complete but not tested)
  - All rag tools (endpoints exist but unvalidated)
  - All database-intelligence tools (untested)
  - Most integration tools (need validation)

### 🛡️ Developer Experience
- **IMPROVED**: Tool registry startup logging now reports broken tool counts
- **IMPROVED**: Role resolution warns when broken tools are visible
- **IMPROVED**: Clear separation between production and debug configurations

---

## [2.0.0] - 2025-02-12

### 🌟 Major Features

#### Role-Based Tool Selection
- **NEW**: 7 predefined roles for convenient tool access control
  - `developer` - Full access (103 tools across 16 categories)
  - `storyteller` - Narrative creation (~46 tools)
  - `researcher` - Research & analysis (~38 tools)
  - `agent` - Workflow automation (~31 tools)
  - `administrator` - System admin (~27 tools)
  - `observer` - Read-only monitoring (18 tools)
  - `minimal` - Core operations only (~15 tools)
- **NEW**: `MIADI_TOOLS_ROLE` environment variable for simple configuration
- **NEW**: Role documentation in ROLES.md

#### Massive Tool Expansion (+42 tools)
- **NEW Category**: `narrative-performance` (4 tools)
  - Text-to-audio transformation with ceremonial pacing
  - Performance session management
  - Multiple voice modes (soft_ritual, emotional_storytelling, technical_epic)

- **NEW Category**: `data-structures` (9 tools)
  - Lattices (narrative pattern matrices): get, store, delete, list
  - Redstones (compressed wisdom artifacts): get, store, delete, list
  - Cluster visualization for relationship mapping

- **NEW Category**: `rag` (4 tools)
  - Two-Eyed Seeing research queries
  - Async execution with UUID tracking
  - Synchronous execute-and-wait option
  - Status and results retrieval

- **NEW Category**: `database-intelligence` (3 tools)
  - ThreeWays database change summaries
  - Database statistics
  - Health and performance analysis

- **NEW Category**: `integration` (11 tools)
  - GitHub labels management (2 tools)
  - Webhook configuration (2 tools)
  - Narrative templates (2 tools)
  - Flowise chatflow execution (1 tool)
  - Multiverse coordination (2 tools)
  - Cache management (2 tools)

#### Enhanced API Coverage
- **IMPROVED**: API endpoint coverage increased from ~50% to ~85%
- **IMPROVED**: Now wraps 34 of 40 platform endpoints
- **FIXED**: API client methods for all new endpoints

### 📚 Documentation Overhaul

#### New Documentation Files
- **NEW**: `ROLES.md` - Role-based selection guide
  - Detailed role descriptions
  - Tool category breakdowns
  - Configuration examples
  - Role comparison table
  - Security considerations

- **NEW**: `TOOLS_REFERENCE.md` - Complete tool catalog
  - All 103 tools documented
  - Parameter specifications
  - Usage examples
  - Error handling guide

- **UPDATED**: `README.md` - Enhanced with:
  - Quick start guide
  - Role-based configuration
  - Common use cases
  - Advanced configuration patterns
  - API coverage statistics
  - Security best practices
  - Development workflow
  - Version history

- **UPDATED**: `.env.example` - Configuration template
  - Role-based examples
  - Category selection examples
  - Custom configuration patterns
  - Documentation references

### 🔧 Technical Improvements

#### Tool Registry Enhancements
- **NEW**: Role resolution in ToolRegistry class
- **NEW**: `TOOL_ROLES` constant with role definitions
- **IMPROVED**: Tool category organization (16 categories vs 11)
- **IMPROVED**: Validation and logging for role configuration

#### API Client Enhancements
- **NEW**: 31 new API client methods
- **IMPROVED**: Consistent error handling
- **IMPROVED**: Parameter validation
- **IMPROVED**: Request/response logging

#### Build & Infrastructure
- **VERIFIED**: Build process works with all new tools
- **VERIFIED**: No breaking changes to existing tools
- **VERIFIED**: Backward compatibility maintained

### 📊 Statistics

- **Total Tools**: 103 (was 61)
- **New Tools**: +42
- **Tool Categories**: 16 (was 11)
- **API Coverage**: ~85% (was ~50%)
- **Roles**: 7 predefined
- **Documentation Pages**: 4 Docs

### 🔄 Migration Guide (v1.x → v2.0)

#### No Breaking Changes
All existing configurations continue to work. New features are opt-in.

#### To Use New Roles
\`\`\`bash
# Old way (still works)
MIADI_TOOLS_ENABLED=memory,session,storytelling

# New way (simpler)
MIADI_TOOLS_ROLE=storyteller
\`\`\`

#### To Access New Tools
\`\`\`bash
# Enable by role
MIADI_TOOLS_ROLE=researcher  # Includes RAG tools

# Or enable by category
MIADI_TOOLS_ENABLED=rag,database-intelligence

# Or enable specific tools
MIADI_TOOLS_ENABLED=miadi-rag-execute,miadi-db-stats
\`\`\`

### 🎯 Next Steps (Future Versions)

#### Planned for v2.1
- [ ] Admin tools for low-priority endpoints
- [ ] Ceremony-specific tools
- [ ] Enhanced chatbot integration
- [ ] AVA system tools

#### Planned for v3.0
- [ ] Dynamic documentation generation UI
- [ ] MCP config generator web interface
- [ ] Interactive tool explorer
- [ ] Performance metrics dashboard

---

## [1.2.0] - 2024-08-13

### Added
- Initial tool registry implementation
- Category-based tool selection
- Core tools: memory, session, capability, workflow, forge
- STC (Story Tech Component) tools
- Ceremonial diary tools
- Storytelling tools
- Spiral memory tools
- Narrative bridge tools
- Live story monitor tools

### Changed
- Enhanced environment variable loading
- Improved error handling

---

## [1.0.0] - 2024-07-25

### Added
- Initial MCP server implementation
- Basic memory operations
- Session management
- Agent info and capabilities
- AI integration tools
- Workflow management basics

---

**Note**: Dates follow YYYY-MM-DD format. Version numbers follow Semantic Versioning.

**Legend**:
- 🌟 Major Feature
- 📚 Documentation
- 🔧 Technical
- 🐛 Bug Fix
- ⚠️ Breaking Change
- 📊 Statistics
