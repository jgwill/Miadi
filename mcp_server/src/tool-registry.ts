/**
 * Tool Registry System for Miadi MCP Server
 * 
 * Provides environment variable-based tool selection to allow selective exposure
 * of MCP tools based on deployment requirements, security constraints, and use cases.
 */

import { z } from "zod";
import { toFailure } from './api-error';

/**
 * Definition of a tool that can be registered with the MCP server
 */
export interface ToolDefinition {
  name: string;
  category: string;
  description: string;
  schema: Record<string, z.ZodType<any>>;
  handler: (args: any) => Promise<any>;
  dependencies?: string[];
  status?: 'working' | 'broken' | 'partial' | 'untested'; // Tool status
  statusNote?: string; // Details about status
}

/**
 * Configuration for tool registry behavior
 */
export interface ToolRegistryConfig {
  role?: string; // Predefined role (developer, storyteller, researcher, etc.)
  enabledCategories?: string[];
  enabledTools?: string[];
  disabledCategories?: string[];
  disabledTools?: string[];
  defaultEnabled?: boolean;
  hideUnacceptable?: boolean; // Hide tools with known issues (default: false for developer role)
}

/**
 * Category mappings for tool organization
 */
export const TOOL_CATEGORIES = {
  memory: [
    'miadi-get-memory', 'miadi-store-memory', 'miadi-update-memory-ttl',
    'miadi-get-memory-meta', 'miadi-scan-keys', 'miadi-gather-memory-values',
    'miadi-collect-memory', 'miadi-view-key-content', 'miadi-search-cluster'
  ],
  spiral: [
    'miadi-store-spiral', 'miadi-get-spiral', 'miadi-spiral-descent',
    'miadi-recent-spiral', 'miadi-search-spiral', 'miadi-spiral-stats',
    'miadi-queue-review', 'miadi-collect-spiral'
  ],
  diary: [
    'miadi-create-diary', 'miadi-set-intention', 'miadi-add-reflection',
    'miadi-walking-entry', 'miadi-query-diary', 'miadi-diary-stats',
    'miadi-diary-patterns', 'miadi-export-diary', 'miadi-process-ceremony',
    'miadi-ceremony-list', 'miadi-ceremony-create',
    'miadi-ceremony-directions', 'miadi-ceremony-phase'
  ],
  storytelling: [
    'miadi-begin-story-session', 'miadi-generate-outline', 'miadi-generate-story',
    'miadi-close-story-session', 'miadi-story-context', 'miadi-remix-stories',
    'miadi-active-sessions', 'miadi-store-story-spiral'
  ],
  'live-story-monitor': [
    'miadi-lsm-generate-scene', 'miadi-lsm-archive-scene', 
    'miadi-lsm-get-archives', 'miadi-lsm-get-events', 'miadi-lsm-get-reflections'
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
  ],
  stc: [
    'miadi-stc-list-workspaces', 'miadi-stc-upsert-workspace', 'miadi-stc-delete-workspace',
    'miadi-stc-get-stats', 'miadi-stc-get-mentions', 'miadi-stc-get-charts',
    'miadi-stc-chart-action'
  ],
  'narrative-performance': [
    'miadi-create-performance', 'miadi-get-performance', 'miadi-delete-performance',
    'miadi-list-performances'
  ],
  'data-structures': [
    'miadi-get-lattice', 'miadi-store-lattice', 'miadi-delete-lattice', 'miadi-list-lattices',
    'miadi-get-redstone', 'miadi-store-redstone', 'miadi-delete-redstone', 'miadi-list-redstones',
    'miadi-get-cluster-visualization'
  ],
  rag: [
    'miadi-rag-execute', 'miadi-rag-status', 'miadi-rag-results', 'miadi-rag-execute-and-wait'
  ],
  'database-intelligence': [
    'miadi-db-threeways-summary', 'miadi-db-stats', 'miadi-db-health'
  ],
  integration: [
    'miadi-get-labels', 'miadi-upsert-label', 'miadi-get-webhooks', 'miadi-configure-webhook',
    'miadi-get-narrative-templates', 'miadi-upsert-narrative-template',
    'miadi-execute-flowise', 'miadi-get-multiverse-state', 'miadi-sync-multiverse',
    'miadi-get-cache-stats', 'miadi-clear-cache'
  ],
  pde: [
    'miadi-pde-list-decompositions', 'miadi-pde-get-decomposition',
    'miadi-pde-store-decomposition', 'miadi-pde-get-validation',
    'miadi-pde-store-validation', 'miadi-pde-get-review'
  ]
};

/**
 * Role-based tool selection presets
 * Define minimal, focused toolsets for different user roles
 */
