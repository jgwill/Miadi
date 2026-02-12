/**
 * Engine Feature Detection
 * Defines capabilities matrix for each engine
 */

import type { Engine } from '../types.js';

export interface EngineFeatures {
  charts: boolean;           // Supports chart operations
  mcp: boolean;              // Supports MCP protocol
  webUI: boolean;            // Supports web UI launcher
  multiChart: boolean;       // Supports multiple concurrent charts
  sessionPersistence: boolean; // Supports session resume
}

export const ENGINE_FEATURES: Record<Engine, EngineFeatures> = {
  claude: {
    charts: true,
    mcp: true,
    webUI: true,
    multiChart: true,
    sessionPersistence: true
  },
  gemini: {
    charts: false,
    mcp: false,
    webUI: false,
    multiChart: false,
    sessionPersistence: true
  },
  copilot: {
    charts: false,
    mcp: false,
    webUI: false,
    multiChart: false,
    sessionPersistence: true
  },
  ollama: {
    charts: false,
    mcp: false,
    webUI: false,
    multiChart: false,
    sessionPersistence: false
  }
} as const;

export function supportsFeature(engine: Engine, feature: keyof EngineFeatures): boolean {
  return ENGINE_FEATURES[engine]?.[feature] ?? false;
}

export function requiresFeature(engine: Engine, feature: keyof EngineFeatures): void {
  if (!supportsFeature(engine, feature)) {
    const featureNames: Record<keyof EngineFeatures, string> = {
      charts: 'Chart operations',
      mcp: 'MCP protocol',
      webUI: 'Web UI launcher',
      multiChart: 'Multi-chart context',
      sessionPersistence: 'Session persistence'
    };

    const supportedEngines = (Object.keys(ENGINE_FEATURES) as Engine[])
      .filter(e => ENGINE_FEATURES[e][feature])
      .join(', ');

    throw new Error(
      `${featureNames[feature]} not available with ${engine} engine.\n` +
      `Supported engines: ${supportedEngines}\n` +
      `Switch engine with: --claude, --gemini, --copilot, or --ollama`
    );
  }
}

export function getEngineCapabilities(engine: Engine): EngineFeatures {
  return ENGINE_FEATURES[engine];
}
