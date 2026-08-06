/**
 * Configuration Management for Miadi-Code
 */

import { existsSync, mkdirSync } from 'fs';
import { writeJsonAtomic, readJsonSafe, preserveCorruptFile } from '@miadi/node-service-kit/json';
import { homedir } from 'os';
import { join, dirname, parse } from 'path';
import { MiadiConfig, Engine } from './types.js';
import { resolveBinaryPath } from './engines/binary-resolver.js';
import { isKnownEngine, ENGINES } from './engines/features.js';
import {
  getMiadiBackendUrl,
  resolveSetting,
  REDIS_REST_URL_ENV,
  REDIS_REST_TOKEN_ENV,
} from './platform.js';

const CONFIG_DIR = join(homedir(), '.config', 'miadi-code');
const CONFIG_PATH = join(CONFIG_DIR, 'config.json');

/**
 * Locate the COAIA chart store for the current workspace.
 *
 * This used to be a hardcoded absolute path into one checkout, so every other
 * clone silently read and wrote another repository's charts. Walk up from cwd
 * to the nearest existing `.coaia/charts.jsonl`, and otherwise name the one
 * belonging to the current directory.
 *
 * Exported for unit testing.
 */
export function _resolveCoaiaMemoryPath(startDir: string = process.cwd()): string {
  const { root } = parse(startDir);
  let dir = startDir;
  while (true) {
    const candidate = join(dir, '.coaia', 'charts.jsonl');
    if (existsSync(candidate)) return candidate;
    if (dir === root) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return join(startDir, '.coaia', 'charts.jsonl');
}

const DEFAULT_CONFIG: MiadiConfig = {
  engine: 'claude',
  model: 'sonnet',
  geminiBinary: resolveBinaryPath('gemini'),
  claudeBinary: resolveBinaryPath('claude'),
  copilotBinary: resolveBinaryPath('copilot'),
  ollamaHost: resolveSetting(['OLLAMA_HOST'], 'http://localhost:11434'),
  yoloMode: false,
  headlessOutputFormat: 'stream-json',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  redisRestUrl: resolveSetting(REDIS_REST_URL_ENV, '') || undefined,
  redisRestToken: resolveSetting(REDIS_REST_TOKEN_ENV, '') || undefined,
  langfusePublicKey: process.env.LANGFUSE_PUBLIC_KEY,
  langfuseSecretKey: process.env.LANGFUSE_SECRET_KEY,
  langfuseHost: process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com',
  miadiBackendUrl: getMiadiBackendUrl(),
  coaiaMemoryPath: process.env.COAIA_MEMORY_PATH || _resolveCoaiaMemoryPath(),
  additionalDirs: [],
};

export function getConfigPath(): string {
  return CONFIG_PATH;
}

/**
 * Merge a saved (possibly stale) config into the freshly-resolved defaults.
 *
 * Binary path fields are treated specially: if the saved value is a bare name
 * (not an absolute path starting with '/'), it came from an old config written
 * before the binary-resolver existed and must not override the freshly-resolved
 * absolute path in defaults.
 *
 * Exported for unit testing.
 */
export function _mergeSavedConfig(defaults: MiadiConfig, saved: Partial<MiadiConfig>): MiadiConfig {
  const merged = { ...defaults, ...saved };

  // Binary path fields: if the saved value is a bare name (not absolute), it came from
  // a stale config written before the binary-resolver existed. Prefer the freshly-resolved
  // default so the runtime never spawns a bare `claude`/`gemini` in PATH-restricted contexts.
  const binaryFields = ['claudeBinary', 'geminiBinary', 'copilotBinary'] as const;
  for (const field of binaryFields) {
    const savedVal = saved[field];
    if (savedVal !== undefined && !savedVal.startsWith('/')) {
      merged[field] = defaults[field];
    }
  }

  // A config file naming an engine the matrix no longer carries used to reach
  // the CLI intact and crash it on a capability lookup. Fall back loudly here,
  // where the reader still has the context to fix it.
  if (!isKnownEngine(merged.engine)) {
    console.warn(
      `⚠️  unknown engine "${merged.engine}" in ${CONFIG_PATH} — using "${defaults.engine}". ` +
      `Known engines: ${ENGINES.join(', ')}`
    );
    merged.engine = defaults.engine;
  }

  return merged;
}

export function loadConfig(): MiadiConfig {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  if (!existsSync(CONFIG_PATH)) {
    saveConfig(DEFAULT_CONFIG);
    return { ...DEFAULT_CONFIG };
  }

  return _mergeSavedConfig(DEFAULT_CONFIG, readSavedConfig().saved);
}

/**
 * Read the saved config, keeping the three outcomes distinct.
 *
 * `loadConfig` used to swallow every failure into the defaults while
 * `saveConfig` parsed the same file UNGUARDED — so a torn config file made
 * `miadi-code config --set-model opus` die on an uncaught SyntaxError, while
 * `chat` carried on pretending the file said nothing. One file, two verdicts.
 *
 * `writable` is false only when the bytes are still on disk and unread.
 */
function readSavedConfig(): { saved: Partial<MiadiConfig>; writable: boolean } {
  const result = readJsonSafe<Partial<MiadiConfig>>(CONFIG_PATH);

  if (result.ok) return { saved: result.data ?? {}, writable: true };
  if (result.missing) return { saved: {}, writable: true };
  if (result.corrupt) {
    const backup = preserveCorruptFile(CONFIG_PATH, result.raw);
    console.warn(
      `⚠️  config at ${CONFIG_PATH} is unparseable — falling back to defaults` +
      (backup ? `; original preserved at ${backup}` : '; the backup could not be written'),
    );
    return { saved: {}, writable: Boolean(backup) };
  }
  console.warn(`⚠️  config unreadable (${result.code}) — leaving ${CONFIG_PATH} untouched`);
  return { saved: {}, writable: false };
}

export function saveConfig(partial: Partial<MiadiConfig>): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  const { saved, writable } = readSavedConfig();
  if (!writable) return;

  writeJsonAtomic(CONFIG_PATH, { ...saved, ...partial });
}

