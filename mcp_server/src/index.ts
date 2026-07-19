#!/usr/bin/env node

import dotenv from 'dotenv';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getEnvVar, logToolUsage, createMCPResponse, parseToolSelection, loadEnvironmentVariables } from './utils';
import { ToolRegistry, ToolDefinition } from './tool-registry';
import { memoryTools } from './tools/memory-tools';
import { sessionTools } from './tools/session-tools';
import { capabilityTools } from './tools/capability-tools';
import { aiTools } from './tools/ai-tools';
import { workflowTools } from './tools/workflow-tools';
import { forgeTools } from './tools/forge-tools';
import { spiralMemoryTools } from './tools/spiral-memory-tools';
import { honchoTools } from './tools/honcho-tools';
import { ceremonialDiaryTools } from './tools/ceremonial-diary-tools';
import { storytellingTools } from './tools/storytelling-tools';
import { liveStoryMonitorTools } from './tools/live-story-monitor-tools';
import { narrativeBridgeTools } from './tools/narrative-bridge-tools';
import { stcTools } from './tools/stc-tools';
import { narrativePerformanceTools } from './tools/narrative-performance-tools';
import { dataStructureTools } from './tools/data-structure-tools';
import { ragTools } from './tools/rag-tools';
import { databaseIntelligenceTools } from './tools/database-intelligence-tools';
import { integrationTools } from './tools/integration-tools';
import { z } from "zod";

// Enhanced environment loading with fallback to $HOME/.env
loadEnvironmentVariables();

// Load environment variables from current directory .env (if it exists)
dotenv.config();

/**
 * Miadi MCP Server
 * 
 * This server exposes the Miadi Three-Pathway Agent System API as MCP tools
 * that Claude can use for agent session management, memory operations, and AI integration.
 */

// Validate required environment variables
try {
  getEnvVar('EH_TOKEN');
  const apiUrl = getEnvVar('EH_API_URL', 'http://localhost:3335');
  console.error(`✅ Environment variables validated (API: ${apiUrl})`);
} catch (error: any) {
  console.error('❌ Environment validation failed:', error.message);
  process.exit(1);
}

// Initialize tool registry with environment configuration
const toolRegistry = new ToolRegistry(parseToolSelection());

// Create MCP server instance
const server = new McpServer(
  {
    name: "@miadi/mcp",
    version: "1.4.13",
  },
  {
    capabilities: {
      // Define capabilities if needed, e.g., "prompts": {}
    },
  }
);

/**
 * Define all available tools with the registry
 */
