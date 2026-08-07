#!/usr/bin/env node

import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

import { getEnvVar } from './utils.js';
import { toFailure } from './api-error.js';
import { memoryTools } from './tools/memory-tools.js';
import { sessionTools } from './tools/session-tools.js';
import { capabilityTools } from './tools/capability-tools.js';
import { aiTools } from './tools/ai-tools.js';
import { workflowTools } from './tools/workflow-tools.js';
import { forgeTools } from './tools/forge-tools.js';
import { spiralMemoryTools } from './tools/spiral-memory-tools.js';
import { ceremonialDiaryTools } from './tools/ceremonial-diary-tools.js';
import { storytellingTools } from './tools/storytelling-tools.js';
import { liveStoryMonitorTools } from './tools/live-story-monitor-tools.js';
import { narrativeBridgeTools } from './tools/narrative-bridge-tools.js';
import { stcTools } from './tools/stc-tools.js';
import { narrativePerformanceTools } from './tools/narrative-performance-tools.js';
import { dataStructureTools } from './tools/data-structure-tools.js';
import { ragTools } from './tools/rag-tools.js';
import { databaseIntelligenceTools } from './tools/database-intelligence-tools.js';
import { integrationTools } from './tools/integration-tools.js';

// Validate required environment variables
try {
  // One of the two supported names must carry a value; api-client resolves
  // which tier it is and says so on stderr.
  if (!process.env.MIADI_API_TOKEN_WRITER && !process.env.MIADI_API_TOKEN_READER) {
    throw new Error('MIADI_API_TOKEN_WRITER or MIADI_API_TOKEN_READER is required');
  }
  const apiUrl = process.env.MIADI_MCP_API_URL || 'http://localhost:3335';
  console.log(`✅ Environment variables validated (API: ${apiUrl})`);
} catch (error: any) {
  console.error('❌ Environment validation failed:', error.message);
  process.exit(1);
}

// ── Command-line argument parsing ──
const args = process.argv.slice(2);
let argRole = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--role' && i + 1 < args.length) {
    argRole = args[i + 1];
    break;
  }
}

// ── Tool filtering (reads same env vars as tool-registry.ts) ──
const ROLE = argRole || process.env.MIADI_TOOLS_ROLE;
const TOOLS_ENABLED = process.env.MIADI_TOOLS_ENABLED?.split(',').map(s => s.trim()).filter(Boolean) || [];
const TOOLS_DISABLED = process.env.MIADI_TOOLS_DISABLED?.split(',').map(s => s.trim()).filter(Boolean) || [];
const HIDE_UNACCEPTABLE = process.env.MIADI_HIDE_UNACCEPTABLE === 'true' || (ROLE ? ROLE !== 'developer' : false);

const ROLE_CONFIG: Record<string, { categories: string[], enabledTools?: string[] }> = {
  architect: {
    categories: ['forge', 'stc', 'integration', 'capability'],
    enabledTools: ['miadi-get-memory', 'miadi-get-memory-meta', 'miadi-scan-keys', 'miadi-db-health']
  },
  storyteller: {
    categories: ['storytelling', 'narrative-performance', 'live-story-monitor', 'diary'],
    enabledTools: ['miadi-get-memory', 'miadi-store-memory', 'miadi-ai-request']
  },
  keeper: {
    categories: ['memory', 'spiral', 'data-structures'],
    enabledTools: ['miadi-get-database-stats', 'miadi-get-three-ways-summary', 'miadi-analyze-health']
  },
  operator: {
    categories: ['session', 'workflow', 'ai'],
    enabledTools: ['miadi-get-memory', 'miadi-store-memory', 'miadi-resolve-capabilities']
  },
  analyst: {
    categories: ['rag', 'database-intelligence'],
    enabledTools: ['miadi-get-memory', 'miadi-scan-keys', 'miadi-gather-memory-values', 'miadi-search-cluster']
  },
  developer: {
    categories: ['memory','session','capability','ai','workflow','forge','stc','spiral','diary',
                'storytelling','live-story-monitor','narrative-performance','data-structures',
                'rag','database-intelligence','integration','narrative']
  },
  minimal: {
    categories: ['memory']
  }
};

// Resolve which categories and tools are active
const currentRoleConfig = ROLE ? (ROLE_CONFIG[ROLE] || null) : null;
const roleCategories = currentRoleConfig?.categories || null;
const roleEnabledTools = currentRoleConfig?.enabledTools || [];

const enabledCats = TOOLS_ENABLED.filter(t => !t.startsWith('miadi-'));
const disabledCats = TOOLS_DISABLED.filter(t => !t.startsWith('miadi-'));
const enabledSpecific = new Set([...TOOLS_ENABLED.filter(t => t.startsWith('miadi-')), ...roleEnabledTools]);
const disabledSpecific = new Set(TOOLS_DISABLED.filter(t => t.startsWith('miadi-')));

