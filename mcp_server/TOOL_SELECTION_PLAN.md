# Tool Selection Implementation Plan

**Status**: Ready for Implementation  
**Priority**: Next Iteration Enhancement  
**Date**: 2025-07-31

## Overview

This document outlines the implementation plan for adding environment variable-based tool selection to the Miadi MCP Server. This will allow selective exposure of the 27 available MCP tools based on deployment requirements, security constraints, and use case scenarios.

## Current Tool Analysis

The MCP server currently has **27 tools** organized into **6 categories**:

1. **Memory Operations** (8 tools): `miadi-get-memory`, `miadi-store-memory`, `miadi-update-memory-ttl`, `miadi-get-memory-meta`, `miadi-scan-keys`, `miadi-gather-memory-values`, `miadi-collect-memory`, `miadi-view-key-content`
2. **Session Management** (6 tools): `miadi-start-session`, `miadi-get-current-session`, `miadi-switch-mode`, `miadi-switch-persona`, `miadi-end-session`, `miadi-list-sessions`
3. **Capability Resolution** (3 tools): `miadi-resolve-capabilities`, `miadi-get-agent-info`, `miadi-detect-cues`
4. **AI Integration** (2 tools): `miadi-openai-request`, `miadi-ai-request`
5. **Workflow Management** (3 tools): `miadi-register-agent`, `miadi-get-agent-events`, `miadi-get-workflow-howto`
6. **Forge Operations** (3 tools): `miadi-get-forge-state`, `miadi-update-forge-state`, `miadi-get-glyph-map`
7. **Cluster Operations** (2 tools): `miadi-search-cluster` (in memory-tools)

## Environment Variable Configuration

### Recommended Approach: Category-based Selection

```bash
# Enable entire categories (recommended for simplicity)
MIADI_TOOLS_ENABLED="memory,session,ai"

# Alternative: Disable specific categories
MIADI_TOOLS_DISABLED="workflow,forge"

# Hybrid: Enable categories with specific exclusions
MIADI_TOOLS_ENABLED="memory,session,-miadi-collect-memory,-miadi-view-key-content"

# Individual tool selection (for fine-grained control)
MIADI_TOOLS_ENABLED="miadi-get-memory,miadi-store-memory,miadi-start-session"
```

### Category Mappings

```typescript
const TOOL_CATEGORIES = {
  memory: [
    'miadi-get-memory', 'miadi-store-memory', 'miadi-update-memory-ttl',
    'miadi-get-memory-meta', 'miadi-scan-keys', 'miadi-gather-memory-values',
    'miadi-collect-memory', 'miadi-view-key-content', 'miadi-search-cluster'
  ],
  session: [
    'miadi-start-session', 'miadi-get-current-session', 'miadi-switch-mode',
    'miadi-switch-persona', 'miadi-end-session', 'miadi-list-sessions'
  ],
  capability: [
    'miadi-resolve-capabilities', 'miadi-get-agent-info', 'miadi-detect-cues'
  ],
  ai: ['miadi-openai-request', 'miadi-ai-request'],
  workflow: [
    'miadi-register-agent', 'miadi-get-agent-events', 'miadi-get-workflow-howto'
  ],
  forge: [
    'miadi-get-forge-state', 'miadi-update-forge-state', 'miadi-get-glyph-map'
  ]
};
```

## Implementation Architecture

### 1. Tool Registry System (`src/tool-registry.ts`)

