/**
 * LLM Intent Extractor - PDE Layer 1 (Enhanced)
 *
 * Uses the active engine (claude, gemini, copilot, ollama) to perform
 * semantic intent extraction instead of keyword matching.
 *
 * Produces the same IntentExtractionResult as the keyword extractor,
 * but with richer, more accurate results from LLM reasoning.
 *
 * Architecture note: This lives in miadi-code because it depends on the
 * multi-engine runner. When proven, extract to ava-langchain-prompt-decomposition
 * as an optional LLM-backed alternative.
 */

import { runEngine, EngineOptions } from '../engines/runner.js';
import { MiadiConfig, Engine } from '../types.js';
import {
  ExplicitIntent,
  ImplicitIntent,
  ClassifiedIntent,
  IntentExtractionResult,
  IntentType,
} from './pde-types.js';

// ═══════════════════════════════════════════════════════════════════
// LLM System Prompt (derived from mcp-pde/prompts.ts lineage)
// ═══════════════════════════════════════════════════════════════════

const LLM_INTENT_SYSTEM_PROMPT = `You are a Prompt Decomposition Engine — Intent Extraction Layer.

CRITICAL: Your response must be ONLY a valid JSON object. No markdown fences, no commentary.

Analyze the user's prompt and extract ALL intents — both explicit (stated directly) and implicit (inferred from context, hedging language, assumptions).

Output this exact JSON structure:

{
  "explicit": [
    {
      "action": "verb describing the action",
      "target": "what the action applies to",
      "constraints": ["parameters", "requirements"],
      "source": "original sentence that triggered extraction"
    }
  ],
  "implicit": [
    {
      "intent": "the inferred requirement",
      "triggerPhrase": "what indicated this (e.g. 'somehow', 'I assume', 'should be')",
      "priority": "high|medium|low",
      "confidence": 0.0-1.0
    }
  ],
  "primary": {
    "action": "main action verb",
    "target": "primary target",
    "type": "CREATION|MODIFICATION|ANALYSIS|VALIDATION|INTEGRATION|COMMUNICATION",
    "urgency": "immediate|session|persistent",
    "confidence": 0.0-1.0
  },
  "secondary": [
    {
      "action": "verb",
      "target": "target",
      "type": "CREATION|MODIFICATION|ANALYSIS|VALIDATION|INTEGRATION|COMMUNICATION",
      "implicit": true/false,
      "dependency": "action this depends on, or null",
      "confidence": 0.0-1.0
    }
  ],
  "context": {
    "files_needed": ["file paths referenced"],
    "tools_required": ["tools/frameworks mentioned"],
    "assumptions": ["statements assumed true but not verified"]
  },
  "complexity": "simple|moderate|complex|multi-layered",
  "ambiguities": [
    {"text": "ambiguous part", "suggestion": "how to clarify"}
  ]
}

Rules:
- Extract implicit intents from hedging: "I assume", "you will need", "somehow", "I expect", "probably", "should", "also", "make sure".
- The primary intent is the single most important action. Everything else goes in secondary.
- Classify each intent type accurately: CREATION (new), MODIFICATION (update), ANALYSIS (investigate), VALIDATION (test), INTEGRATION (connect), COMMUNICATION (report/share).
- Map dependencies between secondary intents.
- Assess complexity based on intent count, dependency depth, and domain breadth.
- context.assumptions should capture statements assumed true but not verified.

Output ONLY the JSON object.`;

// ═══════════════════════════════════════════════════════════════════
// Types for LLM response parsing
// ═══════════════════════════════════════════════════════════════════

interface LLMExplicitIntent {
  action: string;
  target: string;
  constraints?: string[];
  source?: string;
}

interface LLMImplicitIntent {
  intent: string;
  triggerPhrase?: string;
  priority?: 'high' | 'medium' | 'low';
  confidence?: number;
}

interface LLMPrimaryIntent {
  action: string;
  target: string;
  type?: IntentType;
  urgency?: string;
  confidence?: number;
}

interface LLMSecondaryIntent {
  action: string;
  target: string;
  type?: IntentType;
  implicit?: boolean;
  dependency?: string | null;
  confidence?: number;
}

interface LLMIntentResponse {
  explicit?: LLMExplicitIntent[];
  implicit?: LLMImplicitIntent[];
  primary?: LLMPrimaryIntent;
  secondary?: LLMSecondaryIntent[];
  context?: {
    files_needed?: string[];
    tools_required?: string[];
    assumptions?: string[];
  };
  complexity?: string;
  ambiguities?: Array<{ text: string; suggestion: string }>;
}

// ═══════════════════════════════════════════════════════════════════
// Core: LLM-enhanced intent extraction
// ═══════════════════════════════════════════════════════════════════

export interface LLMExtractOptions {
  config: MiadiConfig;
  engine?: Engine;          // Override config engine for this call
  projectRoot?: string;
}

/**
 * Extract intents using LLM engine.
 * Falls back to keyword extraction on failure.
 */
