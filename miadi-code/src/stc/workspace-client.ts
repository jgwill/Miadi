/**
 * STC Workspace Client - HTTP client for Miadi Platform STC APIs
 * Connects miadi-code CLI to the Miadi Platform's STC endpoints
 */

import {
  STCWorkspace,
  STCFileContent,
  STCFilesBundle,
  STCFileName,
  WorkspaceListResponse,
  WorkspaceGetResponse,
  AddWorkspaceRequest,
  AddObservationRequest,
  AddActionRequest,
  ChartActionParams,
  ChartListResponse,
  ChartOperationResponse,
  APIResponse,
} from './stc-types.js';
import { getMiadiBackendUrl, MIADI_BACKEND_DEFAULT } from '../platform.js';

// ═══════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════

// Resolved through the platform module so `MIADI_API_URL` and
// `MIADI_BACKEND_URL` reach this client and `config.miadiBackendUrl` alike —
// they described the same port 3335 surface but were read independently, so
// setting one left the other on its default.
const DEFAULT_BASE_URL = MIADI_BACKEND_DEFAULT;

export interface STCClientConfig {
  baseUrl?: string;
  timeout?: number;
}

// ═══════════════════════════════════════════════════════════════════
// STC Workspace Client
// ═══════════════════════════════════════════════════════════════════

export class STCWorkspaceClient {
  private baseUrl: string;
  private timeout: number;

  constructor(config: STCClientConfig = {}) {
    this.baseUrl = config.baseUrl || getMiadiBackendUrl();
    this.timeout = config.timeout || 10000;
  }

  private async fetch<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<APIResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      const data = await response.json() as T;

      if (!response.ok) {
        return {
          success: false,
          error: (data as any).error || `HTTP ${response.status}: ${response.statusText}`,
        };
      }

      return {
        success: true,
        data: data as T,
      };
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return { success: false, error: 'Request timeout' };
      }
      return { 
        success: false, 
        error: error.message || 'Network error connecting to Miadi Platform' 
      };
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Workspace Operations
  // ─────────────────────────────────────────────────────────────────

  async listWorkspaces(): Promise<APIResponse<WorkspaceListResponse>> {
    return this.fetch<WorkspaceListResponse>('/api/stc/workspaces');
  }

  async getWorkspace(repository: string): Promise<APIResponse<WorkspaceGetResponse>> {
    const encoded = encodeURIComponent(repository);
    return this.fetch<WorkspaceGetResponse>(`/api/stc/workspaces?repository=${encoded}`);
  }

  async addWorkspace(request: AddWorkspaceRequest): Promise<APIResponse<STCWorkspace>> {
    return this.fetch<STCWorkspace>('/api/stc/workspaces', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async removeWorkspace(repository: string): Promise<APIResponse<{ removed: boolean }>> {
    return this.fetch<{ removed: boolean }>('/api/stc/workspaces', {
      method: 'DELETE',
      body: JSON.stringify({ repository }),
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // STC File Operations
  // ─────────────────────────────────────────────────────────────────

  async getSTCFile(
    owner: string,
    repo: string,
    filename: STCFileName
  ): Promise<APIResponse<STCFileContent>> {
    return this.fetch<STCFileContent>(`/api/stc/files/${owner}/${repo}/${filename}`);
  }

  async getSTCFiles(repository: string): Promise<APIResponse<STCFilesBundle>> {
    const [owner, repo] = repository.split('/');
    if (!owner || !repo) {
      return { success: false, error: 'Invalid repository format. Use owner/repo' };
    }

    const filenames: STCFileName[] = ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md'];
    const files: STCFileContent[] = [];

    for (const filename of filenames) {
      const result = await this.getSTCFile(owner, repo, filename);
      if (result.success && result.data) {
        // API returns full response in data - extract what we need
        const apiData = result.data as any;
        if (apiData.exists && apiData.content) {
          files.push({
            filename,
            content: apiData.content,
            exists: true,
            lastModified: apiData.lastModified,
            path: apiData.path,
          });
        } else {
          // File doesn't exist - use template as content hint or empty
          files.push({
            filename,
            content: apiData.template || '',
            exists: false,
          });
        }
      } else {
        files.push({
          filename,
          content: '',
          exists: false,
        });
      }
    }

    // Get workspace info for local path
    const workspaceResult = await this.getWorkspace(repository);
    const localPath = workspaceResult.data?.workspace?.localPath || '';

    return {
      success: true,
      data: {
        repository,
        localPath,
        files,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────
  // Chart Operations
  // ─────────────────────────────────────────────────────────────────

  async listCharts(repository?: string): Promise<APIResponse<ChartListResponse>> {
    const query = repository ? `?repository=${encodeURIComponent(repository)}` : '';
    return this.fetch<ChartListResponse>(`/api/stc/charts${query}`);
  }

  async addObservation(request: AddObservationRequest): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'add-observation',
        repository: request.repository,
        observation: request.observation,
        autoCommit: request.autoCommit ?? true,
      }),
    });
  }

  async addAction(request: AddActionRequest): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'add-action',
        repository: request.repository,
        title: request.actionDescription, // API expects 'title'
        actionDescription: request.actionDescription,
        currentReality: request.currentReality,
        dueDate: request.dueDate,
        autoCommit: request.autoCommit ?? true,
      }),
    });
  }

  async completeAction(
    repository: string,
    actionStepName: string,
    autoCommit = true
  ): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'complete-action',
        repository,
        actionStepName,
        autoCommit,
      }),
    });
  }

  async initializeChart(repository: string): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'initialize',
        repository,
      }),
    });
  }

  async syncChartWithFiles(repository: string): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'sync',
        repository,
      }),
    });
  }

  async commitChartChanges(repository: string): Promise<APIResponse<ChartOperationResponse>> {
    return this.fetch<ChartOperationResponse>('/api/stc/charts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'commit',
        repository,
      }),
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // Utility Methods
  // ─────────────────────────────────────────────────────────────────

  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/health`, {
        method: 'GET',
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Singleton Instance
// ═══════════════════════════════════════════════════════════════════

let globalClient: STCWorkspaceClient | null = null;

export function getSTCClient(config?: STCClientConfig): STCWorkspaceClient {
  if (!globalClient || config) {
    globalClient = new STCWorkspaceClient(config);
  }
  return globalClient;
}

export function setSTCClient(client: STCWorkspaceClient): void {
  globalClient = client;
}