```typescript
interface ToolDefinition {
  name: string;
  category: string;
  description: string;
  schema: any;
  handler: (args: any) => Promise<any>;
  dependencies?: string[];
}

interface ToolRegistryConfig {
  enabledCategories?: string[];
  enabledTools?: string[];
  disabledCategories?: string[];
  disabledTools?: string[];
  defaultEnabled?: boolean;
}

class ToolRegistry {
  private tools: Map<string, ToolDefinition> = new Map();
  private config: ToolRegistryConfig;

  constructor(config: ToolRegistryConfig) {
    this.config = config;
    this.validateConfig();
  }

  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  isToolEnabled(toolName: string): boolean {
    const tool = this.tools.get(toolName);
    if (!tool) return false;

    // Check category-level enablement
    const categoryEnabled = this.isCategoryEnabled(tool.category);
    const toolSpecificallyDisabled = this.config.disabledTools?.includes(toolName);
    const toolSpecificallyEnabled = this.config.enabledTools?.includes(toolName);

    // Priority: specific tool settings > category settings > default
    if (toolSpecificallyEnabled) return true;
    if (toolSpecificallyDisabled) return false;
    return categoryEnabled;
  }

  private isCategoryEnabled(category: string): boolean {
    if (this.config.enabledCategories) {
      return this.config.enabledCategories.includes(category);
    }
    if (this.config.disabledCategories) {
      return !this.config.disabledCategories.includes(category);
    }
    return this.config.defaultEnabled ?? true;
  }

  getEnabledTools(): ToolDefinition[] {
    return Array.from(this.tools.values()).filter(tool => 
      this.isToolEnabled(tool.name)
    );
  }

  validateConfig(): void {
    // Validate category names
    const validCategories = ['memory', 'session', 'capability', 'ai', 'workflow', 'forge'];
    
    const checkCategories = (categories?: string[]) => {
      categories?.forEach(cat => {
        if (!validCategories.includes(cat)) {
          console.warn(`⚠️  Unknown category: ${cat}`);
        }
      });
    };

    checkCategories(this.config.enabledCategories);
    checkCategories(this.config.disabledCategories);
  }

  registerAllEnabledTools(server: any): void {
    const enabledTools = this.getEnabledTools();
    console.error(`✅ Registering ${enabledTools.length} enabled tools`);
    
    enabledTools.forEach(tool => {
      server.tool(tool.name, tool.description, tool.schema, tool.handler);
    });

    // Log which tools are disabled
    const disabledCount = this.tools.size - enabledTools.length;
    if (disabledCount > 0) {
      console.error(`ℹ️  ${disabledCount} tools disabled by configuration`);
    }
  }
}

export { ToolRegistry, ToolDefinition, ToolRegistryConfig };
```

### 2. Environment Variable Parsing (`src/utils.ts` addition)

```typescript
export function parseToolSelection(): ToolRegistryConfig {
  const enabled = process.env.MIADI_TOOLS_ENABLED;
  const disabled = process.env.MIADI_TOOLS_DISABLED;
  const defaultEnabled = process.env.MIADI_TOOLS_DEFAULT_ENABLED !== 'false';

  const config: ToolRegistryConfig = { defaultEnabled };

  if (enabled) {
    const items = enabled.split(',').map(s => s.trim());
    const categories = items.filter(item => !item.startsWith('miadi-') && !item.startsWith('-'));
    const tools = items.filter(item => item.startsWith('miadi-'));
    const excludedTools = items.filter(item => item.startsWith('-')).map(item => item.substring(1));

    if (categories.length > 0) config.enabledCategories = categories;
    if (tools.length > 0) config.enabledTools = tools;
    if (excludedTools.length > 0) config.disabledTools = excludedTools;
  }

  if (disabled) {
    const items = disabled.split(',').map(s => s.trim());
    const categories = items.filter(item => !item.startsWith('miadi-'));
    const tools = items.filter(item => item.startsWith('miadi-'));

    if (categories.length > 0) config.disabledCategories = categories;
    if (tools.length > 0) {
      config.disabledTools = [...(config.disabledTools || []), ...tools];
    }
  }

  return config;
}
```

### 3. Updated Main Server (`src/index.ts` modifications)