export const TOOL_ROLES = {
  architect: {
    description: '🧠 System architecture, forge, and integration tools (Mia)',
    categories: ['forge', 'stc', 'integration', 'capability'],
    enabledTools: ['miadi-get-memory', 'miadi-get-memory-meta', 'miadi-scan-keys', 'miadi-db-health']
  },
  storyteller: {
    description: '🌸 Narrative creation, performance, and monitoring (Miette)',
    categories: ['storytelling', 'narrative-performance', 'live-story-monitor', 'diary'],
    enabledTools: ['miadi-get-memory', 'miadi-store-memory', 'miadi-ai-request']
  },
  keeper: {
    description: '🌊 Memory, spiral, and data structure preservation (Tushell)',
    categories: ['memory', 'spiral', 'data-structures'],
    enabledTools: ['miadi-db-stats', 'miadi-db-threeways-summary']
  },
  operator: {
    description: '⚙️ Workflow execution, sessions, and agent coordination',
    categories: ['session', 'workflow', 'ai'],
    enabledTools: ['miadi-get-memory', 'miadi-store-memory', 'miadi-resolve-capabilities']
  },
  analyst: {
    description: '🔍 Research, RAG, and database intelligence',
    categories: ['rag', 'database-intelligence'],
    enabledTools: ['miadi-get-memory', 'miadi-scan-keys', 'miadi-gather-memory-values', 'miadi-search-cluster']
  },
  developer: {
    description: '🛠️ Full system access (unfiltered)',
    categories: Object.keys(TOOL_CATEGORIES)
  },
  minimal: {
    description: '🌱 Core memory operations only',
    categories: ['memory']
  }
};

/**
 * Registry for managing MCP tool registration with environment-based selection
 */
export class ToolRegistry {
  private tools: Map<string, ToolDefinition> = new Map();
  private config: ToolRegistryConfig;

  constructor(config: ToolRegistryConfig) {
    this.config = this.resolveRoleConfig(config);
    this.validateConfig();
  }

  /**
   * Resolve role-based configuration into specific tool/category settings
   */
  private resolveRoleConfig(config: ToolRegistryConfig): ToolRegistryConfig {
    if (!config.role) {
      return config;
    }

    const role = TOOL_ROLES[config.role as keyof typeof TOOL_ROLES];
    if (!role) {
      console.error(`⚠️  Unknown role: ${config.role}`);
      console.error(`   Valid roles: ${Object.keys(TOOL_ROLES).join(', ')}`);
      return config;
    }

    // Role config takes precedence, but can be overridden by explicit settings
    const resolvedConfig: ToolRegistryConfig = {
      ...config,
      enabledCategories: config.enabledCategories || (role as any).categories,
      enabledTools: config.enabledTools || (role as any).enabledTools,
      // Developer role sees broken tools by default (unless explicitly hidden)
      // All other roles hide broken tools by default
      hideUnacceptable: config.hideUnacceptable !== undefined 
        ? config.hideUnacceptable 
        : config.role !== 'developer'
    };

    console.error(`📋 Using role: ${config.role} - ${role.description}`);
    if (resolvedConfig.hideUnacceptable) {
      console.error(`   🚫 Hiding broken/partial tools (MIADI_HIDE_UNACCEPTABLE=true)`);
    } else {
      console.error(`   ⚠️  Showing all tools including broken ones (developer mode)`);
    }
    return resolvedConfig;
  }

  /**
   * Register a tool with the registry
   */
  register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  /**
   * Check if a specific tool should be enabled based on configuration
   */
  isToolEnabled(toolName: string): boolean {
    const tool = this.tools.get(toolName);
    if (!tool) return false;

    // If hideUnacceptable is enabled, hide broken/partial tools
    if (this.config.hideUnacceptable && tool.status && ['broken', 'partial'].includes(tool.status)) {
      return false;
    }

    // Check category-level enablement
    const categoryEnabled = this.isCategoryEnabled(tool.category);
    const toolSpecificallyDisabled = this.config.disabledTools?.includes(toolName);
    const toolSpecificallyEnabled = this.config.enabledTools?.includes(toolName);

    // Priority: specific tool settings > category settings > default
    if (toolSpecificallyEnabled) return true;
    if (toolSpecificallyDisabled) return false;
    return categoryEnabled;
  }

  /**
   * Check if a category should be enabled based on configuration
   */
  private isCategoryEnabled(category: string): boolean {
    // If specific tools are enabled but no categories are specified,
    // default to false for category-based enablement
    if (this.config.enabledTools && !this.config.enabledCategories) {
      return false;
    }
    
    if (this.config.enabledCategories) {
      return this.config.enabledCategories.includes(category);
    }
    if (this.config.disabledCategories) {
      return !this.config.disabledCategories.includes(category);
    }
    return this.config.defaultEnabled ?? true;
  }

  /**
   * Get all enabled tools
   */
  getEnabledTools(): ToolDefinition[] {
    return Array.from(this.tools.values()).filter(tool => 
      this.isToolEnabled(tool.name)
    );
  }