export function getModelForEngine(engine: Engine, configModel?: string): string {
  // If model is explicitly set and matches the engine family, use it
  if (configModel) {
    // Check if the model belongs to the right engine
    const claudeModels = ['sonnet', 'opus', 'haiku', 'claude-'];
    const geminiModels = ['gemini-', 'gemini'];
    const ollamaModels = ['llama', 'mistral', 'codellama', 'deepseek'];
    const copilotModels = [
      'gpt-5', 'gpt-4.1', 'claude-sonnet-4.5', 'claude-haiku-4.5', 
      'claude-opus-4.5', 'claude-sonnet-4', 'gemini-3-pro-preview'
    ];
    
    const isClaudeModel = claudeModels.some(m => configModel.toLowerCase().includes(m.toLowerCase()));
    const isGeminiModel = geminiModels.some(m => configModel.toLowerCase().startsWith(m.toLowerCase()));
    const isOllamaModel = ollamaModels.some(m => configModel.toLowerCase().includes(m.toLowerCase()));
    const isCopilotModel = copilotModels.some(m => configModel.toLowerCase().includes(m.toLowerCase()));
    
    // Only return the configured model if it matches the engine
    if (engine === 'claude' && isClaudeModel) return configModel;
    if (engine === 'gemini' && isGeminiModel) return configModel;
    if (engine === 'ollama' && isOllamaModel) return configModel;
    if (engine === 'copilot' && isCopilotModel) return configModel;
    
    // Model doesn't match engine, fall through to defaults
  }
  
  // Return default model for engine
  switch (engine) {
    case 'gemini':
      return 'gemini-2.5-pro';
    case 'claude':
      return 'sonnet';
    case 'ollama':
      return 'llama3.2';
    case 'copilot':
      return 'claude-sonnet-4.5';
    default:
      return 'sonnet';
  }
}

// Get a cost-effective model for sub-agent tasks
export function getSubAgentModel(taskComplexity: 'simple' | 'medium' | 'complex'): string {
  switch (taskComplexity) {
    case 'simple':
      return 'gpt-5-mini'; // Free
    case 'medium':
      return 'claude-haiku-4.5'; // Economy (0.33x)
    case 'complex':
      return 'claude-sonnet-4.5'; // Standard (1x)
    default:
      return 'gpt-5-mini';
  }
}
