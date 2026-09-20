/**
 * STC Workspace Resolver
 * Maps GitHub repositories to local workspace paths
 * Loads/parses STC files from those workspaces
 */

import fs from 'fs';
import path from 'path';
import type { STCBotName } from '@/lib/stc-bot-detector';

export interface STCBotConfig {
  enabled: boolean;
  autoSync: boolean;
}

const DEFAULT_STC_FILES = ['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md', 'STCKIN.md'] as const;

const DEFAULT_BOTS: Record<STCBotName, STCBotConfig> = {
  stcgoal: { enabled: true, autoSync: false },
  stcissue: { enabled: true, autoSync: false },
  stcmastery: { enabled: true, autoSync: false },
  stckin: { enabled: true, autoSync: false },
};

export interface STCWorkspace {
  id: string;
  repository: string;
  localPath: string;
  description?: string;
  stcFiles: {
    enabled: boolean;
    files: string[];
    autoCreate: boolean;
  };
  bots: {
    stcgoal: STCBotConfig;
    stcissue: STCBotConfig;
    stcmastery: STCBotConfig;
    stckin: STCBotConfig;
  };
  createdAt: string;
  updatedAt: string;
}

export interface STCWorkspacesConfig {
  version: string;
  workspaces: STCWorkspace[];
  defaults: {
    autoClonePath: string;
    stcFiles: string[];
    bots: {
      stcgoal: STCBotConfig;
      stcissue: STCBotConfig;
      stcmastery: STCBotConfig;
      stckin: STCBotConfig;
    };
  };
}

export interface ResolvedWorkspace {
  workspace: STCWorkspace;
  exists: boolean;
  stcFilesStatus: {
    [filename: string]: {
      exists: boolean;
      path: string;
      content?: string;
    };
  };
}

const CONFIG_PATH = path.join(process.cwd(), 'config', 'stc-workspaces.json');

/**
 * Load workspace configuration from file
 */
export function loadWorkspacesConfig(): STCWorkspacesConfig {
  try {
    const configContent = fs.readFileSync(CONFIG_PATH, 'utf-8');
    return JSON.parse(configContent);
  } catch (error) {
    console.error('Failed to load STC workspaces config:', error);
    // Return default config if file doesn't exist
    return {
      version: '1.0.0',
      workspaces: [],
      defaults: {
        autoClonePath: '/workspace/repos',
        stcFiles: [...DEFAULT_STC_FILES],
        bots: { ...DEFAULT_BOTS },
      },
    };
  }
}

function normalizeBotConfig(bots?: Partial<Record<STCBotName, STCBotConfig>>): Record<STCBotName, STCBotConfig> {
  return {
    stcgoal: { ...DEFAULT_BOTS.stcgoal, ...bots?.stcgoal },
    stcissue: { ...DEFAULT_BOTS.stcissue, ...bots?.stcissue },
    stcmastery: { ...DEFAULT_BOTS.stcmastery, ...bots?.stcmastery },
    stckin: { ...DEFAULT_BOTS.stckin, ...bots?.stckin },
  };
}

function normalizeStcFiles(files?: string[]): string[] {
  return Array.from(new Set([...(files || []), ...DEFAULT_STC_FILES]));
}

function normalizeWorkspace(workspace: STCWorkspace): STCWorkspace {
  return {
    ...workspace,
    stcFiles: {
      ...workspace.stcFiles,
      files: normalizeStcFiles(workspace.stcFiles.files),
    },
    bots: normalizeBotConfig(workspace.bots),
  };
}

/**
 * Save workspace configuration to file
 */
export function saveWorkspacesConfig(config: STCWorkspacesConfig): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

/**
 * Resolve a GitHub repository to its local workspace
 * Priority: 1) Explicit mapping 2) Auto-clone path fallback
 */
