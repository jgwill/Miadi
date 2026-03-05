/**
 * Intent Extractor - PDE Layer 1
 * 
 * Parses raw prompts into structured intent objects using NLU techniques.
 * Uses Chain-of-Thought prompting for step-by-step reasoning.
 */

import {
  ExplicitIntent,
  ImplicitIntent,
  ClassifiedIntent,
  IntentExtractionResult,
  IntentType,
} from './pde-types.js';

// Intent classification patterns
const ACTION_VERBS: Record<IntentType, string[]> = {
  CREATION: ['create', 'make', 'build', 'generate', 'write', 'add', 'implement', 'design', 'develop'],
  MODIFICATION: ['update', 'change', 'modify', 'edit', 'fix', 'refactor', 'improve', 'enhance'],
  ANALYSIS: ['analyze', 'investigate', 'understand', 'explore', 'examine', 'review', 'check', 'find'],
  VALIDATION: ['test', 'verify', 'validate', 'ensure', 'confirm', 'assert', 'check'],
  INTEGRATION: ['connect', 'integrate', 'link', 'merge', 'combine', 'sync', 'deploy'],
  COMMUNICATION: ['notify', 'report', 'send', 'share', 'announce', 'document', 'log'],
};

// Implicit intent trigger phrases
const IMPLICIT_TRIGGERS = [
  { pattern: /I assume/i, priority: 'high' as const },
  { pattern: /you will/i, priority: 'medium' as const },
  { pattern: /somehow/i, priority: 'low' as const },
  { pattern: /I expect/i, priority: 'high' as const },
  { pattern: /should be/i, priority: 'medium' as const },
  { pattern: /must have/i, priority: 'high' as const },
  { pattern: /don't forget/i, priority: 'high' as const },
  { pattern: /also/i, priority: 'medium' as const },
  { pattern: /and then/i, priority: 'medium' as const },
  { pattern: /make sure/i, priority: 'high' as const },
];

/**
 * Generate unique ID for intents
 */
function generateIntentId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Classify intent type based on action verb
 */
function classifyAction(action: string): IntentType {
  const lowerAction = action.toLowerCase();
  for (const [type, verbs] of Object.entries(ACTION_VERBS)) {
    if (verbs.some(v => lowerAction.includes(v))) {
      return type as IntentType;
    }
  }
  return 'ANALYSIS'; // Default to analysis for unclear intents
}

/**
 * Extract explicit intents from prompt
 * Identifies action verbs and their targets
 */
export function extractExplicitIntents(prompt: string): ExplicitIntent[] {
  const intents: ExplicitIntent[] = [];
  const sentences = prompt.split(/[.!?]+/).filter(s => s.trim());
  
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    
    // Find action verbs
    for (const [type, verbs] of Object.entries(ACTION_VERBS)) {
      for (const verb of verbs) {
        const regex = new RegExp(`\\b${verb}\\b`, 'i');
        if (regex.test(trimmed)) {
          // Extract target (words after the verb)
          const verbMatch = trimmed.match(new RegExp(`${verb}\\s+(.+)`, 'i'));
          const target = verbMatch ? verbMatch[1].split(/\s+/).slice(0, 5).join(' ') : 'unspecified';
          
          // Extract constraints (parentheses, "with", "using")
          const constraints: string[] = [];
          const withMatch = trimmed.match(/with\s+([^,]+)/i);
          const usingMatch = trimmed.match(/using\s+([^,]+)/i);
          const parenMatch = trimmed.match(/\(([^)]+)\)/);
          
          if (withMatch) constraints.push(withMatch[1].trim());
          if (usingMatch) constraints.push(usingMatch[1].trim());
          if (parenMatch) constraints.push(parenMatch[1].trim());
          
          intents.push({
            id: generateIntentId('exp'),
            action: verb,
            target: target.replace(/[,;:].*$/, '').trim(),
            constraints,
            source: trimmed,
          });
          break; // Only first verb per sentence
        }
      }
    }
  }
  
  return intents;
}

