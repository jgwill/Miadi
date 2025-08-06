#!/usr/bin/env node

import dotenv from 'dotenv';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getEnvVar, logToolUsage, createMCPResponse, handleMCPError } from './utils';
import { memoryTools } from './tools/memory-tools';
import { sessionTools } from './tools/session-tools';
import { capabilityTools } from './tools/capability-tools';
import { aiTools } from './tools/ai-tools';
import { workflowTools } from './tools/workflow-tools';
import { forgeTools } from './tools/forge-tools';
import { z } from "zod";

// Load environment variables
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
  getEnvVar('EH_API_URL');
  console.error('✅ Environment variables validated');
} catch (error: any) {
  console.error('❌ Environment validation failed:', error.message);
  process.exit(1);
}

// Create MCP server instance
const server = new McpServer(
  {
    name: "miadi-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      // Define capabilities if needed, e.g., "prompts": {}
    },
  }
);

// Register tools with the MCP server
// Memory Operations
server.tool(
  'miadi-get-memory',
  'Retrieve memory data from Redis',
  {
    key: z.string().optional().describe('The key to retrieve from memory'),
    list: z.boolean().optional().describe('Set to true to list all keys'),
    pattern: z.string().optional().describe('Pattern to match when listing keys'),
    type: z.enum(['auto', 'string', 'hash', 'list', 'set', 'zset']).optional().describe('Redis data type to retrieve')
  },
  async (args: any) => {
    logToolUsage('miadi-get-memory', args);
    const { key, list, pattern, type } = args;
    const result = await memoryTools.getMemory(key, list, pattern, type);
    return createMCPResponse(result, 'miadi-get-memory');
  }
);

server.tool(
  'miadi-store-memory',
  'Store data in memory with TTL',
  {
    key: z.string().describe('The key to store the memory under'),
    value: z.string().describe('The value to store'),
    ttl: z.number().optional().describe('Time to live for the memory in seconds'),
    type: z.enum(['string', 'hash', 'list']).optional().describe('Type of memory to store'),
  },
  async (args: any) => {
    logToolUsage('miadi-store-memory', args);
    const { key, value, ttl, type } = args;
    const result = await memoryTools.storeMemory(key, value, ttl, type);
    return createMCPResponse(result, 'miadi-store-memory');
  }
);

server.tool(
  'miadi-update-memory-ttl',
  'Update memory TTL',
  {
    key: z.string().describe('The key to update TTL for'),
    ttl: z.number().describe('Time to live in seconds')
  },
  async (args: any) => {
    logToolUsage('miadi-update-memory-ttl', args);
    const { key, ttl } = args;
    const result = await memoryTools.updateMemoryTTL(key, ttl);
    return createMCPResponse(result, 'miadi-update-memory-ttl');
  }
);

server.tool(
  'miadi-get-memory-meta',
  'Get memory meta',
  {
    key: z.string().describe('The key to get metadata for')
  },
  async (args: any) => {
    logToolUsage('miadi-get-memory-meta', args);
    const { key } = args;
    const result = await memoryTools.getMemoryMeta(key);
    return createMCPResponse(result, 'miadi-get-memory-meta');
  }
);

server.tool(
  'miadi-scan-keys',
  'Scan Redis keys',
  {
    pattern: z.string().optional().describe('Redis glob pattern for key matching (default: "*")'),
    regex: z.string().optional().describe('Regular expression for key matching'),
    limit: z.number().optional().describe('Maximum number of keys to return')
  },
  async (args: any) => {
    logToolUsage('miadi-scan-keys', args);
    const { pattern, regex, limit } = args;
    const result = await memoryTools.scanKeys(pattern, regex, limit);
    return createMCPResponse(result, 'miadi-scan-keys');
  }
);

server.tool(
  'miadi-gather-memory-values',
  'Gather memory values',
  {
    pattern: z.string().optional().describe('Pattern to match when gathering keys'),
    regex: z.string().optional().describe('Regular expression for key matching'),
    limit: z.number().optional().describe('Maximum number of values to return'),
    scanLimit: z.number().optional().describe('Maximum number of keys to scan')
  },
  async (args: any) => {
    logToolUsage('miadi-gather-memory-values', args);
    const { pattern, regex, limit, scanLimit } = args;
    const result = await memoryTools.gatherMemoryValues(pattern, regex, limit, scanLimit);
    return createMCPResponse(result, 'miadi-gather-memory-values');
  }
);

server.tool(
  'miadi-collect-memory',
  'Collect memory',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-collect-memory', args);
    const { keys } = args;
    const result = await memoryTools.collectMemory(keys);
    return createMCPResponse(result, 'miadi-collect-memory');
  }
);

server.tool(
  'miadi-view-key-content',
  'View key content',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-view-key-content', args);
    const { key } = args;
    const result = await memoryTools.viewKeyContent(key);
    return createMCPResponse(result, 'miadi-view-key-content');
  }
);

server.tool(
  'miadi-search-cluster',
  'Search cluster',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-search-cluster', args);
    const { term } = args;
    const result = await memoryTools.searchCluster(term);
    return createMCPResponse(result, 'miadi-search-cluster');
  }
);