export function resolveWorkspace(repository: string): ResolvedWorkspace | null {
  // Repository names select a registered workspace or a child of autoClonePath.
  // They are identifiers, never caller-selected filesystem paths. #657
  if (typeof repository !== 'string') return null;
  repository = repository.trim();
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repository)) return null;
  const [owner, repo] = repository.split('/');
  if (repo === '.' || repo === '..') return null;
  const config = loadWorkspacesConfig();
  const defaults = {
    ...config.defaults,
    stcFiles: normalizeStcFiles(config.defaults.stcFiles),
    bots: normalizeBotConfig(config.defaults.bots),
  };
  
  // Find explicit mapping
  let workspace = config.workspaces.find(
    ws => ws.repository.toLowerCase() === repository.toLowerCase()
  );
  if (workspace) {
    workspace = normalizeWorkspace(workspace);
  }
  
  // Fallback to auto-clone path
  if (!workspace) {
    const [owner, repo, ...rest] = (repository || '').trim().split('/');
    // A path is built only from a repository that actually has both halves.
    // Callers used to hand this the literal "unknown/unknown" for a missing
    // repository, which joined cleanly into /workspace/repos/unknown/unknown and
    // was then fs.existsSync'd — and the answer to that question about a path
    // nobody had ever meant was reported onward as a finding about the
    // filesystem. A half-missing name like "notarepo" was no better: it threw
    // out of path.join, and the caller's catch left a confident default behind.
    // Return null. "I could not resolve this" is a true statement; an invented
    // path that stats false is not.
    if (!owner || !repo || rest.length) return null;
    const root = path.resolve(defaults.autoClonePath);
    const fallbackPath = path.resolve(root, owner, repo);
    if (!fallbackPath.startsWith(root + path.sep)) return null;
    // Existing owner/repository symlinks must not escape the configured root.
    if (fs.existsSync(fallbackPath)) {
      const canonicalRoot = fs.realpathSync(root);
      const canonicalPath = fs.realpathSync(fallbackPath);
      if (!canonicalPath.startsWith(canonicalRoot + path.sep)) return null;
    }

    workspace = {
      id: `auto-${owner}-${repo}`,
      repository,
      localPath: fallbackPath,
      description: 'Auto-resolved workspace',
      stcFiles: {
        enabled: true,
        files: defaults.stcFiles,
        autoCreate: false,
      },
      bots: defaults.bots,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  
  // Check if workspace exists on disk
  const exists = fs.existsSync(workspace.localPath);
  
  // Check STC files status
  const stcFilesStatus: ResolvedWorkspace['stcFilesStatus'] = {};
  
  if (exists) {
    for (const filename of workspace.stcFiles.files) {
      const filePath = path.join(workspace.localPath, filename);
      const fileExists = fs.existsSync(filePath);
      stcFilesStatus[filename] = {
        exists: fileExists,
        path: filePath,
        content: fileExists ? fs.readFileSync(filePath, 'utf-8') : undefined,
      };
    }
  }
  
  return {
    workspace,
    exists,
    stcFilesStatus,
  };
}

/**
 * Add or update a workspace mapping
 */
export function upsertWorkspace(workspace: STCWorkspace): STCWorkspace {
  const config = loadWorkspacesConfig();
  const normalizedWorkspace = normalizeWorkspace(workspace);
  
  const existingIndex = config.workspaces.findIndex(
    ws => ws.id === normalizedWorkspace.id || ws.repository.toLowerCase() === normalizedWorkspace.repository.toLowerCase()
  );
  
  normalizedWorkspace.updatedAt = new Date().toISOString();
  
  if (existingIndex >= 0) {
    config.workspaces[existingIndex] = normalizedWorkspace;
  } else {
    normalizedWorkspace.createdAt = new Date().toISOString();
    config.workspaces.push(normalizedWorkspace);
  }
  
  saveWorkspacesConfig(config);
  return normalizedWorkspace;
}

/**
 * Delete a workspace mapping
 */
export function deleteWorkspace(idOrRepo: string): boolean {
  const config = loadWorkspacesConfig();
  
  const initialLength = config.workspaces.length;
  config.workspaces = config.workspaces.filter(
    ws => ws.id !== idOrRepo && ws.repository.toLowerCase() !== idOrRepo.toLowerCase()
  );
  
  if (config.workspaces.length < initialLength) {
    saveWorkspacesConfig(config);
    return true;
  }
  
  return false;
}

/**
 * List all configured workspaces
 */
export function listWorkspaces(): STCWorkspace[] {
  const config = loadWorkspacesConfig();
  return config.workspaces.map(normalizeWorkspace);
}

/**
 * Get STC file content from a workspace
 */
export function getSTCFile(repository: string, filename: string): string | null {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved || !resolved.exists) {
    return null;
  }
  
  const fileInfo = resolved.stcFilesStatus[filename];
  return fileInfo?.content || null;
}

/**
 * Write STC file to a workspace
 */
export function writeSTCFile(repository: string, filename: string, content: string): boolean {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved) {
    return false;
  }
  
  // Create workspace directory if autoCreate is enabled and it doesn't exist
  if (!resolved.exists && resolved.workspace.stcFiles.autoCreate) {
    fs.mkdirSync(resolved.workspace.localPath, { recursive: true });
  } else if (!resolved.exists) {
    return false;
  }
  
  const filePath = path.join(resolved.workspace.localPath, filename);
  fs.writeFileSync(filePath, content, 'utf-8');
  return true;
}

/**
 * Export workspace as environment variables for shell scripts
 */
export function workspaceToEnv(repository: string): Record<string, string> | null {
  const resolved = resolveWorkspace(repository);
  
  if (!resolved) {
    return null;
  }
  
  const env: Record<string, string> = {
    STC_WORKSPACE_ID: resolved.workspace.id,
    STC_WORKSPACE_REPO: resolved.workspace.repository,
    STC_WORKSPACE_PATH: resolved.workspace.localPath,
    STC_WORKSPACE_EXISTS: resolved.exists ? 'true' : 'false',
    STC_STCGOAL_ENABLED: resolved.workspace.bots.stcgoal.enabled ? 'true' : 'false',
    STC_STCISSUE_ENABLED: resolved.workspace.bots.stcissue.enabled ? 'true' : 'false',
    STC_STCMASTERY_ENABLED: resolved.workspace.bots.stcmastery.enabled ? 'true' : 'false',
    STC_STCKIN_ENABLED: resolved.workspace.bots.stckin.enabled ? 'true' : 'false',
  };
  
  // Add file paths and existence status
  for (const [filename, info] of Object.entries(resolved.stcFilesStatus)) {
    const key = filename.replace('.md', '').toUpperCase();
    env[`STC_FILE_${key}_PATH`] = info.path;
    env[`STC_FILE_${key}_EXISTS`] = info.exists ? 'true' : 'false';
  }
  
  return env;
}
