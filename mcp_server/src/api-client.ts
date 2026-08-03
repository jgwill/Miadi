import axios, { AxiosInstance, AxiosError } from 'axios';
import dotenv from 'dotenv';
import {
  ErrorResponse,
  GetMemoryResponse,
  StoreMemoryRequest,
  StoreMemoryResponse,
  ScanResponse,
  GatherMemoryResponse,
  SessionStartRequest,
  SessionStartResponse,
  SessionCurrentResponse,
  SessionSwitchModeRequest,
  SessionSwitchPersonaRequest,
  SessionListResponse,
  CapabilityResolveRequest,
  CapabilityResolveResponse,
  AgentInfoResponse,
  OpenAIRequest,
  OpenAIResponse,
  AIRequest,
  AIResponse,
  AgentRegisterRequest,
  AgentRegisterResponse,
  AgentEventsResponse,
  WorkflowHowtoResponse,
  ForgeStateRequest,
  ForgeStateResponse,
  ForgeStateUpdateResponse,
  CueDetectRequest,
  CueDetectResponse,
  NarrativeBridgeAnalyzeRequest,
  NarrativeBridgeAnalyzeResponse,
  CreateBeatRequest,
  CreateBeatResponse,
  NarrativePosition,
  BeatsQuery,
  BeatsListResponse,
  BeatResponse
} from './types';
import { MiadiApiError, isHtmlBody, unsupportedResult } from './api-error';

dotenv.config();

// MIADI_MCP_API_URL is THIS server's own backend portal (local Miadi API on :3335).
// Named for the Miadi MCP server itself so it never collides with a generic
// MIADI_API_URL / EH_API_URL that other layers or clients use for a different meaning.
const MIADI_MCP_API_URL = process.env.MIADI_MCP_API_URL || 'http://localhost:3335';

// Token tiers. The portal splits reader from writer: `/api/memory` POST, the
// `list=true` key listing and `/api/forge-state` all demand a WRITER token. A
// reader token answers 401 on those, which is what made half the memory tools
// look "broken" — the tool was fine, the credential was one tier too low, and
// the old name (EH_TOKEN) said nothing about which tier it was.
//
// Two names, matching lib/api-tokens.ts in the portal. Writer first: this
// server should hold the writer token, and a reader-tier fallback exists only
// so a read-only deployment still answers reads instead of refusing to boot.
const TOKEN_ENV_NAMES = [
  'MIADI_API_TOKEN_WRITER',
  'MIADI_API_TOKEN_READER',
] as const;

const READ_ONLY_TIER = new Set(['MIADI_API_TOKEN_READER']);

function resolveToken(): { name: string; value: string } | null {
  for (const name of TOKEN_ENV_NAMES) {
    const value = process.env[name];
    if (value && value.trim()) return { name, value: value.trim() };
  }
  return null;
}

const resolved = resolveToken();

// Diagnostics go to stderr, never stdout: the stdio transport (src/index.ts)
// carries JSON-RPC on stdout and any stray line there corrupts the protocol.
export function logDiag(message: string): void {
  console.error(message);
}

if (!resolved) {
  logDiag(`❌ No Miadi API token found. Set one of: ${TOKEN_ENV_NAMES.join(', ')}`);
  process.exit(1);
}

const API_TOKEN = resolved.value;
export const apiTokenSource = resolved.name;
export const apiTokenIsWriterTier = !READ_ONLY_TIER.has(resolved.name);

logDiag(`🔑 Miadi API token from ${resolved.name} (${apiTokenIsWriterTier ? 'writer tier' : 'reader tier — writes and key listing will 401'})`);

if (!process.env.MIADI_MCP_API_URL) {
  logDiag('⚠️ MIADI_MCP_API_URL not set. Defaulting to http://localhost:3335');
}