// Broken + partial tools (from TOOL_STATUS.md + rispecs analysis)
const UNACCEPTABLE_TOOLS = new Set([
  // ❌ Broken — non-functional
  'miadi-register-agent', 'miadi-get-agent-events',
  'miadi-switch-mode', 'miadi-switch-persona',
  'miadi-generate-story',
  // ⚠️ Partial — functional but deliver limited/misleading value
  'miadi-start-session', 'miadi-get-current-session', 'miadi-end-session',
  'miadi-resolve-capabilities', 'miadi-detect-cues',
]);

function shouldRegisterCategory(category: string): boolean {
  if (disabledCats.includes(category)) return false;
  if (enabledCats.length > 0) return enabledCats.includes(category);
  if (roleCategories) return roleCategories.includes(category);
  return true;
}

function shouldRegisterTool(jsName: string, miadiName: string, category: string): boolean {
  if (disabledSpecific.has(miadiName)) return false;
  if (enabledSpecific.has(miadiName)) return true;
  if (HIDE_UNACCEPTABLE && UNACCEPTABLE_TOOLS.has(miadiName)) return false;
  return shouldRegisterCategory(category);
}

function toMiadiName(jsName: string): string {
  return 'miadi-' + jsName.replace(/([A-Z])/g, '-$1').toLowerCase();
}

if (ROLE) console.log(`📋 Role: ${ROLE}`);
if (HIDE_UNACCEPTABLE) console.log(`🛡️ Hiding broken/partial tools`);

// Module-level tool count (set once on first server creation)
let sharedToolCount = 0;