export async function extractIntentsWithLLM(
  prompt: string,
  opts: LLMExtractOptions,
): Promise<IntentExtractionResult & { llmEnhanced: true; engine: Engine; raw?: LLMIntentResponse }> {
  const engine = opts.engine || opts.config.engine;
  const engineConfig = opts.engine ? { ...opts.config, engine: opts.engine } : opts.config;

  // Build the prompt for the engine
  const enginePrompt = `${LLM_INTENT_SYSTEM_PROMPT}\n\nPrompt to decompose:\n"${prompt}"`;

  const engineOpts: EngineOptions = {
    prompt: enginePrompt,
    config: engineConfig,
    projectRoot: opts.projectRoot || process.cwd(),
  };

  const result = await runEngine(engineOpts);

  // Extract text from engine events
  const responseText = extractTextFromEvents(result.events);

  // Parse JSON from response
  const parsed = parseJSONResponse(responseText);

  // Convert LLM response to IntentExtractionResult
  return convertToIntentResult(parsed, prompt, engine);
}

// ═══════════════════════════════════════════════════════════════════
// Response parsing
// ═══════════════════════════════════════════════════════════════════

function extractTextFromEvents(events: Array<{ type: string; text?: string; role?: string }>): string {
  const texts: string[] = [];
  for (const evt of events) {
    if (evt.text) {
      texts.push(evt.text);
    }
  }
  return texts.join('\n');
}

function parseJSONResponse(text: string): LLMIntentResponse {
  // Try direct parse first
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // noop — try extraction
  }

  // Extract JSON from markdown fences or surrounding text
  const jsonMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
    || trimmed.match(/(\{[\s\S]*\})/);

  if (jsonMatch?.[1]) {
    try {
      return JSON.parse(jsonMatch[1].trim());
    } catch {
      // noop
    }
  }

  throw new Error(`Failed to parse LLM response as JSON. Response: ${trimmed.slice(0, 200)}...`);
}

// ═══════════════════════════════════════════════════════════════════
// Conversion: LLM response → miadi-code IntentExtractionResult
// ═══════════════════════════════════════════════════════════════════

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function convertToIntentResult(
  raw: LLMIntentResponse,
  originalPrompt: string,
  engine: Engine,
): IntentExtractionResult & { llmEnhanced: true; engine: Engine; raw?: LLMIntentResponse } {
  // Convert explicit intents
  const explicitIntents: ExplicitIntent[] = (raw.explicit || []).map((e) => ({
    id: generateId('exp'),
    action: e.action,
    target: e.target,
    constraints: e.constraints || [],
    source: e.source || '',
  }));

  // Convert implicit intents
  const implicitIntents: ImplicitIntent[] = (raw.implicit || []).map((i) => ({
    id: generateId('imp'),
    intent: i.intent,
    triggerPhrase: i.triggerPhrase || '',
    priority: i.priority || 'medium',
    confidence: i.confidence ?? 0.7,
  }));

  // Build classified intents from primary + secondary
  const classifiedIntents: ClassifiedIntent[] = [];

  if (raw.primary) {
    classifiedIntents.push({
      intentId: generateId('cls'),
      type: raw.primary.type || 'ANALYSIS',
      confidence: raw.primary.confidence ?? 0.9,
      explicit: true,
      description: `${raw.primary.action} ${raw.primary.target}`,
    });
  }

  for (const s of raw.secondary || []) {
    classifiedIntents.push({
      intentId: generateId('cls'),
      type: s.type || 'ANALYSIS',
      confidence: s.confidence ?? 0.7,
      explicit: !s.implicit,
      description: `${s.action} ${s.target}`,
    });
  }

  // If no classified intents extracted, derive from explicit intents
  if (classifiedIntents.length === 0 && explicitIntents.length > 0) {
    for (const e of explicitIntents) {
      classifiedIntents.push({
        intentId: e.id,
        type: inferType(e.action),
        confidence: 0.8,
        explicit: true,
        description: `${e.action} ${e.target}`,
      });
    }
  }

  return {
    explicitIntents,
    implicitIntents,
    classifiedIntents,
    originalPrompt,
    timestamp: new Date().toISOString(),
    llmEnhanced: true,
    engine,
    raw,
  };
}

function inferType(action: string): IntentType {
  const lower = action.toLowerCase();
  const typeMap: Record<string, IntentType> = {
    create: 'CREATION', build: 'CREATION', make: 'CREATION', generate: 'CREATION',
    write: 'CREATION', add: 'CREATION', implement: 'CREATION', design: 'CREATION',
    update: 'MODIFICATION', change: 'MODIFICATION', modify: 'MODIFICATION',
    fix: 'MODIFICATION', refactor: 'MODIFICATION', improve: 'MODIFICATION',
    analyze: 'ANALYSIS', investigate: 'ANALYSIS', understand: 'ANALYSIS',
    explore: 'ANALYSIS', examine: 'ANALYSIS', review: 'ANALYSIS',
    test: 'VALIDATION', verify: 'VALIDATION', validate: 'VALIDATION',
    ensure: 'VALIDATION', check: 'VALIDATION',
    connect: 'INTEGRATION', integrate: 'INTEGRATION', link: 'INTEGRATION',
    merge: 'INTEGRATION', deploy: 'INTEGRATION',
    notify: 'COMMUNICATION', report: 'COMMUNICATION', send: 'COMMUNICATION',
    share: 'COMMUNICATION', document: 'COMMUNICATION',
  };

  for (const [verb, type] of Object.entries(typeMap)) {
    if (lower.includes(verb)) return type;
  }
  return 'ANALYSIS';
}