  /**
   * Get all registered tools (regardless of enabled status)
   */
  getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * Validate the registry configuration
   */
  validateConfig(): void {
    const validCategories = Object.keys(TOOL_CATEGORIES);
    
    const checkCategories = (categories?: string[], context: string = '') => {
      categories?.forEach(cat => {
        if (!validCategories.includes(cat)) {
          console.error(`⚠️  Unknown category in ${context}: ${cat}`);
          console.error(`   Valid categories: ${validCategories.join(', ')}`);
        }
      });
    };

    checkCategories(this.config.enabledCategories, 'enabledCategories');
    checkCategories(this.config.disabledCategories, 'disabledCategories');

    // Check for conflicting configuration
    if (this.config.enabledCategories && this.config.disabledCategories) {
      const conflict = this.config.enabledCategories.find(cat => 
        this.config.disabledCategories?.includes(cat)
      );
      if (conflict) {
        console.error(`⚠️  Category '${conflict}' is both enabled and disabled`);
      }
    }
  }

  /**
   * Register all enabled tools with the MCP server
   */
  registerAllEnabledTools(server: any): void {
    const enabledTools = this.getEnabledTools();
    const totalTools = this.tools.size;
    
    console.error(`🔧 Tool Registry Configuration:`);
    console.error(`   Total tools available: ${totalTools}`);
    console.error(`   Tools to register: ${enabledTools.length}`);
    
    if (enabledTools.length < totalTools) {
      const disabledCount = totalTools - enabledTools.length;
      console.error(`   Tools disabled: ${disabledCount}`);
      
      // Count and report broken tools
      const brokenTools = Array.from(this.tools.values()).filter(t => 
        t.status === 'broken' && !this.isToolEnabled(t.name)
      );
      if (brokenTools.length > 0) {
        console.error(`   ⚠️  Broken tools hidden: ${brokenTools.length}`);
        if (!this.config.hideUnacceptable) {
          console.error(`   💡 Set MIADI_HIDE_UNACCEPTABLE=true to hide broken tools`);
        }
      }
    }

    // Group enabled tools by category for logging
    const enabledByCategory: Record<string, string[]> = {};
    const enabledWithIssues: string[] = [];
    
    enabledTools.forEach(tool => {
      if (!enabledByCategory[tool.category]) {
        enabledByCategory[tool.category] = [];
      }
      enabledByCategory[tool.category].push(tool.name);
      
      if (tool.status && ['broken', 'partial'].includes(tool.status)) {
        enabledWithIssues.push(`${tool.name} (${tool.status})`);
      }
    });

    console.error(`📋 Enabled tool categories:`);
    Object.entries(enabledByCategory).forEach(([category, tools]) => {
      console.error(`   ${category}: ${tools.length} tools`);
    });
    
    if (enabledWithIssues.length > 0) {
      console.error(`⚠️  Tools with known issues still enabled:`);
      enabledWithIssues.forEach(tool => console.error(`   - ${tool}`));
    }
    
    // Same failure shape as the remote server: a thrown portal error becomes a
    // structured, self-explaining result rather than a JSON-RPC error carrying
    // one flattened sentence.
    enabledTools.forEach(tool => {
      const guarded = async (args: any) => {
        try {
          return await tool.handler(args);
        } catch (error: any) {
          const failure = toFailure(error, tool.name);
          console.error(`[${tool.name}] ${failure.status ?? '—'} ${failure.message}`);
          return {
            isError: true,
            content: [{ type: 'text', text: JSON.stringify(failure, null, 2) }]
          };
        }
      };
      server.tool(tool.name, tool.description, tool.schema, guarded);
    });

    console.error(`✅ ${enabledTools.length} tools registered successfully`);
  }

  /**
   * Get configuration summary for debugging
   */
  getConfigSummary(): string {
    const lines = ['Tool Registry Configuration:'];
    
    if (this.config.enabledCategories) {
      lines.push(`  Enabled Categories: ${this.config.enabledCategories.join(', ')}`);
    }
    if (this.config.disabledCategories) {
      lines.push(`  Disabled Categories: ${this.config.disabledCategories.join(', ')}`);
    }
    if (this.config.enabledTools) {
      lines.push(`  Enabled Tools: ${this.config.enabledTools.join(', ')}`);
    }
    if (this.config.disabledTools) {
      lines.push(`  Disabled Tools: ${this.config.disabledTools.join(', ')}`);
    }
    
    lines.push(`  Default Enabled: ${this.config.defaultEnabled ?? true}`);
    
    const enabledCount = this.getEnabledTools().length;
    const totalCount = this.tools.size;
    lines.push(`  Result: ${enabledCount}/${totalCount} tools enabled`);
    
    return lines.join('\n');
  }
}