function defineAllTools(): void {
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

  toolRegistry.register({
    name: 'miadi-store-memory',
    category: 'memory',
    description: 'Store data in memory with TTL',
    schema: {
      key: z.string().describe('The key to store the memory under'),
      value: z.string().describe('The value to store'),
      ttl: z.number().optional().describe('Time to live for the memory in seconds'),
      type: z.enum(['string', 'hash', 'list']).optional().describe('Type of memory to store'),
    },
    handler: async (args: any) => {
      logToolUsage('miadi-store-memory', args);
      const { key, value, ttl, type } = args;
      const result = await memoryTools.storeMemory(key, value, ttl, type);
      return createMCPResponse(result, 'miadi-store-memory');
    }
  });

  toolRegistry.register({
    name: 'miadi-update-memory-ttl',
    category: 'memory',
    description: 'Update memory TTL',
    schema: {
      key: z.string().describe('The key to update TTL for'),
      ttl: z.number().describe('Time to live in seconds')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-update-memory-ttl', args);
      const { key, ttl } = args;
      const result = await memoryTools.updateMemoryTTL(key, ttl);
      return createMCPResponse(result, 'miadi-update-memory-ttl');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-memory-meta',
    category: 'memory',
    description: 'Get memory meta',
    schema: {
      key: z.string().describe('The key to get metadata for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-memory-meta', args);
      const { key } = args;
      const result = await memoryTools.getMemoryMeta(key);
      return createMCPResponse(result, 'miadi-get-memory-meta');
    }
  });

  toolRegistry.register({
    name: 'miadi-scan-keys',
    category: 'memory',
    description: 'Scan Redis keys',
    schema: {
      pattern: z.string().optional().describe('Redis glob pattern for key matching (default: "*")'),
      regex: z.string().optional().describe('Regular expression for key matching'),
      limit: z.number().optional().describe('Maximum number of keys to return')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-scan-keys', args);
      const { pattern, regex, limit } = args;
      const result = await memoryTools.scanKeys(pattern, regex, limit);
      return createMCPResponse(result, 'miadi-scan-keys');
    }
  });

  toolRegistry.register({
    name: 'miadi-gather-memory-values',
    category: 'memory',
    description: 'Gather memory values',
    schema: {
      pattern: z.string().optional().describe('Pattern to match when gathering keys'),
      regex: z.string().optional().describe('Regular expression for key matching'),
      limit: z.number().optional().describe('Maximum number of values to return'),
      scanLimit: z.number().optional().describe('Maximum number of keys to scan')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-gather-memory-values', args);
      const { pattern, regex, limit, scanLimit } = args;
      const result = await memoryTools.gatherMemoryValues(pattern, regex, limit, scanLimit);
      return createMCPResponse(result, 'miadi-gather-memory-values');
    }
  });

  toolRegistry.register({
    name: 'miadi-collect-memory',
    category: 'memory',
    description: 'Collect memory',
    schema: {
      keys: z.array(z.string()).describe('Array of keys to collect memory from')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-collect-memory', args);
      const { keys } = args;
      const result = await memoryTools.collectMemory(keys);
      return createMCPResponse(result, 'miadi-collect-memory');
    }
  });

  toolRegistry.register({
    name: 'miadi-view-key-content',
    category: 'memory',
    description: 'View key content',
    schema: {
      key: z.string().describe('The key to view content for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-view-key-content', args);
      const { key } = args;
      const result = await memoryTools.viewKeyContent(key);
      return createMCPResponse(result, 'miadi-view-key-content');
    }
  });

  toolRegistry.register({
    name: 'miadi-search-cluster',
    category: 'memory',
    description: 'Search cluster',
    schema: {
      term: z.string().describe('Search term to find in cluster')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-search-cluster', args);
      const { term } = args;
      const result = await memoryTools.searchCluster(term);
      return createMCPResponse(result, 'miadi-search-cluster');
    }
  });

  // Session Management
  toolRegistry.register({
    name: 'miadi-start-session',
    category: 'session',
    description: '⚠️ PARTIAL: Start new agent session. Infrastructure exists but persona/mode system does not deliver expected value (see TOOL_STATUS.md). Basic session lifecycle works.',
    schema: {
      persona: z.string().describe('Persona ID to activate (e.g., "mia-recursive-architect")'),
      mode: z.string().describe('Mode ID to activate (e.g., "desktop", "walking")'),
      userId: z.string().optional().describe('User identifier'),
      contextOverrides: z.array(z.object({
        name: z.string(),
        type: z.enum(['location', 'device', 'activity', 'time', 'custom']),
        value: z.union([z.string(), z.number(), z.boolean(), z.record(z.any())]),
        description: z.string().optional()
      })).optional().describe('Context variable overrides')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-start-session', args);
      const { persona, mode, userId, contextOverrides } = args;
      const result = await sessionTools.startSession(persona, mode, userId, contextOverrides);
      return createMCPResponse(result, 'miadi-start-session');
    },
    status: 'partial',
    statusNote: 'Basic session lifecycle works but persona/mode system unsatisfactory'
  });

  toolRegistry.register({
    name: 'miadi-get-current-session',
    category: 'session',
    description: '⚠️ PARTIAL: Get current session details. Returns session data but persona/mode system meaningless (see TOOL_STATUS.md).',
    schema: {
      sessionId: z.string().optional().describe('Session ID to retrieve details for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-current-session', args);
      const { sessionId } = args;
      const result = await sessionTools.getCurrentSession(sessionId);
      return createMCPResponse(result, 'miadi-get-current-session');
    },
    status: 'partial',
    statusNote: 'Returns data but without working persona/mode system'
  });

  toolRegistry.register({
    name: 'miadi-switch-mode',
    category: 'session',
    description: '❌ BROKEN - DO NOT USE: Switch mode in existing session. Mode switching never reliably worked (see TOOL_STATUS.md for details).',
    schema: {
      sessionId: z.string().describe('Session ID to switch mode for'),
      newMode: z.string().describe('New mode ID to activate'),
      contextOverrides: z.array(z.object({
        name: z.string(),
        type: z.enum(['location', 'device', 'activity', 'time', 'custom']),
        value: z.union([z.string(), z.number(), z.boolean(), z.record(z.any())]),
        description: z.string().optional()
      })).optional().describe('Context variable overrides')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-switch-mode', args);
      const { sessionId, newMode, contextOverrides } = args;
      const result = await sessionTools.switchMode(sessionId, newMode, contextOverrides);
      return createMCPResponse(result, 'miadi-switch-mode');
    },
    status: 'broken',
    statusNote: 'Mode switching never reliably worked - see rispecs/edgehub-ava/agent-system/STATUS.md'
  });

  toolRegistry.register({
    name: 'miadi-switch-persona',
    category: 'session',
    description: '❌ BROKEN - DO NOT USE: Switch persona in session. Persona switching never functionally integrated (see TOOL_STATUS.md).',
    schema: {
      sessionId: z.string().describe('Session ID to switch persona for'),
      newPersona: z.string().describe('New persona ID to activate'),
      preserveMode: z.boolean().optional().describe('Whether to preserve current mode')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-switch-persona', args);
      const { sessionId, newPersona, preserveMode } = args;
      const result = await sessionTools.switchPersona(sessionId, newPersona, preserveMode);
      return createMCPResponse(result, 'miadi-switch-persona');
    },
    status: 'broken',
    statusNote: 'Persona switching never functionally integrated'
  });

  toolRegistry.register({
    name: 'miadi-end-session',
    category: 'session',
    description: '⚠️ PARTIAL: End active session. Works but part of unsatisfactory agent system (see TOOL_STATUS.md).',
    schema: {
      sessionId: z.string().describe('Session ID to end')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-end-session', args);
      const { sessionId } = args;
      const result = await sessionTools.endSession(sessionId);
      return createMCPResponse(result, 'miadi-end-session');
    },
    status: 'partial',
    statusNote: 'Works but part of unsatisfactory agent system'
  });

  toolRegistry.register({
    name: 'miadi-list-sessions',
    category: 'session',
    description: 'List active sessions',
    schema: {
      userId: z.string().optional().describe('User ID to filter sessions by'),
      limit: z.number().optional().describe('Maximum number of sessions to return'),
      offset: z.number().optional().describe('Offset for pagination')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-list-sessions', args);
      const { userId, limit, offset } = args;
      const result = await sessionTools.listSessions(userId, limit, offset);
      return createMCPResponse(result, 'miadi-list-sessions');
    }
  });

  // Capability Resolution
  toolRegistry.register({
    name: 'miadi-resolve-capabilities',
    category: 'capability',
    description: '⚠️ PARTIAL: Resolve capabilities for persona/mode. Resolves capabilities but not connected to actual agent behaviors (see TOOL_STATUS.md).',
    schema: {
      persona: z.string().describe('Persona ID to resolve capabilities for'),
      mode: z.string().describe('Mode ID to resolve capabilities for'),
      context: z.record(z.any()).optional().describe('Context variables for capability resolution')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-resolve-capabilities', args);
      const { persona, mode, context } = args;
      const result = await capabilityTools.resolveCapabilities(persona, mode, context);
      return createMCPResponse(result, 'miadi-resolve-capabilities');
    },
    status: 'partial',
    statusNote: 'Resolves capabilities but not connected to actual agent behaviors'
  });

  toolRegistry.register({
    name: 'miadi-get-agent-info',
    category: 'capability',
    description: 'Get comprehensive agent system info',
    schema: {},
    handler: async (args: any) => {
      logToolUsage('miadi-get-agent-info', args);
      const result = await capabilityTools.getAgentInfo();
      return createMCPResponse(result, 'miadi-get-agent-info');
    }
  });

  toolRegistry.register({
    name: 'miadi-detect-cues',
    category: 'capability',
    description: '⚠️ PARTIAL: Detect mode/persona switch cues from text. Detects cues but auto-switching created unexpected transitions (see TOOL_STATUS.md).',
    schema: {
      text: z.string().describe('Text to analyze for cues'),
      currentSession: z.record(z.any()).optional().describe('Current session context'),
      availableModes: z.array(z.string()).optional().describe('Available modes to detect cues for'),
      availablePersonas: z.array(z.string()).optional().describe('Available personas to detect cues for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-detect-cues', args);
      const { text, currentSession, availableModes, availablePersonas } = args;
      const result = await capabilityTools.detectCues(text, currentSession, availableModes, availablePersonas);
      return createMCPResponse(result, 'miadi-detect-cues');
    },
    status: 'partial',
    statusNote: 'Detects cues but auto-switching created unexpected transitions'
  });

  // AI Integration
  toolRegistry.register({
    name: 'miadi-openai-request',
    category: 'ai',
    description: 'Make OpenAI API requests',
    schema: {
      prompt: z.string().describe('Prompt to send to OpenAI'),
      modelId: z.string().optional().describe('OpenAI model ID to use'),
      maxTokens: z.number().optional().describe('Maximum tokens to generate'),
      temperature: z.number().optional().describe('Temperature for response generation'),
      stream: z.boolean().optional().describe('Whether to stream the response')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-openai-request', args);
      const { prompt, modelId, maxTokens, temperature, stream } = args;
      const result = await aiTools.openaiRequest(prompt, modelId, maxTokens, temperature, stream);
      return createMCPResponse(result, 'miadi-openai-request');
    }
  });

  toolRegistry.register({
    name: 'miadi-ai-request',
    category: 'ai',
    description: 'Make generic AI requests',
    schema: {
      prompt: z.string().describe('Prompt to send to AI model'),
      modelId: z.string().optional().describe('AI model ID to use'),
      maxTokens: z.number().optional().describe('Maximum tokens to generate'),
      temperature: z.number().optional().describe('Temperature for response generation')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-ai-request', args);
      const { prompt, modelId, maxTokens, temperature } = args;
      const result = await aiTools.aiRequest(prompt, modelId, maxTokens, temperature);
      return createMCPResponse(result, 'miadi-ai-request');
    }
  });

  // Workflow Management
  toolRegistry.register({
    name: 'miadi-register-agent',
    category: 'workflow',
    description: '❌ BROKEN - DO NOT USE: Register agent for GitHub events. Agent subscription system never worked satisfactorily (see TOOL_STATUS.md). Use at your own risk.',
    schema: {
      agentId: z.string().describe('Agent ID to register'),
      eventTypes: z.array(z.string()).describe('Event types to register for'),
      callbackUrl: z.string().describe('Callback URL for events')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-register-agent', args);
      const { agentId, eventTypes, callbackUrl } = args;
      const result = await workflowTools.registerAgent(agentId, eventTypes, callbackUrl);
      return createMCPResponse(result, 'miadi-register-agent');
    },
    status: 'broken',
    statusNote: 'Agent subscription system never worked satisfactorily - see rispecs/edgehub-ava/agent-system/STATUS.md'
  });

  toolRegistry.register({
    name: 'miadi-get-agent-events',
    category: 'workflow',
    description: '❌ BROKEN - DO NOT USE: Check for agent events. Part of broken agent subscription system (see TOOL_STATUS.md).',
    schema: {
      agentId: z.string().describe('Agent ID to check events for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-agent-events', args);
      const { agentId } = args;
      const result = await workflowTools.getAgentEvents(agentId);
      return createMCPResponse(result, 'miadi-get-agent-events');
    },
    status: 'broken',
    statusNote: 'Part of broken agent subscription system'
  });

  toolRegistry.register({
    name: 'miadi-get-workflow-howto',
    category: 'workflow',
    description: 'Get workflow setup guides',
    schema: {
      topic: z.string().describe('Topic to get workflow guide for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-workflow-howto', args);
      const { topic } = args;
      const result = await workflowTools.getWorkflowHowto(topic);
      return createMCPResponse(result, 'miadi-get-workflow-howto');
    }
  });

  // Forge Operations
  toolRegistry.register({
    name: 'miadi-get-forge-state',
    category: 'forge',
    description: 'Get current forge state',
    schema: {},
    handler: async (args: any) => {
      logToolUsage('miadi-get-forge-state', args);
      const result = await forgeTools.getForgeState();
      return createMCPResponse(result, 'miadi-get-forge-state');
    }
  });

  toolRegistry.register({
    name: 'miadi-update-forge-state',
    category: 'forge',
    description: 'Update forge state',
    schema: {
      state: z.record(z.any()).describe('New forge state data')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-update-forge-state', args);
      const { state } = args;
      const result = await forgeTools.updateForgeState(state);
      return createMCPResponse(result, 'miadi-update-forge-state');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-glyph-map',
    category: 'forge',
    description: 'Get glyph map information',
    schema: {},
    handler: async (args: any) => {
      logToolUsage('miadi-get-glyph-map', args);
      const result = await forgeTools.getGlyphMap();
      return createMCPResponse(result, 'miadi-get-glyph-map');
    }
  });

  // Narrative Bridge Operations
  toolRegistry.register({
    name: 'miadi-analyze-narrative-event',
    category: 'narrative',
    description: 'Analyze a GitHub event through three-universe narrative lens',
    schema: {
      eventType: z.string().describe('Type of webhook event (issues, push, pull_request, etc.)'),
      eventId: z.string().describe('Unique identifier for the event'),
      repository: z.string().describe('Repository name'),
      action: z.string().describe('Action associated with the event'),
      timestamp: z.string().describe('Event timestamp in ISO 8601 format'),
      sender: z.string().describe('User or entity that triggered the event'),
      payload: z.record(z.unknown()).describe('Full webhook payload as JSON')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-analyze-narrative-event', args);
      const { eventType, eventId, repository, action, timestamp, sender, payload } = args;
      const result = await narrativeBridgeTools.analyzeEvent(
        eventType,
        eventId,
        repository,
        action,
        timestamp,
        sender,
        payload
      );
      return createMCPResponse(result, 'miadi-analyze-narrative-event');
    }
  });

  toolRegistry.register({
    name: 'miadi-create-story-beat',
    category: 'narrative',
    description: 'Create a story beat from analyzed narrative event',
    schema: {
      eventId: z.string().describe('Event identifier'),
      analysis: z.object({
        engineer: z.object({
          intent: z.string(),
          confidence: z.number(),
          suggested_flows: z.array(z.string()),
          context: z.record(z.unknown())
        }),
        ceremony: z.object({
          intent: z.string(),
          confidence: z.number(),
          suggested_flows: z.array(z.string()),
          context: z.record(z.unknown())
        }),
        story_engine: z.object({
          intent: z.string(),
          confidence: z.number(),
          suggested_flows: z.array(z.string()),
          context: z.record(z.unknown())
        }),
        lead_universe: z.enum(['engineer', 'ceremony', 'story_engine']),
        coherence_score: z.number()
      }).describe('Three-universe analysis result'),
      rawPayload: z.record(z.unknown()).describe('Original webhook payload')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-create-story-beat', args);
      const { eventId, analysis, rawPayload } = args;
      const result = await narrativeBridgeTools.createBeat(eventId, analysis, rawPayload);
      return createMCPResponse(result, 'miadi-create-story-beat');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-narrative-position',
    category: 'narrative',
    description: 'Get current position in narrative arc with story beats and progression metrics',
    schema: {},
    handler: async (args: any) => {
      logToolUsage('miadi-get-narrative-position', args);
      const result = await narrativeBridgeTools.getNarrativePosition();
      return createMCPResponse(result, 'miadi-get-narrative-position');
    }
  });

  toolRegistry.register({
    name: 'miadi-process-webhook-event',
    category: 'narrative',
    description: 'Process complete webhook event flow: analyze, create beat, get position',
    schema: {
      eventType: z.string().describe('Type of webhook event (issues, push, pull_request, etc.)'),
      eventId: z.string().describe('Unique identifier for the event'),
      repository: z.string().describe('Repository name'),
      action: z.string().describe('Action associated with the event'),
      timestamp: z.string().describe('Event timestamp in ISO 8601 format'),
      sender: z.string().describe('User or entity that triggered the event'),
      payload: z.record(z.unknown()).describe('Full webhook payload as JSON')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-process-webhook-event', args);
      const { eventType, eventId, repository, action, timestamp, sender, payload } = args;
      const result = await narrativeBridgeTools.processWebhookEvent(
        eventType,
        eventId,
        repository,
        action,
        timestamp,
        sender,
        payload
      );
      return createMCPResponse(result, 'miadi-process-webhook-event');
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // STC Bot Management Operations
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  toolRegistry.register({
    name: 'miadi-stc-list-workspaces',
    category: 'stc',
    description: 'List all STC workspaces or resolve a specific repository workspace mapping',
    schema: {
      repository: z.string().optional().describe('Repository (owner/repo) to resolve; omit to list all')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-list-workspaces', args);
      const result = await stcTools.listWorkspaces(args.repository);
      return createMCPResponse(result, 'miadi-stc-list-workspaces');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-upsert-workspace',
    category: 'stc',
    description: 'Create or update an STC workspace mapping (repository → local path)',
    schema: {
      repository: z.string().describe('Repository in owner/repo format'),
      localPath: z.string().describe('Local filesystem path for workspace'),
      description: z.string().optional().describe('Optional workspace description')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-upsert-workspace', args);
      const result = await stcTools.upsertWorkspace(args.repository, args.localPath, args.description);
      return createMCPResponse(result, 'miadi-stc-upsert-workspace');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-delete-workspace',
    category: 'stc',
    description: 'Delete an STC workspace mapping by ID',
    schema: {
      id: z.string().describe('Workspace ID to delete')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-delete-workspace', args);
      const result = await stcTools.deleteWorkspace(args.id);
      return createMCPResponse(result, 'miadi-stc-delete-workspace');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-get-stats',
    category: 'stc',
    description: 'Get STC bot activity statistics (mention counts, daily breakdown)',
    schema: {
      bot: z.enum(['stcgoal', 'stcissue', 'stcmastery']).optional().describe('Filter by bot; omit for all bots'),
      period: z.enum(['day', 'week', 'month']).optional().describe('Stats period (default: week)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-get-stats', args);
      const result = await stcTools.getStats(args.bot, args.period);
      return createMCPResponse(result, 'miadi-stc-get-stats');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-get-mentions',
    category: 'stc',
    description: 'Get STC bot mentions with full data packages (mention + webhook + beat)',
    schema: {
      bot: z.enum(['stcgoal', 'stcissue', 'stcmastery']).optional().describe('Filter by bot'),
      repository: z.string().optional().describe('Filter by repository'),
      context: z.enum(['issue', 'comment', 'pr', 'assignment', 'review', 'member']).optional().describe('Filter by context'),
      limit: z.number().optional().describe('Max results (default 50)'),
      startDate: z.string().optional().describe('Start date ISO 8601'),
      endDate: z.string().optional().describe('End date ISO 8601')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-get-mentions', args);
      const result = await stcTools.getMentions(args.bot, args.repository, args.context, args.limit, args.startDate, args.endDate);
      return createMCPResponse(result, 'miadi-stc-get-mentions');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-get-charts',
    category: 'stc',
    description: 'Get structural tension charts for a repository workspace',
    schema: {
      repository: z.string().describe('Repository in owner/repo format'),
      full: z.boolean().optional().describe('Return full chart data (default true)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-get-charts', args);
      const result = await stcTools.getCharts(args.repository, args.full);
      return createMCPResponse(result, 'miadi-stc-get-charts');
    }
  });

  toolRegistry.register({
    name: 'miadi-stc-chart-action',
    category: 'stc',
    description: 'Perform STC chart action: initialize, add-observation, add-action, add-beat, commit, sync',
    schema: {
      action: z.enum(['initialize', 'add-observation', 'add-action', 'add-beat', 'commit', 'sync']).describe('Chart action to perform'),
      repository: z.string().describe('Repository in owner/repo format'),
      observation: z.string().optional().describe('Observation text (for add-observation)'),
      title: z.string().optional().describe('Action step title (for add-action) or beat title (for add-beat)'),
      message: z.string().optional().describe('Commit message (for commit)'),
      desiredOutcome: z.string().optional().describe('Desired outcome (for initialize)'),
      currentReality: z.string().optional().describe('Current reality (for initialize/add-action)'),
      act: z.number().optional().describe('Narrative act number (for add-beat)'),
      type_dramatic: z.string().optional().describe('Dramatic type (for add-beat)'),
      description: z.string().optional().describe('Description (for add-beat)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-stc-chart-action', args);
      const { action, repository, ...payload } = args;
      const result = await stcTools.chartAction(action, repository, payload);
      return createMCPResponse(result, 'miadi-stc-chart-action');
    }
  });

  // ============================================================================
  // NARRATIVE PERFORMANCE TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-create-performance',
    category: 'narrative-performance',
    description: '❔ UNTESTED (v2.0): Create narrative performance session (text-to-audio with ceremonial pacing). Implementation complete but not validated against live API.',
    schema: {
      textContent: z.string().describe('Text content to transform into audio'),
      mode: z.enum(['soft_ritual', 'emotional_storytelling', 'technical_epic']).optional().describe('Performance mode'),
      performerName: z.string().optional().describe('Name of performer/narrator'),
      voiceGender: z.enum(['MALE', 'FEMALE', 'NEUTRAL']).optional().describe('Voice gender'),
      languageCode: z.string().optional().describe('Language code (e.g., en-US)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-create-performance', args);
      const result = await narrativePerformanceTools.createPerformance(
        args.textContent, args.mode, args.performerName, args.voiceGender, args.languageCode
      );
      return createMCPResponse(result, 'miadi-create-performance');
    },
    status: 'untested',
    statusNote: 'New v2.0 tool - needs validation against live API'
  });

  toolRegistry.register({
    name: 'miadi-get-performance',
    category: 'narrative-performance',
    description: '❔ UNTESTED (v2.0): Get narrative performance session details. Implementation complete but not validated against live API.',
    schema: {
      sessionId: z.string().describe('Performance session ID')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-performance', args);
      const result = await narrativePerformanceTools.getPerformance(args.sessionId);
      return createMCPResponse(result, 'miadi-get-performance');
    },
    status: 'untested',
    statusNote: 'New v2.0 tool - needs validation against live API'
  });

  toolRegistry.register({
    name: 'miadi-delete-performance',
    category: 'narrative-performance',
    description: '❔ UNTESTED (v2.0): Delete a narrative performance session. Implementation complete but not validated against live API.',
    schema: {
      sessionId: z.string().describe('Performance session ID to delete')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-delete-performance', args);
      const result = await narrativePerformanceTools.deletePerformance(args.sessionId);
      return createMCPResponse(result, 'miadi-delete-performance');
    },
    status: 'untested',
    statusNote: 'New v2.0 tool - needs validation against live API'
  });

  toolRegistry.register({
    name: 'miadi-list-performances',
    category: 'narrative-performance',
    description: '❔ UNTESTED (v2.0): List all performance sessions. Implementation complete but not validated against live API.',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-list-performances', {});
      const result = await narrativePerformanceTools.listPerformances();
      return createMCPResponse(result, 'miadi-list-performances');
    },
    status: 'untested',
    statusNote: 'New v2.0 tool - needs validation against live API'
  });

  // ============================================================================
  // DATA STRUCTURE TOOLS (Lattices, Redstones, Cluster)
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-get-lattice',
    category: 'data-structures',
    description: 'Get a lattice (narrative pattern matrix) by key',
    schema: {
      key: z.string().describe('Lattice key to retrieve')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-lattice', args);
      const result = await dataStructureTools.getLattice(args.key);
      return createMCPResponse(result, 'miadi-get-lattice');
    }
  });

  toolRegistry.register({
    name: 'miadi-store-lattice',
    category: 'data-structures',
    description: 'Store or update a lattice',
    schema: {
      key: z.string().describe('Lattice key'),
      content: z.any().describe('Lattice content'),
      metadata: z.record(z.any()).optional().describe('Optional metadata')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-store-lattice', args);
      const result = await dataStructureTools.storeLattice(args.key, args.content, args.metadata);
      return createMCPResponse(result, 'miadi-store-lattice');
    }
  });

  toolRegistry.register({
    name: 'miadi-delete-lattice',
    category: 'data-structures',
    description: 'Delete a lattice',
    schema: {
      key: z.string().describe('Lattice key to delete')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-delete-lattice', args);
      const result = await dataStructureTools.deleteLattice(args.key);
      return createMCPResponse(result, 'miadi-delete-lattice');
    }
  });

  toolRegistry.register({
    name: 'miadi-list-lattices',
    category: 'data-structures',
    description: 'List all lattices matching pattern',
    schema: {
      pattern: z.string().optional().describe('Pattern to match lattice keys')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-list-lattices', args);
      const result = await dataStructureTools.listLattices(args.pattern);
      return createMCPResponse(result, 'miadi-list-lattices');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-redstone',
    category: 'data-structures',
    description: 'Get a redstone (compressed wisdom artifact) by key',
    schema: {
      key: z.string().describe('Redstone key to retrieve')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-redstone', args);
      const result = await dataStructureTools.getRedstone(args.key);
      return createMCPResponse(result, 'miadi-get-redstone');
    }
  });

  toolRegistry.register({
    name: 'miadi-store-redstone',
    category: 'data-structures',
    description: 'Store or update a redstone',
    schema: {
      key: z.string().describe('Redstone key'),
      content: z.any().describe('Redstone content'),
      metadata: z.record(z.any()).optional().describe('Optional metadata')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-store-redstone', args);
      const result = await dataStructureTools.storeRedstone(args.key, args.content, args.metadata);
      return createMCPResponse(result, 'miadi-store-redstone');
    }
  });

  toolRegistry.register({
    name: 'miadi-delete-redstone',
    category: 'data-structures',
    description: 'Delete a redstone',
    schema: {
      key: z.string().describe('Redstone key to delete')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-delete-redstone', args);
      const result = await dataStructureTools.deleteRedstone(args.key);
      return createMCPResponse(result, 'miadi-delete-redstone');
    }
  });

  toolRegistry.register({
    name: 'miadi-list-redstones',
    category: 'data-structures',
    description: 'List all redstones matching pattern',
    schema: {
      pattern: z.string().optional().describe('Pattern to match redstone keys')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-list-redstones', args);
      const result = await dataStructureTools.listRedstones(args.pattern);
      return createMCPResponse(result, 'miadi-list-redstones');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-cluster-visualization',
    category: 'data-structures',
    description: 'Get cluster visualization data for relationship mapping',
    schema: {
      centerKey: z.string().describe('Central key for cluster visualization'),
      depth: z.number().optional().describe('Depth of relationship traversal')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-cluster-visualization', args);
      const result = await dataStructureTools.getClusterVisualization(args.centerKey, args.depth);
      return createMCPResponse(result, 'miadi-get-cluster-visualization');
    }
  });

  // ============================================================================
  // RAG (RESEARCH) TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-rag-execute',
    category: 'rag',
    description: 'Execute RAG research query with Two-Eyed Seeing (returns UUID for async tracking)',
    schema: {
      query: z.string().describe('Research question to execute'),
      sessionId: z.string().optional().describe('Session ID for context continuity'),
      rephraserPrompt: z.string().optional().describe('Custom query rephrasing perspective'),
      responderPrompt: z.string().optional().describe('Custom response generation perspective'),
      westernPerspective: z.string().optional().describe('Sequential/analytical lens'),
      indigenousPerspective: z.string().optional().describe('Holistic/relational lens'),
      ceremonialPhase: z.string().optional().describe('Ceremonial alignment phase'),
      maxDuration: z.number().optional().describe('Maximum execution time in seconds')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-rag-execute', args);
      const { query, ...options } = args;
      const result = await ragTools.executeQuery(query, options);
      return createMCPResponse(result, 'miadi-rag-execute');
    }
  });

  toolRegistry.register({
    name: 'miadi-rag-status',
    category: 'rag',
    description: 'Check status of RAG query execution',
    schema: {
      uuid: z.string().describe('RAG execution UUID')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-rag-status', args);
      const result = await ragTools.getStatus(args.uuid);
      return createMCPResponse(result, 'miadi-rag-status');
    }
  });

  toolRegistry.register({
    name: 'miadi-rag-results',
    category: 'rag',
    description: 'Get results of completed RAG query',
    schema: {
      uuid: z.string().describe('RAG execution UUID')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-rag-results', args);
      const result = await ragTools.getResults(args.uuid);
      return createMCPResponse(result, 'miadi-rag-results');
    }
  });

  toolRegistry.register({
    name: 'miadi-rag-execute-and-wait',
    category: 'rag',
    description: 'Execute RAG query and wait for completion (synchronous)',
    schema: {
      query: z.string().describe('Research question to execute'),
      pollInterval: z.number().optional().describe('Polling interval in milliseconds (default: 3000)'),
      maxWait: z.number().optional().describe('Maximum wait time in milliseconds (default: 300000)'),
      sessionId: z.string().optional().describe('Session ID for context continuity'),
      rephraserPrompt: z.string().optional().describe('Custom query rephrasing perspective'),
      responderPrompt: z.string().optional().describe('Custom response generation perspective')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-rag-execute-and-wait', args);
      const { query, pollInterval, maxWait, ...options } = args;
      const result = await ragTools.executeAndWait(query, options, pollInterval, maxWait);
      return createMCPResponse(result, 'miadi-rag-execute-and-wait');
    }
  });

  // ============================================================================
  // DATABASE INTELLIGENCE TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-db-threeways-summary',
    category: 'database-intelligence',
    description: 'Get ThreeWays database change summary (what changed, how to contribute, mastery opportunities)',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-db-threeways-summary', {});
      const result = await databaseIntelligenceTools.getThreeWaysSummary();
      return createMCPResponse(result, 'miadi-db-threeways-summary');
    }
  });

  toolRegistry.register({
    name: 'miadi-db-stats',
    category: 'database-intelligence',
    description: 'Get comprehensive database statistics',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-db-stats', {});
      const result = await databaseIntelligenceTools.getDatabaseStats();
      return createMCPResponse(result, 'miadi-db-stats');
    }
  });

  toolRegistry.register({
    name: 'miadi-db-health',
    category: 'database-intelligence',
    description: 'Analyze database health and performance',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-db-health', {});
      const result = await databaseIntelligenceTools.analyzeHealth();
      return createMCPResponse(result, 'miadi-db-health');
    }
  });

  // ============================================================================
  // INTEGRATION TOOLS (GitHub, Flowise, Multiverse, Cache)
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-get-labels',
    category: 'integration',
    description: 'Get GitHub labels inventory',
    schema: {
      repo: z.string().optional().describe('Repository filter (owner/repo)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-labels', args);
      const result = await integrationTools.getLabels(args.repo);
      return createMCPResponse(result, 'miadi-get-labels');
    }
  });

  toolRegistry.register({
    name: 'miadi-upsert-label',
    category: 'integration',
    description: 'Create or update a GitHub label',
    schema: {
      name: z.string().describe('Label name'),
      color: z.string().describe('Label color (hex without #)'),
      description: z.string().optional().describe('Label description')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-upsert-label', args);
      const result = await integrationTools.upsertLabel(args);
      return createMCPResponse(result, 'miadi-upsert-label');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-webhooks',
    category: 'integration',
    description: 'Get webhook configurations',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-get-webhooks', {});
      const result = await integrationTools.getWebhooks();
      return createMCPResponse(result, 'miadi-get-webhooks');
    }
  });

  toolRegistry.register({
    name: 'miadi-configure-webhook',
    category: 'integration',
    description: 'Configure a webhook',
    schema: {
      url: z.string().describe('Webhook URL'),
      events: z.array(z.string()).describe('Events to subscribe to'),
      active: z.boolean().describe('Whether webhook is active')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-configure-webhook', args);
      const result = await integrationTools.configureWebhook(args);
      return createMCPResponse(result, 'miadi-configure-webhook');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-narrative-templates',
    category: 'integration',
    description: 'Get GitHub narrative templates',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-get-narrative-templates', {});
      const result = await integrationTools.getNarrativeTemplates();
      return createMCPResponse(result, 'miadi-get-narrative-templates');
    }
  });

  toolRegistry.register({
    name: 'miadi-upsert-narrative-template',
    category: 'integration',
    description: 'Create or update a narrative template',
    schema: {
      name: z.string().describe('Template name'),
      template: z.string().describe('Template content'),
      variables: z.array(z.string()).optional().describe('Template variables')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-upsert-narrative-template', args);
      const result = await integrationTools.upsertNarrativeTemplate(args);
      return createMCPResponse(result, 'miadi-upsert-narrative-template');
    }
  });

  toolRegistry.register({
    name: 'miadi-execute-flowise',
    category: 'integration',
    description: 'Execute Flowise chatflow',
    schema: {
      chatflowId: z.string().describe('Flowise chatflow ID'),
      question: z.string().describe('Question to ask'),
      sessionId: z.string().optional().describe('Session ID for context')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-execute-flowise', args);
      const result = await integrationTools.executeFlowiseChatflow(
        args.chatflowId, args.question, args.sessionId
      );
      return createMCPResponse(result, 'miadi-execute-flowise');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-multiverse-state',
    category: 'integration',
    description: 'Get multiverse narrative state',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-get-multiverse-state', {});
      const result = await integrationTools.getMultiverseState();
      return createMCPResponse(result, 'miadi-get-multiverse-state');
    }
  });

  toolRegistry.register({
    name: 'miadi-sync-multiverse',
    category: 'integration',
    description: 'Synchronize across multiverse',
    schema: {
      data: z.any().describe('Data to synchronize')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-sync-multiverse', args);
      const result = await integrationTools.syncMultiverse(args.data);
      return createMCPResponse(result, 'miadi-sync-multiverse');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-cache-stats',
    category: 'integration',
    description: 'Get cache statistics',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-get-cache-stats', {});
      const result = await integrationTools.getCacheStats();
      return createMCPResponse(result, 'miadi-get-cache-stats');
    }
  });

  toolRegistry.register({
    name: 'miadi-clear-cache',
    category: 'integration',
    description: 'Clear cache (optionally by pattern)',
    schema: {
      pattern: z.string().optional().describe('Pattern to match cache keys to clear')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-clear-cache', args);
      const result = await integrationTools.clearCache(args.pattern);
      return createMCPResponse(result, 'miadi-clear-cache');
    }
  });

  // ============================================================================
  // SPIRAL MEMORY TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-store-spiral-memory',
    category: 'spiral-memory',
    description: 'Store a memory in the spiral namespace pattern (namespace.topic.timestamp)',
    schema: {
      namespace: z.string().describe('Spiral namespace (e.g. "mia", "ceremony")'),
      topic: z.string().describe('Topic within namespace'),
      value: z.any().describe('Value to store'),
      ceremonialPhase: z.string().optional().describe('Optional ceremonial phase tag'),
      metadata: z.record(z.any()).optional().describe('Optional metadata')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-store-spiral-memory', args);
      const result = await spiralMemoryTools.storeSpiralMemory(
        args.namespace, args.topic, args.value, args.ceremonialPhase, args.metadata
      );
      return createMCPResponse(result, 'miadi-store-spiral-memory');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-spiral-memory',
    category: 'spiral-memory',
    description: 'Get a specific spiral memory entry by key',
    schema: {
      key: z.string().describe('Full spiral memory key')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-spiral-memory', args);
      const result = await spiralMemoryTools.getSpiralMemory(args.key);
      return createMCPResponse(result, 'miadi-get-spiral-memory');
    }
  });

  toolRegistry.register({
    name: 'miadi-spiral-descent',
    category: 'spiral-memory',
    description: 'Traverse related memories recursively from a root key',
    schema: {
      key: z.string().describe('Starting key for descent'),
      maxDepth: z.number().optional().describe('Maximum descent depth (default: 3)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-spiral-descent', args);
      const result = await spiralMemoryTools.spiralDescent(args.key, args.maxDepth);
      return createMCPResponse(result, 'miadi-spiral-descent');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-recent-spiral',
    category: 'spiral-memory',
    description: 'Get recent spiral memory entries from a namespace',
    schema: {
      namespace: z.string().describe('Spiral namespace to query'),
      limit: z.number().optional().describe('Maximum entries to return (default: 10)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-recent-spiral', args);
      const result = await spiralMemoryTools.getRecentSpiral(args.namespace, args.limit);
      return createMCPResponse(result, 'miadi-get-recent-spiral');
    }
  });

  toolRegistry.register({
    name: 'miadi-search-spiral-pattern',
    category: 'spiral-memory',
    description: 'Search spiral memories by glob pattern',
    schema: {
      pattern: z.string().describe('Glob pattern to match spiral keys')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-search-spiral-pattern', args);
      const result = await spiralMemoryTools.searchSpiralPattern(args.pattern);
      return createMCPResponse(result, 'miadi-search-spiral-pattern');
    }
  });

  toolRegistry.register({
    name: 'miadi-get-spiral-stats',
    category: 'spiral-memory',
    description: 'Get statistics for a spiral namespace',
    schema: {
      namespace: z.string().describe('Spiral namespace to analyze')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-get-spiral-stats', args);
      const result = await spiralMemoryTools.getSpiralStats(args.namespace);
      return createMCPResponse(result, 'miadi-get-spiral-stats');
    }
  });

  toolRegistry.register({
    name: 'miadi-spiral-queue-review',
    category: 'spiral-memory',
    description: 'Queue a spiral memory entry for human review',
    schema: {
      key: z.string().describe('Key of entry to queue for review'),
      reason: z.string().optional().describe('Reason for review request'),
      priority: z.enum(['low', 'medium', 'high']).optional().describe('Review priority')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-spiral-queue-review', args);
      const result = await spiralMemoryTools.queueForReview(args.key, args.reason);
      return createMCPResponse(result, 'miadi-spiral-queue-review');
    }
  });

  toolRegistry.register({
    name: 'miadi-spiral-collect-memories',
    category: 'spiral-memory',
    description: 'Collect spiral memories matching multiple patterns',
    schema: {
      patterns: z.array(z.string()).describe('Array of glob patterns to collect from')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-spiral-collect-memories', args);
      const result = await spiralMemoryTools.collectMemories(args.patterns);
      return createMCPResponse(result, 'miadi-spiral-collect-memories');
    }
  });

  // ============================================================================
  // HONCHO MEMORY TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-honcho-chat',
    category: 'honcho-memory',
    description: 'Dialectic recall: ask a persona peer a natural-language question about its Honcho memory (optionally about a target peer, scoped to a session)',
    schema: {
      personaId: z.string().describe('Persona peer id (e.g. "mia-recursive-architect")'),
      query: z.string().describe('Natural-language question to ask the memory'),
      sessionId: z.string().optional().describe('Optional AgentSession id to scope the query'),
      target: z.string().optional().describe('Optional target peer: what does personaId know about this peer'),
      reasoningLevel: z.string().optional().describe('Reasoning level: minimal or low (default low)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-chat', args);
      const result = await honchoTools.chat(args.personaId, args.query, args.sessionId, args.target, args.reasoningLevel);
      return createMCPResponse(result, 'miadi-honcho-chat');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-search',
    category: 'honcho-memory',
    description: 'Hybrid (full-text + semantic) search over Honcho memory at workspace, persona, or session scope',
    schema: {
      query: z.string().describe('Search query'),
      personaId: z.string().optional().describe('Optional persona peer id to scope the search'),
      sessionId: z.string().optional().describe('Optional AgentSession id to scope the search'),
      limit: z.number().optional().describe('Max results (default 10)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-search', args);
      const result = await honchoTools.search(args.query, args.personaId, args.sessionId, args.limit);
      return createMCPResponse(result, 'miadi-honcho-search');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-queue-status',
    category: 'honcho-memory',
    description: 'Honcho deriver queue status — whether memory is caught up with ingested messages',
    schema: {
      sessionId: z.string().optional().describe('Optional AgentSession id to scope the status')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-queue-status', args);
      const result = await honchoTools.status(args.sessionId);
      return createMCPResponse(result, 'miadi-honcho-queue-status');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-harvest',
    category: 'honcho-memory',
    description: 'Manually harvest an AgentSession into Honcho: a single task/output exchange when given, otherwise the session content residue',
    schema: {
      sessionId: z.string().describe('AgentSession id to harvest'),
      personaId: z.string().optional().describe('Persona peer id (defaults to the session active persona)'),
      task: z.string().optional().describe('Task text of a single exchange'),
      output: z.string().optional().describe('Output text of a single exchange')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-harvest', args);
      const result = await honchoTools.harvest(args.sessionId, args.personaId, args.task, args.output);
      return createMCPResponse(result, 'miadi-honcho-harvest');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-chronicle-census',
    category: 'honcho-memory',
    description: 'Chronicle census from the Honcho registry: which miadi-chronicle episode numbers exist, the highest number, duplicate numbers (collisions), and gaps',
    schema: {},
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-chronicle-census', args);
      const result = await honchoTools.chronicleCensus();
      return createMCPResponse(result, 'miadi-honcho-chronicle-census');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-chronicle-check',
    category: 'honcho-memory',
    description: 'Check whether a miadi-chronicle episode number is already taken; returns every registration under that number',
    schema: {
      number: z.number().describe('Episode number to check')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-chronicle-check', args);
      const result = await honchoTools.chronicleCheck(args.number);
      return createMCPResponse(result, 'miadi-honcho-chronicle-check');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-chronicle-intention',
    category: 'honcho-memory',
    description: 'Chronicle direction memories: list registered intentions, or register a new one when text is given. One well-formed intention outweighs the episode table for "where is this going" recall',
    schema: {
      text: z.string().optional().describe('Intention text to register; omit to list existing intentions'),
      date: z.string().optional().describe('Intention date YYYY-MM-DD'),
      source: z.string().optional().describe('Who/what authored this intention (e.g. ep141-coordinator)'),
      pr: z.string().optional().describe('Tracking PR reference, e.g. jgwill/Miadi#502')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-chronicle-intention', args);
      const result = await honchoTools.chronicleIntention(args.text, args.date, args.source, args.pr);
      return createMCPResponse(result, 'miadi-honcho-chronicle-intention');
    }
  });

  toolRegistry.register({
    name: 'miadi-honcho-chronicle-register',
    category: 'honcho-memory',
    description: 'Register a miadi-chronicle episode in the Honcho registry (idempotent on number+dir). This records knowing — the atomic number claim stays git-side (jgwill/Miadi#501)',
    schema: {
      number: z.number().describe('Episode number'),
      title: z.string().describe('Episode title'),
      slug: z.string().optional().describe('Kebab-case slug'),
      date: z.string().optional().describe('Episode date YYYY-MM-DD'),
      dir: z.string().optional().describe('Episode directory basename'),
      goal: z.string().optional().describe('Episode goal')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-honcho-chronicle-register', args);
      const result = await honchoTools.chronicleRegister(args);
      return createMCPResponse(result, 'miadi-honcho-chronicle-register');
    }
  });

  // ============================================================================
  // CEREMONIAL DIARY TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-diary-create-entry',
    category: 'ceremonial-diary',
    description: 'Create a new ceremonial diary entry',
    schema: {
      participant: z.string().describe('Participant name'),
      phase: z.enum(['opening', 'deepening', 'integration', 'closing', 'reflection']).describe('Ceremonial phase'),
      entryType: z.enum(['intention', 'reflection', 'walking', 'ceremony', 'insight', 'gratitude']).describe('Entry type'),
      content: z.string().describe('Entry content'),
      location: z.object({ latitude: z.number(), longitude: z.number() }).optional().describe('Optional GPS location')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-create-entry', args);
      const result = await ceremonialDiaryTools.createDiaryEntry(args);
      return createMCPResponse(result, 'miadi-diary-create-entry');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-set-intention',
    category: 'ceremonial-diary',
    description: 'Set a ceremonial intention',
    schema: {
      participant: z.string().describe('Participant name'),
      intention: z.string().describe('Intention text'),
      agent: z.string().optional().describe('Agent persona name'),
      tags: z.array(z.string()).optional().describe('Tags for the intention')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-set-intention', args);
      const result = await ceremonialDiaryTools.setIntention(args.participant, args.intention, args.agent, args.tags);
      return createMCPResponse(result, 'miadi-diary-set-intention');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-add-reflection',
    category: 'ceremonial-diary',
    description: 'Add a reflection to the ceremonial diary',
    schema: {
      participant: z.string().describe('Participant name'),
      reflection: z.string().describe('Reflection content'),
      sessionId: z.string().optional().describe('Session ID to associate reflection with')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-add-reflection', args);
      const result = await ceremonialDiaryTools.addReflection(args.participant, args.reflection, args.sessionId);
      return createMCPResponse(result, 'miadi-diary-add-reflection');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-create-walking-entry',
    category: 'ceremonial-diary',
    description: 'Create a walking ceremony diary entry',
    schema: {
      participant: z.string().describe('Participant name'),
      content: z.string().describe('Walking entry content/observations'),
      location: z.object({ latitude: z.number(), longitude: z.number() }).optional().describe('Optional GPS location'),
      activity: z.string().optional().describe('Walking activity description'),
      weather: z.string().optional().describe('Weather conditions')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-create-walking-entry', args);
      const result = await ceremonialDiaryTools.createWalkingEntry(
        args.participant, args.content, args.location, args.activity, args.weather
      );
      return createMCPResponse(result, 'miadi-diary-create-walking-entry');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-query-entries',
    category: 'ceremonial-diary',
    description: 'Query ceremonial diary entries',
    schema: {
      participant: z.string().optional().describe('Filter by participant'),
      phase: z.string().optional().describe('Filter by ceremonial phase'),
      entryType: z.string().optional().describe('Filter by entry type'),
      limit: z.number().optional().describe('Maximum entries to return')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-query-entries', args);
      const result = await ceremonialDiaryTools.queryEntries(args);
      return createMCPResponse(result, 'miadi-diary-query-entries');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-get-statistics',
    category: 'ceremonial-diary',
    description: 'Get ceremonial diary statistics',
    schema: {
      participant: z.string().optional().describe('Filter stats by participant')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-get-statistics', args);
      const result = await ceremonialDiaryTools.getStatistics(args.participant);
      return createMCPResponse(result, 'miadi-diary-get-statistics');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-find-patterns',
    category: 'ceremonial-diary',
    description: 'Find patterns across ceremonial diary entries',
    schema: {
      participant: z.string().optional().describe('Participant to analyze patterns for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-find-patterns', args);
      const result = await ceremonialDiaryTools.findPatterns(args.participant);
      return createMCPResponse(result, 'miadi-diary-find-patterns');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-export-markdown',
    category: 'ceremonial-diary',
    description: 'Export ceremonial diary as markdown',
    schema: {
      participant: z.string().optional().describe('Filter by participant'),
      startDate: z.number().optional().describe('Start date as Unix timestamp'),
      endDate: z.number().optional().describe('End date as Unix timestamp')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-export-markdown', args);
      const result = await ceremonialDiaryTools.exportMarkdown(args.participant, args.startDate, args.endDate);
      return createMCPResponse(result, 'miadi-diary-export-markdown');
    }
  });

  toolRegistry.register({
    name: 'miadi-diary-process-transcript',
    category: 'ceremonial-diary',
    description: 'Process a ceremony transcript into diary entries',
    schema: {
      transcript: z.string().describe('Raw ceremony transcript text'),
      participant: z.string().optional().describe('Participant name')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-diary-process-transcript', args);
      const result = await ceremonialDiaryTools.processCeremonyTranscript(args.participant, args.transcript);
      return createMCPResponse(result, 'miadi-diary-process-transcript');
    }
  });

  // ============================================================================
  // MEDICINE WHEEL CEREMONY TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-ceremony-list',
    category: 'ceremonial-diary',
    description: 'List medicine-wheel ceremonies with optional direction/type/id filters',
    schema: {
      direction: z.enum(['east', 'south', 'west', 'north']).optional().describe('Filter by Four Directions'),
      type: z.enum(['smudging', 'talking_circle', 'spirit_feeding', 'opening', 'closing']).optional().describe('Filter by ceremony type'),
      id: z.string().optional().describe('Fetch a single ceremony by ID'),
      limit: z.number().optional().describe('Maximum number of results (default 50, max 200)'),
      timeline: z.boolean().optional().describe('Return in timeline order (default true)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-ceremony-list', args);
      const result = await ceremonialDiaryTools.ceremonyList(args);
      return createMCPResponse(result, 'miadi-ceremony-list');
    }
  });

  toolRegistry.register({
    name: 'miadi-ceremony-create',
    category: 'ceremonial-diary',
    description: 'Create a new medicine-wheel ceremony log',
    schema: {
      id: z.string().describe('Unique ceremony identifier'),
      type: z.enum(['smudging', 'talking_circle', 'spirit_feeding', 'opening', 'closing']).describe('Ceremony type'),
      direction: z.enum(['east', 'south', 'west', 'north']).describe('Direction alignment'),
      participants: z.array(z.string()).optional().describe('List of participant names'),
      medicines_used: z.array(z.string()).optional().describe('Medicines used in ceremony'),
      intentions: z.array(z.string()).optional().describe('Ceremony intentions'),
      timestamp: z.string().optional().describe('ISO 8601 timestamp (defaults to now)'),
      research_context: z.string().optional().describe('Research context for the ceremony'),
      relations_honored: z.array(z.string()).optional().describe('Relations honored during ceremony')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-ceremony-create', args);
      const result = await ceremonialDiaryTools.ceremonyCreate(args);
      return createMCPResponse(result, 'miadi-ceremony-create');
    }
  });

  toolRegistry.register({
    name: 'miadi-ceremony-directions',
    category: 'ceremonial-diary',
    description: 'Get Four Directions info (element, season, colour, focus for each direction)',
    schema: {},
    handler: async (_args: any) => {
      logToolUsage('miadi-ceremony-directions', {});
      const result = await ceremonialDiaryTools.ceremonyDirections();
      return createMCPResponse(result, 'miadi-ceremony-directions');
    }
  });

  toolRegistry.register({
    name: 'miadi-ceremony-phase',
    category: 'ceremonial-diary',
    description: 'Get current ceremony phase (opening/council/integration/closure) based on ceremony count',
    schema: {
      ceremonyCount: z.number().describe('Total number of ceremonies conducted so far')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-ceremony-phase', args);
      const result = await ceremonialDiaryTools.ceremonyPhase(args.ceremonyCount);
      return createMCPResponse(result, 'miadi-ceremony-phase');
    }
  });

  // ============================================================================
  // STORYTELLING TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-story-begin-session',
    category: 'storytelling',
    description: 'Begin a new storytelling session',
    schema: {
      participant: z.string().describe('Participant or author name'),
      agent: z.string().describe('AI agent persona to embody (e.g. "mia", "miette")'),
      intention: z.string().describe('Storytelling intention or theme'),
      tags: z.array(z.string()).optional().describe('Tags for the session')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-begin-session', args);
      const result = await storytellingTools.beginSession(args.participant, args.agent, args.intention, args.tags);
      return createMCPResponse(result, 'miadi-story-begin-session');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-generate-outline',
    category: 'storytelling',
    description: 'Generate a story outline for a topic',
    schema: {
      topic: z.string().describe('Topic or theme for the story outline'),
      context: z.string().optional().describe('Additional context or seed'),
      sessionId: z.string().optional().describe('Session ID for continuity')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-generate-outline', args);
      const result = await storytellingTools.generateOutline(args.topic, args.context, args.sessionId);
      return createMCPResponse(result, 'miadi-story-generate-outline');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-generate',
    category: 'storytelling',
    description: 'Generate a full story from a request',
    schema: {
      topic: z.string().describe('Story topic'),
      style: z.enum(['narrative', 'technical', 'reflective', 'ceremonial']).optional().describe('Story style'),
      length: z.enum(['short', 'medium', 'long']).optional().describe('Story length'),
      context: z.string().optional().describe('Additional context'),
      sessionId: z.string().optional().describe('Session ID for continuity')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-generate', args);
      const result = await storytellingTools.generateStory(args);
      return createMCPResponse(result, 'miadi-story-generate');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-close-session',
    category: 'storytelling',
    description: 'Close a storytelling session with reflection',
    schema: {
      sessionId: z.string().describe('Storytelling session ID to close'),
      reflection: z.string().describe('Closing reflection on the session'),
      learnings: z.array(z.string()).optional().describe('Key learnings'),
      futureIntentions: z.array(z.string()).optional().describe('Future intentions')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-close-session', args);
      const result = await storytellingTools.closeSession(
        args.sessionId, args.reflection, args.learnings, args.futureIntentions
      );
      return createMCPResponse(result, 'miadi-story-close-session');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-get-context',
    category: 'storytelling',
    description: 'Get story context by topic across sessions',
    schema: {
      topic: z.string().describe('Topic to retrieve narrative context for')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-get-context', args);
      const result = await storytellingTools.getStoryContext(args.topic);
      return createMCPResponse(result, 'miadi-story-get-context');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-remix',
    category: 'storytelling',
    description: 'Remix existing stories with a new perspective',
    schema: {
      storyIds: z.array(z.string()).describe('IDs of stories to remix'),
      newPerspective: z.string().describe('New perspective or angle for the remix'),
      style: z.enum(['narrative', 'technical', 'reflective', 'ceremonial']).optional().describe('Remix style')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-remix', args);
      const result = await storytellingTools.remixStories(args.storyIds, args.newPerspective, args.style);
      return createMCPResponse(result, 'miadi-story-remix');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-get-active-sessions',
    category: 'storytelling',
    description: 'List all active storytelling sessions',
    schema: {
      participant: z.string().optional().describe('Filter by participant name')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-get-active-sessions', args);
      const result = await storytellingTools.getActiveSessions(args.participant);
      return createMCPResponse(result, 'miadi-story-get-active-sessions');
    }
  });

  toolRegistry.register({
    name: 'miadi-story-store-in-spiral',
    category: 'storytelling',
    description: 'Store a generated story into the spiral memory system',
    schema: {
      story: z.any().describe('Generated story object to store'),
      topic: z.string().describe('Topic for spiral key generation'),
      ceremonialPhase: z.string().optional().describe('Ceremonial phase tag (default: nindoodam)')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-story-store-in-spiral', args);
      const result = await storytellingTools.storeStoryInSpiral(args.story, args.topic, args.ceremonialPhase);
      return createMCPResponse(result, 'miadi-story-store-in-spiral');
    }
  });

  // ============================================================================
  // LIVE STORY MONITOR TOOLS
  // ============================================================================

  toolRegistry.register({
    name: 'miadi-live-story-generate-scene',
    category: 'live-story-monitor',
    description: 'Generate a live story scene from system events for a universe perspective',
    schema: {
      universe: z.enum(['ENGINEER', 'CEREMONY', 'STORY_ENGINE']).describe('Universe perspective'),
      context: z.array(z.any()).optional().describe('Context logs to incorporate'),
      previousSceneId: z.string().optional().describe('ID of previous scene for continuity')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-live-story-generate-scene', args);
      const result = await liveStoryMonitorTools.generateScene(
        args.universe, args.context, args.previousSceneId
      );
      return createMCPResponse(result, 'miadi-live-story-generate-scene');
    }
  });

  toolRegistry.register({
    name: 'miadi-live-story-archive-scene',
    category: 'live-story-monitor',
    description: 'Archive a live story scene with a reflection',
    schema: {
      scene: z.any().describe('Scene object to archive'),
      reflection: z.string().optional().describe('Optional reflection on the scene')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-live-story-archive-scene', args);
      const result = await liveStoryMonitorTools.archiveScene(args.scene, args.reflection);
      return createMCPResponse(result, 'miadi-live-story-archive-scene');
    }
  });

  toolRegistry.register({
    name: 'miadi-live-story-get-archived-scenes',
    category: 'live-story-monitor',
    description: 'Get archived live story scenes',
    schema: {
      limit: z.number().optional().describe('Maximum scenes to return'),
      universe: z.enum(['ENGINEER', 'CEREMONY', 'STORY_ENGINE']).optional().describe('Filter by universe')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-live-story-get-archived-scenes', args);
      const result = await liveStoryMonitorTools.getArchivedScenes(args.limit, args.universe);
      return createMCPResponse(result, 'miadi-live-story-get-archived-scenes');
    }
  });

  toolRegistry.register({
    name: 'miadi-live-story-get-recent-events',
    category: 'live-story-monitor',
    description: 'Get recent system events for live story monitor',
    schema: {
      limit: z.number().optional().describe('Maximum events to return'),
      pattern: z.string().optional().describe('Event type pattern filter')
    },
    handler: async (args: any) => {
      logToolUsage('miadi-live-story-get-recent-events', args);
      const result = await liveStoryMonitorTools.getRecentEvents(args.limit, args.pattern);
      return createMCPResponse(result, 'miadi-live-story-get-recent-events');
    }
  });
}

async function main() {
  // Define all tools
  defineAllTools();
  
  // Log configuration summary
  console.error(toolRegistry.getConfigSummary());
  
  // Register enabled tools with MCP server
  toolRegistry.registerAllEnabledTools(server);
  
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ Miadi MCP Server is ready and listening!");
}

main().catch((error) => {
  console.error("❌ Failed to start MCP server:", error);
  process.exit(1);
});
