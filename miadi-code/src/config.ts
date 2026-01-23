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
  engine: 'gemini',
  model: 'gemini-2.5-pro',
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
  if (configModel) return configModel;
  
  switch (engine) {
    case 'gemini':
      return 'gemini-2.5-pro';
    case 'claude':
      return 'claude-sonnet-4-20250514';
    case 'ollama':
      return 'llama3.2';
    default:
      return 'gemini-2.5-pro';
  }
}