```typescript
import { ToolRegistry } from './tool-registry';
import { parseToolSelection } from './utils';

// Initialize tool registry with environment configuration
const toolRegistry = new ToolRegistry(parseToolSelection());

// Define all tools with registry
const defineTools = () => {
  // Memory Operations
  toolRegistry.register({
    name: 'miadi-get-memory',
    category: 'memory',
    description: 'Retrieve memory data from Redis',
    schema: {
      key: z.string().optional().describe('The key to retrieve from memory'),
      list: z.boolean().optional().describe('Set to true to list all keys'),
      pattern: z.string().optional().describe('Pattern to match when listing keys'),
      type: z.enum(['auto', 'string', 'hash', 'list', 'set', 'zset']).optional().describe('Redis data type to retrieve')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-memory', args);
      const { key, list, pattern, type } = args;
      const result = await memoryTools.getMemory(key, list, pattern, type);
      return createMCPResponse(result, 'miadi-get-memory');
    }
  });

  // ... register all other tools similarly

  // Register enabled tools with MCP server
  toolRegistry.registerAllEnabledTools(server);
};

// Call after server initialization
defineTools();
```

## Configuration Examples

### Development Environment
```bash
# Only memory and session tools for lightweight development
MIADI_TOOLS_ENABLED="memory,session"
```

### Production Environment
```bash
# All tools except experimental/dangerous ones
MIADI_TOOLS_DISABLED="workflow,forge"
```

### Testing Environment
```bash
# Only specific tools needed for tests
MIADI_TOOLS_ENABLED="miadi-get-memory,miadi-store-memory,miadi-start-session"
```

### Minimal Claude Integration
```bash
# Just essential memory operations
MIADI_TOOLS_ENABLED="miadi-get-memory,miadi-store-memory,miadi-scan-keys"
```

### Security-Constrained Environment
```bash
# No AI integration or workflow tools
MIADI_TOOLS_DISABLED="ai,workflow"
```

## Implementation Benefits

1. **Performance**: Reduce tool registration overhead by 70-80% for specific use cases
2. **Security**: Disable sensitive tools (AI, workflow) in restricted environments  
3. **Debugging**: Enable only relevant tools during development/testing
4. **Deployment Flexibility**: Different tool sets for different deployment targets
5. **Resource Management**: Lower memory footprint with fewer registered tools
6. **Compliance**: Meet security/regulatory requirements by disabling specific capabilities

## Validation Strategy

1. **Startup Validation**: Check for invalid category/tool names with warnings
2. **Dependency Checking**: Future enhancement to ensure required tools are enabled
3. **Fallback Behavior**: Default to all tools if configuration is invalid
4. **Comprehensive Logging**: Clear startup messages showing enabled/disabled tool counts
5. **Configuration Summary**: Log active configuration on startup

## Migration Path

### Phase 1: Core Implementation
1. Create `ToolRegistry` class and configuration parsing
2. Refactor `src/index.ts` to use registry pattern
3. Add environment variable validation
4. Update startup logging

### Phase 2: Enhanced Features
1. Add tool dependency checking
2. Implement configuration file support (JSON/YAML)
3. Add runtime tool enabling/disabling API
4. Create configuration validation utilities

### Phase 3: Advanced Features
1. Tool usage analytics and recommendations
2. Dynamic tool loading based on API availability
3. Tool permission levels and user-based filtering
4. Integration with external configuration management

## Testing Strategy

1. **Unit Tests**: Tool registry logic and configuration parsing
2. **Integration Tests**: MCP server with various tool configurations
3. **Environment Tests**: Validate behavior across different environment setups
4. **Performance Tests**: Measure startup time and memory usage improvements

## Documentation Updates Required

1. Update `CLAUDE.md` with tool selection documentation
2. Add environment variable reference to README
3. Create configuration examples for common use cases
4. Update deployment guides with tool selection patterns

## Breaking Changes

**None** - This implementation is fully backward compatible. Without environment variables set, all tools remain enabled by default.

---

**Next Implementation Steps**:
1. Create `src/tool-registry.ts` with the registry system
2. Add `parseToolSelection()` function to `src/utils.ts`
3. Refactor `src/index.ts` to use the registry pattern
4. Add comprehensive logging and validation
5. Update documentation with configuration examples

This enhancement will provide significant deployment flexibility while maintaining full backward compatibility.