// Session Management
server.tool(
  'miadi-start-session',
  'Start new agent session',
  {
    persona: z.string().describe('Persona ID to activate (e.g., "mia-recursive-architect")'),
    mode: z.string().describe('Mode ID to activate (e.g., "desktop", "walking")'),
    userId: z.string().optional().describe('User identifier'),
    contextOverrides: z.array(z.object({
      name: z.string(),
      type: z.enum(['location', 'device', 'activity', 'time', 'custom']),
      value: z.any(),
      description: z.string().optional()
    })).optional().describe('Context variable overrides')
  },
  async (args: any) => {
    logToolUsage('miadi-start-session', args);
    const { persona, mode, userId, contextOverrides } = args;
    const result = await sessionTools.startSession(persona, mode, userId, contextOverrides);
    return createMCPResponse(result, 'miadi-start-session');
  }
);

server.tool(
  'miadi-get-current-session',
  'Get current session details',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-current-session', args);
    const { sessionId } = args;
    const result = await sessionTools.getCurrentSession(sessionId);
    return createMCPResponse(result, 'miadi-get-current-session');
  }
);

server.tool(
  'miadi-switch-mode',
  'Switch mode in existing session',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-switch-mode', args);
    const { sessionId, newMode, contextOverrides } = args;
    const result = await sessionTools.switchMode(sessionId, newMode, contextOverrides);
    return createMCPResponse(result, 'miadi-switch-mode');
  }
);

server.tool(
  'miadi-switch-persona',
  'Switch persona in session',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-switch-persona', args);
    const { sessionId, newPersona, preserveMode } = args;
    const result = await sessionTools.switchPersona(sessionId, newPersona, preserveMode);
    return createMCPResponse(result, 'miadi-switch-persona');
  }
);

server.tool(
  'miadi-end-session',
  'End active session',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-end-session', args);
    const { sessionId } = args;
    const result = await sessionTools.endSession(sessionId);
    return createMCPResponse(result, 'miadi-end-session');
  }
);

server.tool(
  'miadi-list-sessions',
  'List active sessions',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-list-sessions', args);
    const { userId, limit, offset } = args;
    const result = await sessionTools.listSessions(userId, limit, offset);
    return createMCPResponse(result, 'miadi-list-sessions');
  }
);

// Capability Resolution
server.tool(
  'miadi-resolve-capabilities',
  'Resolve capabilities for persona/mode',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-resolve-capabilities', args);
    const { persona, mode, context } = args;
    const result = await capabilityTools.resolveCapabilities(persona, mode, context);
    return createMCPResponse(result, 'miadi-resolve-capabilities');
  }
);

server.tool(
  'miadi-get-agent-info',
  'Get comprehensive agent system info',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-agent-info', args);
    const result = await capabilityTools.getAgentInfo();
    return createMCPResponse(result, 'miadi-get-agent-info');
  }
);

server.tool(
  'miadi-detect-cues',
  'Detect mode/persona switch cues from text',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-detect-cues', args);
    const { text, currentSession, availableModes, availablePersonas } = args;
    const result = await capabilityTools.detectCues(text, currentSession, availableModes, availablePersonas);
    return createMCPResponse(result, 'miadi-detect-cues');
  }
);

// AI Integration
server.tool(
  'miadi-openai-request',
  'Make OpenAI API requests',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-openai-request', args);
    const { prompt, modelId, maxTokens, temperature, stream } = args;
    const result = await aiTools.openaiRequest(prompt, modelId, maxTokens, temperature, stream);
    return createMCPResponse(result, 'miadi-openai-request');
  }
);

server.tool(
  'miadi-ai-request',
  'Make generic AI requests',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-ai-request', args);
    const { prompt, modelId, maxTokens, temperature } = args;
    const result = await aiTools.aiRequest(prompt, modelId, maxTokens, temperature);
    return createMCPResponse(result, 'miadi-ai-request');
  }
);

// Workflow Management
server.tool(
  'miadi-register-agent',
  'Register agent for GitHub events',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-register-agent', args);
    const { agentId, eventTypes, callbackUrl } = args;
    const result = await workflowTools.registerAgent(agentId, eventTypes, callbackUrl);
    return createMCPResponse(result, 'miadi-register-agent');
  }
);

server.tool(
  'miadi-get-agent-events',
  'Check for agent events',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-agent-events', args);
    const { agentId } = args;
    const result = await workflowTools.getAgentEvents(agentId);
    return createMCPResponse(result, 'miadi-get-agent-events');
  }
);

server.tool(
  'miadi-get-workflow-howto',
  'Get workflow setup guides',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-workflow-howto', args);
    const { topic } = args;
    const result = await workflowTools.getWorkflowHowto(topic);
    return createMCPResponse(result, 'miadi-get-workflow-howto');
  }
);

// Forge State
server.tool(
  'miadi-get-forge-state',
  'Get current forge state',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-forge-state', args);
    const result = await forgeTools.getForgeState();
    return createMCPResponse(result, 'miadi-get-forge-state');
  }
);

server.tool(
  'miadi-update-forge-state',
  'Update forge state',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-update-forge-state', args);
    const { state } = args;
    const result = await forgeTools.updateForgeState(state);
    return createMCPResponse(result, 'miadi-update-forge-state');
  }
);

server.tool(
  'miadi-get-glyph-map',
  'Get glyph map information',
  {}, // TODO: Define Zod schema for parameters
  async (args: any) => {
    logToolUsage('miadi-get-glyph-map', args);
    const result = await forgeTools.getGlyphMap();
    return createMCPResponse(result, 'miadi-get-glyph-map');
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ Miadi MCP Server is ready and listening!");
}

main().catch((error) => {
  console.error("❌ Failed to start MCP server:", error);
  process.exit(1);
});