/**
 * Extract implicit intents from prompt
 * Identifies hidden requirements and assumptions
 */
export function extractImplicitIntents(prompt: string): ImplicitIntent[] {
  const intents: ImplicitIntent[] = [];
  
  for (const trigger of IMPLICIT_TRIGGERS) {
    const matches = prompt.match(new RegExp(`${trigger.pattern.source}[^.!?]*`, 'gi'));
    if (matches) {
      for (const match of matches) {
        intents.push({
          id: generateIntentId('imp'),
          intent: match.trim(),
          triggerPhrase: trigger.pattern.source.replace(/[\\^$.*+?()[\]{}|]/g, ''),
          priority: trigger.priority,
          confidence: trigger.priority === 'high' ? 0.9 : trigger.priority === 'medium' ? 0.7 : 0.5,
        });
      }
    }
  }
  
  return intents;
}

/**
 * Classify all extracted intents
 */
export function classifyIntents(
  explicitIntents: ExplicitIntent[],
  implicitIntents: ImplicitIntent[]
): ClassifiedIntent[] {
  const classified: ClassifiedIntent[] = [];
  
  // Classify explicit intents
  for (const intent of explicitIntents) {
    classified.push({
      intentId: intent.id,
      type: classifyAction(intent.action),
      confidence: 0.9, // High confidence for explicit
      explicit: true,
      description: `${intent.action} ${intent.target}`,
    });
  }
  
  // Classify implicit intents (try to infer type)
  for (const intent of implicitIntents) {
    // Try to find action in the implicit intent text
    let type: IntentType = 'VALIDATION'; // Default for implicit
    for (const [t, verbs] of Object.entries(ACTION_VERBS)) {
      if (verbs.some(v => intent.intent.toLowerCase().includes(v))) {
        type = t as IntentType;
        break;
      }
    }
    
    classified.push({
      intentId: intent.id,
      type,
      confidence: intent.confidence,
      explicit: false,
      description: intent.intent,
    });
  }
  
  return classified;
}

/**
 * Full intent extraction pipeline
 */
export function extractIntents(prompt: string): IntentExtractionResult {
  const explicitIntents = extractExplicitIntents(prompt);
  const implicitIntents = extractImplicitIntents(prompt);
  const classifiedIntents = classifyIntents(explicitIntents, implicitIntents);
  
  return {
    explicitIntents,
    implicitIntents,
    classifiedIntents,
    originalPrompt: prompt,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Format intent extraction for display
 */
export function formatIntentExtraction(result: IntentExtractionResult): string {
  const lines: string[] = [];
  
  lines.push('📋 Intent Extraction Results');
  lines.push('═'.repeat(50));
  
  if (result.explicitIntents.length > 0) {
    lines.push('\n🎯 Explicit Intents:');
    for (const intent of result.explicitIntents) {
      lines.push(`  • [${intent.action.toUpperCase()}] ${intent.target}`);
      if (intent.constraints.length > 0) {
        lines.push(`    Constraints: ${intent.constraints.join(', ')}`);
      }
    }
  }
  
  if (result.implicitIntents.length > 0) {
    lines.push('\n🔍 Implicit Intents:');
    for (const intent of result.implicitIntents) {
      const priority = intent.priority === 'high' ? '❗' : intent.priority === 'medium' ? '❕' : '•';
      lines.push(`  ${priority} ${intent.intent}`);
      lines.push(`    Triggered by: "${intent.triggerPhrase}" (${Math.round(intent.confidence * 100)}%)`);
    }
  }
  
  if (result.classifiedIntents.length > 0) {
    lines.push('\n📊 Classifications:');
    for (const intent of result.classifiedIntents) {
      const tag = intent.explicit ? '✓' : '?';
      lines.push(`  ${tag} [${intent.type}] ${intent.description}`);
    }
  }
  
  return lines.join('\n');
}