const apiClient: AxiosInstance = axios.create({
  baseURL: MIADI_MCP_API_URL,
  headers: {
    'Authorization': `Bearer ${API_TOKEN}`,
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout
});

const okOrDegradedStatus = (status: number) => (status >= 200 && status < 300) || status === 503;

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function encodeDataStructurePathKey(key: string, prefixes: string[]): string {
  let cleanKey = safeDecodeURIComponent(String(key || '').trim());

  for (const prefix of prefixes) {
    if (cleanKey.startsWith(prefix)) {
      cleanKey = cleanKey.slice(prefix.length);
      break;
    }
  }

  return encodeURIComponent(cleanKey);
}

// Shared with the STC and PDE clients below — every axios instance in this
// server reports failures the same way.
export function attachErrorNormalizer(client: AxiosInstance): AxiosInstance {
  client.interceptors.response.use(
    response => response,
    (error: AxiosError<ErrorResponse>) => {
      const endpoint = error.config?.url;
      const method = error.config?.method?.toUpperCase();

      if (error.response) {
        const status = error.response.status;
        const errorData: any = error.response.data;
        const htmlBody = isHtmlBody(errorData);
        const message = htmlBody
          ? `No such endpoint: ${method ?? 'GET'} ${endpoint ?? ''}`
          : (errorData?.message || errorData?.error || `HTTP ${status} error`);

        if (status >= 500) {
          logDiag(`API Error: ${status} ${method ?? ''} ${endpoint ?? ''} - ${message}`);
        } else if (process.env.LOG_LEVEL === 'debug') {
          logDiag(`API ${status} ${method ?? ''} ${endpoint ?? ''} - ${message}`);
        }

        return Promise.reject(new MiadiApiError(message, { status, data: errorData, endpoint, method }));
      }

      if (error.request) {
        logDiag(`No response from Miadi portal at ${MIADI_MCP_API_URL} (${method ?? ''} ${endpoint ?? ''})`);
        return Promise.reject(new MiadiApiError(
          `No response from the Miadi portal at ${MIADI_MCP_API_URL}. It may be down, or MIADI_MCP_API_URL may be wrong.`,
          { endpoint, method }
        ));
      }

      return Promise.reject(new MiadiApiError(`Request setup error: ${error.message}`, { endpoint, method }));
    }
  );
  return client;
}

// Response interceptor: normalize every portal failure into a MiadiApiError that
// keeps status, endpoint and the server's own body. A 404 is an answer, not an
// incident — it is logged at debug level only, so a missing key stops looking
// like a crash in the operator's terminal.
attachErrorNormalizer(apiClient);

export const miadiApi = {
  // Base URL for direct fetch calls in tool files
  baseUrl: MIADI_MCP_API_URL as string,

  // Headers for the tool modules that call the portal with raw fetch. They used
  // to send Content-Type alone, which only worked because a loopback Host slips
  // past the portal's api-gate — the same call through a tunnel answered 401.
  authHeaders: (): Record<string, string> => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${API_TOKEN}`,
  }),

  // Memory Operations
  getMemory: async (
    key?: string,
    list?: boolean,
    pattern?: string,
    type?: 'auto' | 'string' | 'hash' | 'list' | 'set' | 'zset'
  ): Promise<GetMemoryResponse> => {
    const params: any = {};
    if (key) params.key = key;
    if (list) params.list = list.toString();
    if (pattern) params.pattern = pattern;
    if (type) params.type = type;
    
    const response = await apiClient.get<GetMemoryResponse>('/api/memory', { params });
    return response.data;
  },

  storeMemory: async (data: StoreMemoryRequest): Promise<StoreMemoryResponse> => {
    const response = await apiClient.post<StoreMemoryResponse>('/api/memory', data);
    return response.data;
  },

  updateMemoryTTL: async (key: string, ttl: number): Promise<any> => {
    const response = await apiClient.post('/api/memory/ttl', { key, ttl });
    return response.data;
  },

  getMemoryMeta: async (key: string): Promise<any> => {
    const response = await apiClient.get('/api/memory/meta', { params: { key } });
    return response.data;
  },

  scanKeys: async (pattern?: string, regex?: string, limit?: number): Promise<ScanResponse> => {
    const params: any = {};
    if (pattern) params.pattern = pattern;
    if (regex) params.regex = regex;
    if (limit) params.limit = limit;
    
    const response = await apiClient.get<ScanResponse>('/api/scan', { params });
    return response.data;
  },

  gatherMemoryValues: async (
    pattern?: string,
    regex?: string,
    limit?: number,
    scanLimit?: number
  ): Promise<GatherMemoryResponse> => {
    const params: any = {};
    if (pattern) params.pattern = pattern;
    if (regex) params.regex = regex;
    if (limit) params.limit = limit;
    if (scanLimit) params.scanLimit = scanLimit;
    
    const response = await apiClient.get<GatherMemoryResponse>('/api/gather-memory', { params });
    return response.data;
  },

  collectMemory: async (keys: string[]): Promise<any> => {
    const response = await apiClient.post('/api/collect-memory', { keys });
    return response.data;
  },

  // Session Management
  startSession: async (data: SessionStartRequest): Promise<SessionStartResponse> => {
    const response = await apiClient.post<SessionStartResponse>('/api/session/start', data);
    return response.data;
  },

  getCurrentSession: async (sessionId?: string): Promise<SessionCurrentResponse> => {
    const params: any = {};
    if (sessionId) params.sessionId = sessionId;
    
    const response = await apiClient.get<SessionCurrentResponse>('/api/session/current', { params });
    return response.data;
  },

  switchMode: async (data: SessionSwitchModeRequest): Promise<SessionCurrentResponse> => {
    const response = await apiClient.put<SessionCurrentResponse>('/api/session/switch-mode', data);
    return response.data;
  },

  switchPersona: async (data: SessionSwitchPersonaRequest): Promise<SessionCurrentResponse> => {
    const response = await apiClient.put<SessionCurrentResponse>('/api/session/switch-persona', data);
    return response.data;
  },

  endSession: async (sessionId: string): Promise<{ success: boolean; message: string; timestamp: string }> => {
    const response = await apiClient.delete('/api/session/end', { params: { sessionId } });
    return response.data;
  },

  listSessions: async (userId?: string, limit?: number, offset?: number): Promise<SessionListResponse> => {
    const params: any = {};
    if (userId) params.userId = userId;
    if (limit) params.limit = limit;
    if (offset) params.offset = offset;
    
    const response = await apiClient.get<SessionListResponse>('/api/session/list', { params });
    return response.data;
  },

  // Capability Resolution
  resolveCapabilities: async (data: CapabilityResolveRequest): Promise<CapabilityResolveResponse> => {
    const response = await apiClient.post<CapabilityResolveResponse>('/api/capabilities/resolve', data);
    return response.data;
  },

  detectCues: async (data: CueDetectRequest): Promise<CueDetectResponse> => {
    const response = await apiClient.post<CueDetectResponse>('/api/cues/detect', data);
    return response.data;
  },

  // Agent Information
  getAgentInfo: async (): Promise<AgentInfoResponse> => {
    const response = await apiClient.get<AgentInfoResponse>('/api/agent-info');
    return response.data;
  },

  // AI Integration
  openaiRequest: async (data: OpenAIRequest): Promise<OpenAIResponse> => {
    const response = await apiClient.post<OpenAIResponse>('/api/openai', data);
    return response.data;
  },

  aiRequest: async (data: AIRequest): Promise<AIResponse> => {
    const response = await apiClient.post<AIResponse>('/api/ai', data);
    return response.data;
  },

  // Workflow Management
  registerAgent: async (data: AgentRegisterRequest): Promise<AgentRegisterResponse> => {
    const response = await apiClient.post<AgentRegisterResponse>('/api/workflow/agent-notify', data);
    return response.data;
  },

  getAgentEvents: async (agentId: string): Promise<AgentEventsResponse> => {
    const response = await apiClient.get<AgentEventsResponse>('/api/workflow/agent-notify', {
      params: { agentId }
    });
    return response.data;
  },

  getWorkflowHowto: async (topic?: string): Promise<WorkflowHowtoResponse | any> => {
    const params: any = {};
    if (topic) params.topic = topic;
    
    const response = await apiClient.get('/api/workflow/howto', { params });
    return response.data;
  },

  // Forge State
  getForgeState: async (): Promise<ForgeStateResponse> => {
    const response = await apiClient.get<ForgeStateResponse>('/api/forge-state');
    return response.data;
  },

  updateForgeState: async (data: ForgeStateRequest): Promise<ForgeStateUpdateResponse> => {
    const response = await apiClient.post<ForgeStateUpdateResponse>('/api/forge-state', data);
    return response.data;
  },

  // Cluster Operations
  viewKeyContent: async (key: string): Promise<any> => {
    const response = await apiClient.get('/api/cluster/view-key', { params: { key } });
    return response.data;
  },

  searchCluster: async (term: string): Promise<{ keys: string[] }> => {
    const response = await apiClient.get('/api/cluster/search', { params: { term } });
    return response.data;
  },

  // Glyph Map
  getGlyphMap: async (): Promise<any> => {
    const response = await apiClient.get('/api/glyph-map');
    return response.data;
  },

  // Narrative Bridge Operations
  analyzeNarrativeEvent: async (data: NarrativeBridgeAnalyzeRequest): Promise<NarrativeBridgeAnalyzeResponse> => {
    const response = await apiClient.post<NarrativeBridgeAnalyzeResponse>('/api/narrative-bridge/analyze', data);
    return response.data;
  },

  createStoryBeat: async (data: CreateBeatRequest): Promise<CreateBeatResponse> => {
    const response = await apiClient.post<CreateBeatResponse>('/api/narrative-bridge/create-beat', data);
    return response.data;
  },

  getNarrativePosition: async (): Promise<NarrativePosition> => {
    const response = await apiClient.get<NarrativePosition>('/api/narrative-bridge/get-position');
    return response.data;
  },

  getBeats: async (query?: BeatsQuery): Promise<BeatsListResponse> => {
    const params: any = {};
    if (query?.startDate) params.startDate = query.startDate;
    if (query?.endDate) params.endDate = query.endDate;
    if (query?.universe) params.universe = query.universe;
    if (query?.act !== undefined) params.act = query.act.toString();
    if (query?.narrativeFunction) params.narrativeFunction = query.narrativeFunction;
    if (query?.limit !== undefined) params.limit = query.limit.toString();
    if (query?.offset !== undefined) params.offset = query.offset.toString();
    if (query?.beatId) params.beatId = query.beatId;

    const response = await apiClient.get<BeatsListResponse>('/api/narrative-bridge/beats', { params });
    return response.data;
  },

  getBeatById: async (beatId: string): Promise<BeatResponse> => {
    const response = await apiClient.get<BeatResponse>('/api/narrative-bridge/beats', {
      params: { beatId }
    });
    return response.data;
  },

  // Narrative Performance Operations
  createNarrativePerformance: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/narrative-performance', data);
    return response.data;
  },

  getNarrativePerformance: async (sessionId: string): Promise<any> => {
    const response = await apiClient.get('/api/narrative-performance', {
      params: { sessionId }
    });
    return response.data;
  },

  deleteNarrativePerformance: async (sessionId: string): Promise<any> => {
    const response = await apiClient.delete(`/api/narrative-performance?sessionId=${sessionId}`);
    return response.data;
  },

  // The portal has no /api/narrative-performance/list route — performances live
  // in Redis under `performance:*`, so the listing is composed from the scan
  // surface that does exist.
  listNarrativePerformances: async (): Promise<any> => {
    const response = await apiClient.get<ScanResponse>('/api/scan', {
      params: { pattern: 'performance:*', limit: 100 }
    });
    const keys = (response.data as any)?.keys ?? [];
    return {
      sessions: keys.map((key: string) => ({
        key,
        sessionId: String(key).replace(/^performance:/, '')
      })),
      count: keys.length,
      source: '/api/scan?pattern=performance:*'
    };
  },

  // Lattice Operations
  getLattice: async (key: string): Promise<any> => {
    const pathKey = encodeDataStructurePathKey(key, ['lattices:', 'lattice:']);
    const response = await apiClient.get(`/api/lattice/${pathKey}`);
    return response.data;
  },

  storeLattice: async (data: any): Promise<any> => {
    if (data.key) {
      // Store via individual key endpoint
      const pathKey = encodeDataStructurePathKey(data.key, ['lattices:', 'lattice:']);
      const response = await apiClient.post(`/api/lattice/${pathKey}`, {
        value: data.content ?? data.value,
        metadata: data.metadata
      });
      return response.data;
    }
    const response = await apiClient.post('/api/lattices', data);
    return response.data;
  },

  deleteLattice: async (key: string): Promise<any> => {
    const pathKey = encodeDataStructurePathKey(key, ['lattices:', 'lattice:']);
    const response = await apiClient.delete(`/api/lattice/${pathKey}`);
    return response.data;
  },

  listLattices: async (pattern?: string): Promise<string[]> => {
    const params: any = { list: 'true' };
    if (pattern) params.pattern = pattern;
    const response = await apiClient.get('/api/lattices', { params });
    return response.data.keys ?? response.data;
  },

  // Redstone Operations
  getRedstone: async (key: string): Promise<any> => {
    const pathKey = encodeDataStructurePathKey(key, ['redstones:']);
    const response = await apiClient.get(`/api/redstones/${pathKey}`);
    return response.data;
  },

  storeRedstone: async (data: any): Promise<any> => {
    if (data.key) {
      // Store via individual key endpoint
      const pathKey = encodeDataStructurePathKey(data.key, ['redstones:']);
      const response = await apiClient.post(`/api/redstones/${pathKey}`, {
        value: data.content ?? data.value,
        metadata: data.metadata
      });
      return response.data;
    }
    const response = await apiClient.post('/api/redstones', data);
    return response.data;
  },

  deleteRedstone: async (key: string): Promise<any> => {
    const pathKey = encodeDataStructurePathKey(key, ['redstones:']);
    const response = await apiClient.delete(`/api/redstones/${pathKey}`);
    return response.data;
  },

  listRedstones: async (pattern?: string): Promise<string[]> => {
    const params: any = { list: 'true' };
    if (pattern) params.pattern = pattern;
    const response = await apiClient.get('/api/redstones', { params });
    return response.data.keys ?? response.data;
  },

  // Cluster Visualization (extending existing)
  getClusterVisualization: async (centerKey: string, depth?: number): Promise<any> => {
    const params: any = { key: centerKey };
    if (depth) params.depth = depth;
    const response = await apiClient.get('/api/cluster/visualize', { params });
    return response.data;
  },

  // RAG Operations
  executeRAGQuery: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/rag/execute', data);
    return response.data;
  },

  getRAGStatus: async (uuid: string): Promise<any> => {
    const response = await apiClient.get(`/api/rag/status/${uuid}`);
    return response.data;
  },

  getRAGResults: async (uuid: string): Promise<any> => {
    const response = await apiClient.get(`/api/rag/results/${uuid}`);
    return response.data;
  },

  // Database Intelligence
  getThreeWaysSummary: async (): Promise<any> => {
    const response = await apiClient.get('/api/database-intelligence/three-ways-summary', {
      validateStatus: okOrDegradedStatus
    });
    return response.data;
  },

  getDatabaseStats: async (): Promise<any> => {
    const response = await apiClient.get('/api/database-intelligence/stats', {
      validateStatus: okOrDegradedStatus
    });
    return response.data;
  },

  analyzeDatabaseHealth: async (): Promise<any> => {
    const response = await apiClient.get('/api/database-intelligence/health', {
      validateStatus: okOrDegradedStatus
    });
    return response.data;
  },

  // GitHub Integration.
  // The portal exposes the label registry per repository
  // (/api/labels/registry/{owner}/{repo}), never a flat /api/labels.
  getGitHubLabels: async (repo?: string): Promise<any> => {
    if (!repo || !repo.includes('/')) {
      return unsupportedResult(
        'getLabels',
        'The label registry is per-repository. Pass repo as "owner/name".',
        [
          '/api/labels/registry/{owner}/{repo}',
          '/api/labels/usage/{owner}/{repo}',
          '/api/labels/applications/{owner}/{repo}',
          '/api/labels/cross-repo/{label}',
        ]
      );
    }
    const [owner, name] = repo.split('/');
    const response = await apiClient.get(
      `/api/labels/registry/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`
    );
    return response.data;
  },

  upsertGitHubLabel: async (_data: any): Promise<any> => {
    return unsupportedResult(
      'upsertLabel',
      'The portal serves the label registry read-only; label writes happen through the GitHub label workflow, not this API.',
      ['/api/labels/registry/{owner}/{repo} (GET)']
    );
  },

  getWebhooks: async (): Promise<any> => {
    const response = await apiClient.get('/api/hooks/list');
    return response.data;
  },

  configureWebhook: async (_data: any): Promise<any> => {
    return unsupportedResult(
      'configureWebhook',
      'Webhook hooks are files installed under .github-hooks/, not API-configured. Use getWebhooks to see what is installed.',
      ['/api/hooks/list (GET)']
    );
  },

  getNarrativeTemplates: async (): Promise<any> => {
    const response = await apiClient.get('/api/github-narrative/narrative-templates');
    return response.data;
  },

  upsertNarrativeTemplate: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/github-narrative/narrative-templates', data);
    return response.data;
  },

  // Flowise Integration — the portal proxies per chatflow at
  // /api/flowise/{chatflowid}/{...path}; there is no flat /api/flowise.
  executeFlowiseChatflow: async (chatflowId: string, question: string, sessionId?: string): Promise<any> => {
    const data: any = { question };
    if (sessionId) data.overrideConfig = { sessionId };
    // Same shape the embedded chat client uses: apiHost is /api/flowise/{id},
    // onto which Flowise appends api/v1/prediction/{id}.
    const id = encodeURIComponent(chatflowId);
    const response = await apiClient.post(`/api/flowise/${id}/api/v1/prediction/${id}`, data);
    return response.data;
  },

  // Multiverse Integration — three write surfaces exist, no read surface.
  getMultiverseState: async (): Promise<any> => {
    return unsupportedResult(
      'getMultiverseState',
      'The multiverse routes are event sinks (write-only); the portal exposes no state read.',
      ['/api/multiverse/story/beat', '/api/multiverse/ceremony/log', '/api/multiverse/ci/trigger']
    );
  },

  syncMultiverse: async (data: any): Promise<any> => {
    const channel = String(data?.channel ?? data?.universe ?? 'story').toLowerCase();
    const route =
      channel.startsWith('cerem') ? '/api/multiverse/ceremony/log' :
      channel.startsWith('ci') ? '/api/multiverse/ci/trigger' :
      '/api/multiverse/story/beat';
    const response = await apiClient.post(route, data ?? {});
    return { ...response.data, route };
  },

  // Cache Management — one route, action-dispatched.
  getCacheStats: async (): Promise<any> => {
    const response = await apiClient.get('/api/cache', { params: { action: 'stats' } });
    return response.data;
  },

  clearCache: async (pattern?: string): Promise<any> => {
    const response = await apiClient.post('/api/cache', { action: 'invalidate' });
    return {
      ...response.data,
      ...(pattern ? { note: 'The portal invalidates the whole data cache; the pattern argument is ignored.' } : {})
    };
  }
};

export default miadiApi;
