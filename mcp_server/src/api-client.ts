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

dotenv.config();

// MIADI_MCP_API_URL is THIS server's own backend portal (local Miadi API on :3335).
// Named for the Miadi MCP server itself so it never collides with a generic
// MIADI_API_URL / EH_API_URL that other layers or clients use for a different meaning.
const MIADI_MCP_API_URL = process.env.MIADI_MCP_API_URL || 'http://localhost:3335';
const EH_TOKEN = process.env.EH_TOKEN;

if (!EH_TOKEN) {
  console.error('Missing EH_TOKEN environment variable.');
  process.exit(1);
}

if (!process.env.MIADI_MCP_API_URL) {
  console.log('⚠️ MIADI_MCP_API_URL not set. Defaulting to http://localhost:3335');
}

const apiClient: AxiosInstance = axios.create({
  baseURL: MIADI_MCP_API_URL,
  headers: {
    'Authorization': `Bearer ${EH_TOKEN}`,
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

// Response interceptor for error handling
apiClient.interceptors.response.use(
  response => response,
  (error: AxiosError<ErrorResponse>) => {
    if (error.response) {
      const status = error.response.status;
      const errorData = error.response.data;
      const message = errorData?.message || errorData?.error || `HTTP ${status} error`;
      console.error(`API Error: ${status} - ${message}`);
      const apiError = new Error(`API Error (${status}): ${message}`);
      (apiError as any).status = status;
      (apiError as any).data = errorData;
      return Promise.reject(apiError);
    } else if (error.request) {
      console.error('No response received from API:', error.request);
      return Promise.reject(new Error('No response received from Miadi API. Check network connectivity.'));
    } else {
      console.error('Error setting up API request:', error.message);
      return Promise.reject(new Error(`Request setup error: ${error.message}`));
    }
  }
);

export const miadiApi = {
  // Base URL for direct fetch calls in tool files
  baseUrl: MIADI_MCP_API_URL as string,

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

  listNarrativePerformances: async (): Promise<any[]> => {
    const response = await apiClient.get('/api/narrative-performance/list');
    return response.data;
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

  // GitHub Integration
  getGitHubLabels: async (repo?: string): Promise<any> => {
    const params: any = {};
    if (repo) params.repo = repo;
    const response = await apiClient.get('/api/labels', { params });
    return response.data;
  },

  upsertGitHubLabel: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/labels', data);
    return response.data;
  },

  getWebhooks: async (): Promise<any> => {
    const response = await apiClient.get('/api/hooks');
    return response.data;
  },

  configureWebhook: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/hooks', data);
    return response.data;
  },

  getNarrativeTemplates: async (): Promise<any> => {
    const response = await apiClient.get('/api/github-narrative/narrative-templates');
    return response.data;
  },

  upsertNarrativeTemplate: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/github-narrative/narrative-templates', data);
    return response.data;
  },

  // Flowise Integration
  executeFlowiseChatflow: async (chatflowId: string, question: string, sessionId?: string): Promise<any> => {
    const data: any = { chatflowId, question };
    if (sessionId) data.sessionId = sessionId;
    const response = await apiClient.post('/api/flowise', data);
    return response.data;
  },

  // Multiverse Integration
  getMultiverseState: async (): Promise<any> => {
    const response = await apiClient.get('/api/multiverse');
    return response.data;
  },

  syncMultiverse: async (data: any): Promise<any> => {
    const response = await apiClient.post('/api/multiverse/sync', data);
    return response.data;
  },

  // Cache Management
  getCacheStats: async (): Promise<any> => {
    const response = await apiClient.get('/api/cache/stats');
    return response.data;
  },

  clearCache: async (pattern?: string): Promise<any> => {
    const data: any = {};
    if (pattern) data.pattern = pattern;
    const response = await apiClient.post('/api/cache/clear', data);
    return response.data;
  }
};

export default miadiApi;
