/**
 * Configuration Management for Miadi-Code
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { MiadiConfig, Engine } from './types.js';

const CONFIG_DIR = join(homedir(), '.config', 'miadi-code');
const CONFIG_PATH = join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG: MiadiConfig = {
  engine: 'claude',
  model: 'sonnet',
  geminiBinary: 'gemini',
  claudeBinary: 'claude',
  ollamaHost: 'http://localhost:11434',
  yoloMode: false,
  headlessOutputFormat: 'stream-json',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  langfusePublicKey: process.env.LANGFUSE_PUBLIC_KEY,
  langfuseSecretKey: process.env.LANGFUSE_SECRET_KEY,
  langfuseHost: process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com',
  miadiBackendUrl: process.env.MIADI_BACKEND_URL || 'http://localhost:3335',
  coaiaMemoryPath: process.env.COAIA_MEMORY_PATH || './miadi-memory.jsonl',
};

export function getConfigPath(): string {
  return CONFIG_PATH;
}

export function loadConfig(): MiadiConfig {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  if (!existsSync(CONFIG_PATH)) {
    saveConfig(DEFAULT_CONFIG);
    return { ...DEFAULT_CONFIG };
  }

  try {
    const raw = readFileSync(CONFIG_PATH, 'utf8');
    const saved = JSON.parse(raw) as Partial<MiadiConfig>;
    return { ...DEFAULT_CONFIG, ...saved };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(partial: Partial<MiadiConfig>): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  const current = existsSync(CONFIG_PATH) 
    ? JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) 
    : {};
    
  const merged = { ...current, ...partial };
  writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2));
}

export function getModelForEngine(engine: Engine, configModel?: string): string {
  // If model is explicitly set and matches the engine family, use it
  if (configModel) {
    // Check if the model belongs to the right engine
    const claudeModels = ['sonnet', 'opus', 'haiku', 'claude-'];
    const geminiModels = ['gemini-', 'gemini'];
    const ollamaModels = ['llama', 'mistral', 'codellama', 'deepseek'];
    
    const isClaudeModel = claudeModels.some(m => configModel.toLowerCase().includes(m.toLowerCase()));
    const isGeminiModel = geminiModels.some(m => configModel.toLowerCase().startsWith(m.toLowerCase()));
    const isOllamaModel = ollamaModels.some(m => configModel.toLowerCase().includes(m.toLowerCase()));
    
    // Only return the configured model if it matches the engine
    if (engine === 'claude' && isClaudeModel) return configModel;
    if (engine === 'gemini' && isGeminiModel) return configModel;
    if (engine === 'ollama' && isOllamaModel) return configModel;
    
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
    default:
      return 'sonnet';
  }
}
