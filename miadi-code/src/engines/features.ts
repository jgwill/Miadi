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

/** Every engine identity the runtime knows, in a stable order. */
export const ENGINES = Object.keys(ENGINE_FEATURES) as Engine[];

/** No capabilities at all — what an unrecognised engine name is worth. */
const NO_FEATURES: EngineFeatures = {
  charts: false,
  mcp: false,
  webUI: false,
  multiChart: false,
  sessionPersistence: false
};

/**
 * Narrow an arbitrary string to a known Engine.
 * Config files and CLI flags are untrusted input: a value that was valid when
 * written can disappear from the matrix, so every entry point re-checks.
 */
export function isKnownEngine(value: unknown): value is Engine {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ENGINE_FEATURES, value);
}

export function supportsFeature(engine: Engine, feature: keyof EngineFeatures): boolean {
  return ENGINE_FEATURES[engine]?.[feature] ?? false;
}

export function requiresFeature(engine: Engine, feature: keyof EngineFeatures): void {
  const featureNames: Record<keyof EngineFeatures, string> = {
    charts: 'Chart operations',
    mcp: 'MCP protocol',
    webUI: 'Web UI launcher',
    multiChart: 'Multi-chart context',
    sessionPersistence: 'Session persistence'
  };

  // An unknown engine is a different failure than a known engine lacking a
  // feature; saying "not available with X" would send the reader hunting for a
  // capability flag that was never the problem.
  if (!isKnownEngine(engine)) {
    throw new Error(
      `Unknown engine "${engine}".\n` +
      `Known engines: ${ENGINES.join(', ')}\n` +
      `Fix with: miadi-code config --set-engine <engine>`
    );
  }

  if (!supportsFeature(engine, feature)) {
    const supportedEngines = ENGINES
      .filter(e => ENGINE_FEATURES[e][feature])
      .join(', ');

    throw new Error(
      `${featureNames[feature]} not available with ${engine} engine.\n` +
      `Supported engines: ${supportedEngines}\n` +
      `Switch engine with: --claude, --gemini, --copilot, or --ollama`
    );
  }
}

/**
 * Capabilities for an engine. Returns the empty set rather than `undefined` for
 * an unrecognised name — callers read `.charts` directly off this and an
 * undefined return crashed the whole chat startup.
 */
export function getEngineCapabilities(engine: Engine): EngineFeatures {
  return ENGINE_FEATURES[engine] ?? NO_FEATURES;
}