// Factory: creates a fully configured McpServer instance.
// Must be called per-session — the SDK forbids sharing one server across transports.
function createConfiguredServer(): McpServer {
  const server = new McpServer({
    name: '@miadi/mcp',
    version: '1.4.13'
  }, {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {}
    }
  });

  let registeredCount = 0;
  let skippedCount = 0;

  function registerMiadiTool(
    name: string,
    description: string,
    inputSchema: Record<string, z.ZodType<any>>,
    handler: (args: any) => Promise<any>
  ) {
    server.registerTool(
      name,
      { description, inputSchema },
      async (args) => {
        try {
          if (process.env.LOG_LEVEL === 'debug') {
            console.error(`[${name}] args:`, JSON.stringify(args));
          }
          const result = await handler(args);
          return {
            content: [{
              type: 'text',
              text: JSON.stringify(result, null, 2)
            }]
          };
        } catch (error: any) {
          // A failure is data too: status, endpoint, the portal's own body and a
          // hint about what to do next — never a bare sentence the agent has to
          // parse. `isError` tells the client this is not a normal answer.
          const failure = toFailure(error, name);
          console.error(`[${name}] ${failure.status ?? '—'} ${failure.message}`);
          return {
            isError: true,
            content: [{
              type: 'text',
              text: JSON.stringify(failure, null, 2)
            }]
          };
        }
      }
    );
  }

  /**
   * Register a group of tools with an EXPLICIT argument mapping.
   *
   * The previous version passed the whole MCP arguments object as the first
   * positional parameter of every function in the group. Since these tool
   * functions take positional arguments — setIntention(participant, intention),
   * getStoryContext(topic), getArchivedScenes(limit, universe) — each one
   * received `{participant: …, intention: …}` where it expected a string. Tools
   * did not error; they interpolated "[object Object]" into a query and came
   * back empty, which is the worst way for a tool to be broken: it looks like
   * an answer.
   *
   * `argsFor` names the parameter order for each tool. A tool with no entry is
   * called with no arguments, which is correct for the getters.
   */
  function registerGroup(
    toolModule: Record<string, Function>,
    category: string,
    schema: Record<string, z.ZodType<any>>,
    argsFor: Record<string, (a: any) => any[]>
  ) {
    Object.entries(toolModule).forEach(([name, handler]) => {
      const miadiName = toMiadiName(name);
      if (!shouldRegisterTool(name, miadiName, category)) { skippedCount++; return; }
      const map = argsFor[name];
      registerMiadiTool(
        name,
        `Miadi ${name.replace('miadi-', '').replace(/-/g, ' ')} operation`,
        schema,
        (args: any) => (handler as Function)(...(map ? map(args ?? {}) : []))
      );
      registeredCount++;
    });
  }

  function createIntelligentParameterAdapter(toolName: string, originalHandler: Function) {
    return (args: any) => {
      const adaptedArgs = { ...args };
      console.log(`[${toolName}] Called with:`, Object.keys(args));
      switch (toolName) {
        case 'collectMemory':
          if (args.pattern && !args.keys) {
            throw new Error(`collectMemory requires 'keys' array. For pattern matching, use gatherMemoryValues tool instead.`);
          }
          if (args.key && !args.keys) {
            adaptedArgs.keys = [args.key];
          }
          if (adaptedArgs.keys && !Array.isArray(adaptedArgs.keys)) {
            const keysStr = String(adaptedArgs.keys);
            adaptedArgs.keys = keysStr.includes(',')
              ? keysStr.split(',').map((key: string) => key.trim())
              : [keysStr];
          }
          if (!adaptedArgs.keys) throw new Error('collectMemory requires keys parameter');
          if (!Array.isArray(adaptedArgs.keys)) adaptedArgs.keys = [adaptedArgs.keys];
          return memoryTools.collectMemory(adaptedArgs.keys);
        case 'getMemory':
          return memoryTools.getMemory(adaptedArgs.key, adaptedArgs.list, adaptedArgs.pattern, adaptedArgs.type);
        case 'storeMemory':
          return memoryTools.storeMemory(adaptedArgs.key, adaptedArgs.value, adaptedArgs.ttl, adaptedArgs.type);
        case 'updateMemoryTTL':
          return memoryTools.updateMemoryTTL(adaptedArgs.key, adaptedArgs.ttl);
        case 'getMemoryMeta':
          return memoryTools.getMemoryMeta(adaptedArgs.key);
        case 'scanKeys':
          return memoryTools.scanKeys(adaptedArgs.pattern, adaptedArgs.regex, adaptedArgs.limit);
        case 'gatherMemoryValues':
          return memoryTools.gatherMemoryValues(adaptedArgs.pattern, adaptedArgs.regex, adaptedArgs.limit, adaptedArgs.scanLimit);
        case 'viewKeyContent':
          return memoryTools.viewKeyContent(adaptedArgs.key);
        case 'searchCluster':
          if (args.key && !args.term) adaptedArgs.term = args.key;
          if (args.value && !args.term) adaptedArgs.term = args.value;
          return memoryTools.searchCluster(adaptedArgs.term);
        default:
          return originalHandler(adaptedArgs);
      }
    };
  }

  // ── Register tools ──

  // Memory tools
  Object.entries(memoryTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'memory')) { skippedCount++; return; }
    registerMiadiTool(
      name,
      `Miadi ${name.replace('miadi-', '').replace(/-/g, ' ')} operation`,
      {
        key: z.string().optional().describe('Memory key'),
        keys: z.any().optional().describe('Memory key(s) - any format accepted'),
        value: z.any().optional().describe('Value to store'),
        pattern: z.string().optional().describe('Pattern for key matching'),
        regex: z.string().optional().describe('Regex for key matching'),
        ttl: z.number().optional().describe('Time to live in seconds'),
        type: z.enum(['auto', 'string', 'hash', 'list', 'set', 'zset']).optional().describe('Redis data type'),
        list: z.boolean().optional().describe('List mode for pattern matching'),
        limit: z.number().optional().describe('Maximum number of items to return'),
        scanLimit: z.number().optional().describe('Maximum number of keys to scan'),
        term: z.string().optional().describe('Search term')
      },
      createIntelligentParameterAdapter(name, handler)
    );
    registeredCount++;
  });

  // Session tools
  registerGroup(sessionTools, 'session', {
    persona: z.string().optional().describe('Agent persona id (see getAgentInfo for valid ids)'),
    mode: z.string().optional().describe('Agent mode id'),
    sessionId: z.string().optional().describe('Session ID'),
    userId: z.string().optional().describe('User identifier'),
    newMode: z.string().optional().describe('Mode to switch to'),
    newPersona: z.string().optional().describe('Persona to switch to'),
    preserveMode: z.boolean().optional().describe('Keep the current mode when switching persona'),
    contextOverrides: z.array(z.any()).optional().describe('Context variable overrides'),
    limit: z.number().optional().describe('Maximum sessions to return'),
    offset: z.number().optional().describe('Result offset')
  }, {
    startSession: a => [a.persona, a.mode, a.userId, a.contextOverrides],
    getCurrentSession: a => [a.sessionId],
    switchMode: a => [a.sessionId, a.newMode ?? a.mode, a.contextOverrides],
    switchPersona: a => [a.sessionId, a.newPersona ?? a.persona, a.preserveMode],
    endSession: a => [a.sessionId],
    listSessions: a => [a.userId, a.limit, a.offset]
  });

  // Capability tools
  registerGroup(capabilityTools, 'capability', {
    persona: z.string().optional().describe('Agent persona id'),
    mode: z.string().optional().describe('Agent mode id'),
    text: z.string().optional().describe('Text to inspect for cues'),
    context: z.array(z.any()).optional().describe('Context variables'),
    currentSession: z.any().optional().describe('Current session object'),
    availableModes: z.array(z.string()).optional().describe('Modes the caller can switch to'),
    availablePersonas: z.array(z.string()).optional().describe('Personas the caller can switch to')
  }, {
    resolveCapabilities: a => [a.persona, a.mode, a.context],
    getAgentInfo: () => [],
    detectCues: a => [a.text, a.currentSession, a.availableModes, a.availablePersonas]
  });

  // AI tools
  registerGroup(aiTools, 'ai', {
    prompt: z.string().optional().describe('Prompt text'),
    modelId: z.string().optional().describe('Model identifier'),
    maxTokens: z.number().optional().describe('Maximum tokens to generate'),
    temperature: z.number().optional().describe('Sampling temperature'),
    stream: z.boolean().optional().describe('Stream the response')
  }, {
    openaiRequest: a => [a.prompt, a.modelId, a.maxTokens, a.temperature, a.stream],
    aiRequest: a => [a.prompt, a.modelId, a.maxTokens, a.temperature]
  });

  // Workflow tools
  registerGroup(workflowTools, 'workflow', {
    agentId: z.string().optional().describe('Agent identifier'),
    eventTypes: z.array(z.string()).optional().describe('GitHub event types to subscribe to'),
    callbackUrl: z.string().optional().describe('Callback URL for notifications'),
    topic: z.string().optional().describe('HOWTO topic (omit to list available topics)')
  }, {
    registerAgent: a => [a.agentId, a.eventTypes, a.callbackUrl],
    getAgentEvents: a => [a.agentId],
    getWorkflowHowto: a => [a.topic]
  });

  // Forge tools
  registerGroup(forgeTools, 'forge', {
    state: z.boolean().optional().describe('Forge open (true) or closed (false)')
  }, {
    getForgeState: () => [],
    updateForgeState: a => [a.state],
    getGlyphMap: () => []
  });

  // Spiral memory tools
  Object.entries(spiralMemoryTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'spiral')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi spiral ${name} operation`,
      {
        key: z.string().optional().describe('Spiral memory key'),
        namespace: z.string().optional().describe('Spiral namespace'),
        topic: z.string().optional().describe('Spiral topic'),
        value: z.any().optional().describe('Value to store'),
        ceremonialPhase: z.string().optional().describe('Ceremonial phase'),
        metadata: z.any().optional().describe('Additional metadata'),
        patterns: z.array(z.string()).optional().describe('Patterns array for collectMemories'),
        pattern: z.string().optional().describe('Search pattern with wildcards'),
        reason: z.string().optional().describe('Reason for review queue'),
        limit: z.number().optional().describe('Limit results'),
        depth: z.number().optional().describe('Descent depth')
      },
      (args: any) => {
        switch (name) {
          case 'storeSpiralMemory':
            return (handler as Function)(args.namespace, args.topic, args.value, args.ceremonialPhase, args.metadata);
          case 'getSpiralMemory':
            return (handler as Function)(args.key);
          case 'spiralDescent':
            return (handler as Function)(args.key, args.depth || 3);
          case 'getRecentSpiral':
            return (handler as Function)(args.namespace, args.limit || 10);
          case 'searchSpiralPattern':
            return (handler as Function)(args.pattern);
          case 'getSpiralStats':
            return (handler as Function)(args.namespace);
          case 'queueForReview':
            return (handler as Function)(args.key, args.reason);
          case 'collectMemories':
            return (handler as Function)(args.patterns || []);
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // Ceremonial diary tools
  registerGroup(ceremonialDiaryTools, 'diary', {
    participant: z.string().optional().describe('Participant name'),
    entry: z.any().optional().describe('Full diary entry object'),
    intention: z.string().optional().describe('Ceremony intention'),
    reflection: z.string().optional().describe('Reflection text'),
    content: z.string().optional().describe('Entry content'),
    agent: z.string().optional().describe('Agent name'),
    sessionId: z.string().optional().describe('Session ID'),
    tags: z.array(z.string()).optional().describe('Tags'),
    learnings: z.array(z.string()).optional().describe('Learnings'),
    gratitude: z.array(z.string()).optional().describe('Gratitude notes'),
    location: z.any().optional().describe('Walking location {latitude, longitude}'),
    activity: z.string().optional().describe('Walking activity'),
    weather: z.string().optional().describe('Weather note'),
    filters: z.any().optional().describe('Query filters object'),
    startDate: z.number().optional().describe('Start timestamp (ms)'),
    endDate: z.number().optional().describe('End timestamp (ms)'),
    limit: z.number().optional().describe('Maximum results'),
    transcript: z.string().optional().describe('Ceremony transcript'),
    ceremony: z.any().optional().describe('Ceremony object to create'),
    ceremonyCount: z.number().optional().describe('Ceremony count for phase lookup')
  }, {
    createDiaryEntry: a => [a.entry ?? a],
    setIntention: a => [a.participant, a.intention, a.agent, a.tags],
    addReflection: a => [a.participant, a.reflection, a.sessionId, a.learnings, a.gratitude],
    createWalkingEntry: a => [a.participant, a.content, a.location, a.activity, a.weather],
    queryEntries: a => [a.filters ?? { participant: a.participant, tags: a.tags, startDate: a.startDate, endDate: a.endDate, limit: a.limit }],
    getStatistics: a => [a.participant],
    findPatterns: a => [a.participant],
    exportMarkdown: a => [a.participant, a.startDate, a.endDate],
    processCeremonyTranscript: a => [a.participant, a.transcript, a.sessionId],
    ceremonyList: a => [a.filters ?? { limit: a.limit }],
    ceremonyCreate: a => [a.ceremony ?? a],
    ceremonyDirections: () => [],
    ceremonyPhase: a => [a.ceremonyCount]
  });

  // Storytelling tools
  registerGroup(storytellingTools, 'storytelling', {
    participant: z.string().optional().describe('Participant name'),
    agent: z.string().optional().describe('Agent name'),
    intention: z.string().optional().describe('Session intention'),
    tags: z.array(z.string()).optional().describe('Tags'),
    topic: z.string().optional().describe('Story topic'),
    context: z.string().optional().describe('Story context to retrieve by'),
    sessionId: z.string().optional().describe('Story session ID'),
    request: z.any().optional().describe('Story generation request object'),
    reflection: z.string().optional().describe('Closing reflection'),
    learnings: z.array(z.string()).optional().describe('Learnings'),
    futureIntentions: z.array(z.string()).optional().describe('Future intentions'),
    storyIds: z.array(z.string()).optional().describe('Story IDs to remix'),
    newPerspective: z.string().optional().describe('Perspective for the remix'),
    style: z.string().optional().describe('Story style'),
    story: z.any().optional().describe('Generated story object'),
    ceremonialPhase: z.string().optional().describe('Ceremonial phase')
  }, {
    beginSession: a => [a.participant, a.agent, a.intention, a.tags],
    generateOutline: a => [a.topic, a.context, a.sessionId],
    generateStory: a => [a.request ?? a],
    closeSession: a => [a.sessionId, a.reflection, a.learnings, a.futureIntentions],
    getStoryContext: a => [a.topic ?? a.context],
    remixStories: a => [a.storyIds, a.newPerspective, a.style],
    getActiveSessions: a => [a.participant, a.context ?? a.topic],
    storeStoryInSpiral: a => [a.story, a.topic, a.ceremonialPhase]
  });

  // Live story monitor tools
  registerGroup(liveStoryMonitorTools, 'live-story-monitor', {
    universe: z.enum(['ENGINEER', 'CEREMONY', 'STORY_ENGINE']).optional().describe('Universe type'),
    context: z.array(z.any()).optional().describe('Context logs'),
    previousSceneId: z.string().optional().describe('Previous scene ID'),
    scene: z.any().optional().describe('Story scene object'),
    reflection: z.string().optional().describe('Scene reflection'),
    limit: z.number().optional().describe('Limit results'),
    pattern: z.string().optional().describe('Event key pattern')
  }, {
    generateScene: a => [a.universe, a.context ?? [], a.previousSceneId],
    archiveScene: a => [a.scene, a.reflection],
    getArchivedScenes: a => [a.limit ?? 10, a.universe],
    getRecentEvents: a => [a.pattern ?? 'Workspace.jgwill.*', a.limit ?? 20]
  });

  // Narrative bridge tools
  Object.entries(narrativeBridgeTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'narrative')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi narrative bridge ${name} operation`,
      {
        eventType: z.string().optional().describe('Webhook event type'),
        eventId: z.string().optional().describe('Event identifier'),
        repository: z.string().optional().describe('Repository name'),
        action: z.string().optional().describe('Event action'),
        timestamp: z.string().optional().describe('Event timestamp (ISO 8601)'),
        sender: z.string().optional().describe('Event sender'),
        payload: z.record(z.unknown()).optional().describe('Full webhook payload'),
        analysis: z.any().optional().describe('Three-universe analysis result'),
        rawPayload: z.record(z.unknown()).optional().describe('Original webhook payload'),
        beatId: z.string().optional().describe('Story beat ID'),
        days: z.number().optional().describe('Number of days to look back'),
        limit: z.number().optional().describe('Maximum results')
      },
      (args: any) => {
        switch (name) {
          case 'analyzeEvent':
            return (handler as Function)(
              args.eventType, args.eventId, args.repository, args.action,
              args.timestamp, args.sender, args.payload
            );
          case 'createBeat':
            return (handler as Function)(args.eventId, args.analysis, args.rawPayload);
          case 'getNarrativePosition':
            return (handler as Function)();
          case 'processWebhookEvent':
            return (handler as Function)(
              args.eventType, args.eventId, args.repository, args.action,
              args.timestamp, args.sender, args.payload
            );
          case 'listBeats':
            // Positional: (startDate, endDate, universe, act, narrativeFunction, limit, offset).
            // Passing `limit` first sent it as startDate and the query hung.
            return (handler as Function)(
              args.startDate, args.endDate, args.universe, args.act,
              args.narrativeFunction, args.limit, args.offset
            );
          case 'getBeat':
            return (handler as Function)(args.beatId);
          case 'getRecentBeats':
            return (handler as Function)(args.days, args.limit);
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // STC tools
  Object.entries(stcTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'stc')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi STC ${name} operation`,
      {
        repository: z.string().optional().describe('Repository in owner/repo format'),
        localPath: z.string().optional().describe('Local filesystem path for workspace'),
        description: z.string().optional().describe('Optional description'),
        id: z.string().optional().describe('Workspace ID'),
        bot: z.enum(['stcgoal', 'stcissue', 'stcmastery']).optional().describe('STC bot type'),
        period: z.enum(['day', 'week', 'month']).optional().describe('Stats period'),
        context: z.enum(['issue', 'comment', 'pr', 'assignment', 'review', 'member']).optional().describe('Context type'),
        limit: z.number().optional().describe('Max results'),
        startDate: z.string().optional().describe('Start date ISO 8601'),
        endDate: z.string().optional().describe('End date ISO 8601'),
        full: z.boolean().optional().describe('Return full chart data'),
        action: z.enum(['initialize', 'add-observation', 'add-action', 'add-beat', 'commit', 'sync']).optional().describe('Chart action'),
        observation: z.string().optional().describe('Observation text'),
        title: z.string().optional().describe('Action/beat title'),
        message: z.string().optional().describe('Commit message'),
        desiredOutcome: z.string().optional().describe('Desired outcome'),
        currentReality: z.string().optional().describe('Current reality'),
        act: z.number().optional().describe('Narrative act number'),
        type_dramatic: z.string().optional().describe('Dramatic type')
      },
      (args: any) => {
        switch (name) {
          case 'listWorkspaces':
            return (handler as Function)(args.repository);
          case 'upsertWorkspace':
            return (handler as Function)(args.repository, args.localPath, args.description);
          case 'deleteWorkspace':
            return (handler as Function)(args.id);
          case 'getStats':
            return (handler as Function)(args.bot, args.period);
          case 'getMentions':
            return (handler as Function)(args.bot, args.repository, args.context, args.limit, args.startDate, args.endDate);
          case 'getCharts':
            return (handler as Function)(args.repository, args.full);
          case 'chartAction': {
            const { action, repository, ...payload } = args;
            return (handler as Function)(action, repository, payload);
          }
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // Narrative performance tools
  Object.entries(narrativePerformanceTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'narrative-performance')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi narrative performance ${name} operation`,
      {
        textContent: z.string().optional().describe('Text content to transform into audio'),
        mode: z.enum(['soft_ritual', 'emotional_storytelling', 'technical_epic']).optional().describe('Performance mode'),
        performerName: z.string().optional().describe('Performer/narrator name'),
        voiceGender: z.enum(['MALE', 'FEMALE', 'NEUTRAL']).optional().describe('Voice gender'),
        languageCode: z.string().optional().describe('Language code'),
        sessionId: z.string().optional().describe('Performance session ID')
      },
      (args: any) => {
        switch (name) {
          case 'createPerformance':
            return (handler as Function)(
              args.textContent, args.mode, args.performerName, args.voiceGender, args.languageCode
            );
          case 'getPerformance':
          case 'deletePerformance':
            return (handler as Function)(args.sessionId);
          case 'listPerformances':
            return (handler as Function)();
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // Data structure tools
  Object.entries(dataStructureTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'data-structures')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi data structure ${name} operation`,
      {
        key: z.string().optional().describe('Data structure key'),
        content: z.any().optional().describe('Content to store'),
        metadata: z.record(z.any()).optional().describe('Optional metadata'),
        pattern: z.string().optional().describe('Pattern to match keys'),
        centerKey: z.string().optional().describe('Center key for cluster visualization'),
        depth: z.number().optional().describe('Relationship traversal depth'),
        term: z.string().optional().describe('Search term'),
        type: z.string().optional().describe('Data type filter'),
        limit: z.number().optional().describe('Maximum results')
      },
      (args: any) => {
        switch (name) {
          case 'getLattice':
          case 'deleteLattice':
          case 'getRedstone':
          case 'deleteRedstone':
            return (handler as Function)(args.key);
          case 'storeLattice':
          case 'storeRedstone':
            return (handler as Function)(args.key, args.content, args.metadata);
          case 'listLattices':
          case 'listRedstones':
            return (handler as Function)(args.pattern);
          case 'searchCluster':
            return (handler as Function)({ term: args.term, type: args.type, limit: args.limit });
          case 'getClusterVisualization':
            return (handler as Function)(args.centerKey, args.depth);
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // RAG tools
  Object.entries(ragTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'rag')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi RAG ${name} operation`,
      {
        query: z.string().optional().describe('Research question'),
        uuid: z.string().optional().describe('RAG execution UUID'),
        sessionId: z.string().optional().describe('Session ID for context continuity'),
        rephraserPrompt: z.string().optional().describe('Custom query rephrasing perspective'),
        responderPrompt: z.string().optional().describe('Custom response generation perspective'),
        westernPerspective: z.string().optional().describe('Sequential/analytical lens'),
        indigenousPerspective: z.string().optional().describe('Holistic/relational lens'),
        ceremonialPhase: z.string().optional().describe('Ceremonial alignment phase'),
        maxDuration: z.number().optional().describe('Maximum execution time in seconds'),
        pollInterval: z.number().optional().describe('Polling interval in milliseconds'),
        maxWait: z.number().optional().describe('Maximum wait time in milliseconds')
      },
      (args: any) => {
        switch (name) {
          case 'executeQuery': {
            const { query, ...options } = args;
            return (handler as Function)(query, options);
          }
          case 'getStatus':
          case 'getResults':
            return (handler as Function)(args.uuid);
          case 'executeAndWait': {
            const { query, pollInterval, maxWait, ...options } = args;
            return (handler as Function)(query, options, pollInterval, maxWait);
          }
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  // Database intelligence tools
  Object.entries(databaseIntelligenceTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'database-intelligence')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi database intelligence ${name} operation`,
      {},
      () => (handler as Function)()
    );
  });

  // Integration tools
  Object.entries(integrationTools).forEach(([name, handler]) => {
    const miadiName = toMiadiName(name);
    if (!shouldRegisterTool(name, miadiName, 'integration')) { skippedCount++; return; }
    registeredCount++;
    registerMiadiTool(
      name,
      `Miadi integration ${name} operation`,
      {
        repo: z.string().optional().describe('Repository filter (owner/repo)'),
        name: z.string().optional().describe('Label or template name'),
        color: z.string().optional().describe('Label color (hex without #)'),
        description: z.string().optional().describe('Label description'),
        template: z.string().optional().describe('Template content'),
        variables: z.array(z.string()).optional().describe('Template variables'),
        url: z.string().optional().describe('Webhook URL'),
        events: z.array(z.string()).optional().describe('Webhook events'),
        active: z.boolean().optional().describe('Webhook active state'),
        chatflowId: z.string().optional().describe('Flowise chatflow ID'),
        question: z.string().optional().describe('Question for Flowise'),
        sessionId: z.string().optional().describe('Session ID'),
        data: z.any().optional().describe('Data to synchronize'),
        pattern: z.string().optional().describe('Cache key pattern to clear')
      },
      (args: any) => {
        switch (name) {
          case 'getLabels':
            return (handler as Function)(args.repo);
          case 'upsertLabel':
            return (handler as Function)({ name: args.name, color: args.color, description: args.description });
          case 'getWebhooks':
          case 'getNarrativeTemplates':
          case 'getMultiverseState':
          case 'getCacheStats':
            return (handler as Function)();
          case 'configureWebhook':
            return (handler as Function)({ url: args.url, events: args.events, active: args.active });
          case 'upsertNarrativeTemplate':
            return (handler as Function)({ name: args.name, template: args.template, variables: args.variables });
          case 'executeFlowiseChatflow':
            return (handler as Function)(args.chatflowId, args.question, args.sessionId);
          case 'syncMultiverse':
            return (handler as Function)(args.data);
          case 'clearCache':
            return (handler as Function)(args.pattern);
          default:
            return (handler as Function)(args);
        }
      }
    );
  });

  const total = registeredCount + skippedCount;
  if (sharedToolCount === 0) {
    // Log once on startup
    console.log(`✅ Registered ${registeredCount}/${total} Miadi tools${skippedCount > 0 ? ` (${skippedCount} filtered out)` : ''}`);
    sharedToolCount = registeredCount;
  }

  return server;
}

// Log startup tool count (dry run via first server creation happens at first connection)
console.log('📝 Registering Miadi tools...');

// Create Express app for HTTP transport
const app = express();
const PORT = parseInt(getEnvVar('MCP_PORT', '3330'));

// CORS configuration for Claude.ai
app.use(cors({
  origin: [
    'https://claude.ai',
    'https://api.claude.ai',
    'https://app.claude.ai',
    /\.ngrok\.io$/,
    /\.ngrok-free\.app$/
  ],
  credentials: true,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Mcp-Session-Id']
}));

app.use(express.json({ limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    server: '@miadi/mcp',
    version: '1.4.13',
    tools: sharedToolCount,
    timestamp: new Date().toISOString()
  });
});

// Root info endpoint
app.get('/', (req, res) => {
  res.json({
    name: '@miadi/mcp',
    version: '1.4.13',
    description: 'Miadi Three-Pathway Agent System MCP Server (Official SDK)',
    tools: sharedToolCount,
    endpoints: {
      health: '/health',
      mcp: '/mcp'
    },
    sdk: 'Official MCP TypeScript SDK'
  });
});

// Per-session state: one transport + one server per session
const transports: { [sessionId: string]: StreamableHTTPServerTransport } = {};
const servers: { [sessionId: string]: McpServer } = {};

// MCP endpoint handler
const handleMcpRequest = async (req: express.Request, res: express.Response) => {
  const sessionId = req.headers['mcp-session-id'] as string | undefined;

  if (sessionId) {
    console.log(`[MCP] Request for session: ${sessionId}`);
  } else {
    console.log('[MCP] New request:', req.body?.method || 'unknown');
  }

  try {
    let currentTransport: StreamableHTTPServerTransport;

    if (sessionId && transports[sessionId]) {
      // Reuse existing transport for this session
      currentTransport = transports[sessionId];
    } else {
      // New session: create a dedicated server + transport pair
      const sessionServer = createConfiguredServer();

      currentTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          console.log(`[MCP] Session initialized: ${sid}`);
          transports[sid] = currentTransport;
          servers[sid] = sessionServer;
        }
      });

      currentTransport.onclose = () => {
        const sid = currentTransport.sessionId;
        if (sid) {
          console.log(`[MCP] Session ${sid} closed`);
          delete transports[sid];
          delete servers[sid];
        }
      };

      // Each session gets its own server instance — SDK requirement
      await sessionServer.connect(currentTransport);
    }

    await currentTransport.handleRequest(req, res, req.body);

  } catch (error: any) {
    console.error('[MCP] Request error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id || null,
        error: {
          code: -32603,
          message: 'Internal server error',
          data: error.message
        }
      });
    }
  }
};

// Set up MCP endpoints
app.post('/mcp', handleMcpRequest);
app.get('/mcp', handleMcpRequest);
app.delete('/mcp', handleMcpRequest);

// Start server
const httpServer = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Miadi MCP Official Server listening on http://0.0.0.0:${PORT}`);
  console.log(`📡 MCP endpoint: http://0.0.0.0:${PORT}/mcp`);
  console.log(`🔧 Tools registered per session (first connection triggers count)`);
});

// Node's default keepAliveTimeout is 5s, which drops idle HTTP/SSE sockets while
// a remote agent sits between MCP calls. Hold connections far longer so the agent
// doesn't perceive a "connection dropped". headersTimeout must exceed keepAlive.
const KEEPALIVE_MS = Number(process.env.MCP_KEEPALIVE_TIMEOUT_MS) || 120000;
httpServer.keepAliveTimeout = KEEPALIVE_MS;
httpServer.headersTimeout = KEEPALIVE_MS + 5000;
httpServer.requestTimeout = 0; // no hard cap on long-lived SSE streams
console.log(`⏱️  keepAliveTimeout=${KEEPALIVE_MS}ms headersTimeout=${KEEPALIVE_MS + 5000}ms requestTimeout=0`);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down server...');

  for (const sid in transports) {
    try {
      console.log(`Closing transport for session ${sid}`);
      await transports[sid].close();
      delete transports[sid];
      delete servers[sid];
    } catch (error) {
      console.error(`Error closing transport for session ${sid}:`, error);
    }
  }

  console.log('✅ Server shutdown complete');
  process.exit(0);
});
