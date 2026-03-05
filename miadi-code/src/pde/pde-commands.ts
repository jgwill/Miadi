/**
 * PDE Commands - CLI command handlers for Prompt Decomposition Engine
 */

import chalk from 'chalk';
import {
  decomposePrompt,
  decomposePromptWithLLM,
  formatDecomposition,
  quickDecompose,
  isComplexPrompt,
  exportDecompositionJSON,
  exportWorkflow,
} from './decomposer.js';
import { DEFAULT_PDE_CONFIG } from './pde-types.js';
import { formatIntentExtraction, extractIntents } from './intent-extractor.js';
import { buildDependencyGraph, formatDependencyGraph } from './dependency-analyzer.js';
import { mapIntentsToWheel, formatWheelAssignments, getCeremonyRequirements } from './medicine-wheel-mapper.js';
import { loadConfig } from '../config.js';
import type { Engine } from '../types.js';

// Store last decomposition for reference
let lastDecomposition: ReturnType<typeof decomposePrompt> | null = null;

/**
 * Handle /pde commands
 */
export async function handlePDECommand(
  args: string,
  projectRoot: string
): Promise<string> {
  const parts = args.trim().split(/\s+/);
  const subCommand = parts[0]?.toLowerCase() || 'help';
  const restArgs = parts.slice(1).join(' ');

  switch (subCommand) {
    case 'decompose':
    case 'd':
      // Check for --llm or --engine flags
      if (restArgs.includes('--llm') || restArgs.includes('--engine')) {
        return await llmDecompose(restArgs, projectRoot);
      }
      return handleDecompose(restArgs);

    case 'llm':
      return await llmDecompose(restArgs, projectRoot);

    case 'quick':
    case 'q':
      return handleQuickDecompose(restArgs);
      
    case 'intents':
    case 'i':
      return handleIntentsOnly(restArgs);
      
    case 'deps':
    case 'dependencies':
      return handleDependenciesOnly(restArgs);
      
    case 'wheel':
    case 'w':
      return handleWheelOnly(restArgs);
      
    case 'workflow':
      return handleWorkflowOnly(restArgs);
      
    case 'plan':
    case 'p':
      return handlePlanOnly(restArgs);
      
    case 'export':
    case 'e':
      return handleExport(restArgs);
      
    case 'check':
    case 'c':
      return handleComplexityCheck(restArgs);
      
    case 'ceremony':
      return handleCeremonyInfo(restArgs);
      
    case 'last':
    case 'l':
      return handleLastDecomposition();
      
    case 'help':
    case 'h':
    case '?':
    default:
      return getPDEHelp();
  }
}

/**
 * LLM-enhanced decomposition using active engine
 */
async function llmDecompose(rawArgs: string, projectRoot: string): Promise<string> {
  // Parse --engine flag
  const engineMatch = rawArgs.match(/--engine\s+(\w+)/);
  const engine = (engineMatch?.[1] as Engine) || undefined;

  // Strip flags from prompt
  const prompt = rawArgs
    .replace(/--llm/g, '')
    .replace(/--engine\s+\w+/g, '')
    .trim();

  if (!prompt) {
    return chalk.yellow('Usage: /pde llm "your prompt"\n       /pde decompose --llm "your prompt"\n       /pde decompose --engine copilot "your prompt"');
  }

  const config = loadConfig();

  try {
    const result = await decomposePromptWithLLM(
      prompt,
      { config, engine, projectRoot },
    );
    lastDecomposition = result;

    const engineLabel = result.engine || config.engine;
    const header = chalk.cyan(`⚡ LLM-Enhanced Decomposition (engine: ${engineLabel})\n`);
    return header + formatDecomposition(result);
  } catch (error) {
    // Fallback info
    const fallbackNote = chalk.yellow('\n⚠ LLM extraction failed, falling back to keyword mode\n');
    try {
      lastDecomposition = decomposePrompt(prompt);
      return fallbackNote + formatDecomposition(lastDecomposition);
    } catch (fbErr) {
      return chalk.red(`Decomposition error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

/**
 * Full decomposition
 */
function handleDecompose(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde decompose "your complex prompt here"');
  }
  
  try {
    lastDecomposition = decomposePrompt(prompt);
    return formatDecomposition(lastDecomposition);
  } catch (error) {
    return chalk.red(`Decomposition error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Quick decomposition (summary only)
 */
function handleQuickDecompose(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde quick "your prompt"');
  }
  
  try {
    lastDecomposition = decomposePrompt(prompt);
    return quickDecompose(prompt);
  } catch (error) {
    return chalk.red(`Decomposition error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Show only intents
 */
function handleIntentsOnly(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde intents "your prompt"');
  }
  
  try {
    const intents = extractIntents(prompt);
    return formatIntentExtraction(intents);
  } catch (error) {
    return chalk.red(`Intent extraction error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Show only dependencies
 */
function handleDependenciesOnly(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde deps "your prompt"');
  }
  
  try {
    const intents = extractIntents(prompt);
    const graph = buildDependencyGraph(intents.classifiedIntents);
    return formatDependencyGraph(graph);
  } catch (error) {
    return chalk.red(`Dependency analysis error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Show only Medicine Wheel mapping
 */
function handleWheelOnly(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde wheel "your prompt"');
  }
  
  try {
    const intents = extractIntents(prompt);
    const assignments = mapIntentsToWheel(intents.classifiedIntents);
    return formatWheelAssignments(assignments);
  } catch (error) {
    return chalk.red(`Wheel mapping error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Show only workflow
 */
function handleWorkflowOnly(prompt: string): string {
  if (!prompt) {
    if (lastDecomposition) {
      return exportWorkflow(lastDecomposition, 'markdown');
    }
    return chalk.yellow('Usage: /pde workflow "your prompt"');
  }
  
  try {
    const result = decomposePrompt(prompt);
    lastDecomposition = result;
    return formatDecomposition(result, { showWorkflow: true });
  } catch (error) {
    return chalk.red(`Workflow generation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Show only execution plan
 */
function handlePlanOnly(prompt: string): string {
  if (!prompt) {
    if (lastDecomposition) {
      return formatDecomposition(lastDecomposition, { showPlan: true });
    }
    return chalk.yellow('Usage: /pde plan "your prompt"');
  }
  
  try {
    const result = decomposePrompt(prompt);
    lastDecomposition = result;
    return formatDecomposition(result, { showPlan: true });
  } catch (error) {
    return chalk.red(`Execution planning error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Export last decomposition
 */
function handleExport(format: string): string {
  if (!lastDecomposition) {
    return chalk.yellow('No decomposition to export. Run /pde decompose first.');
  }
  
  const fmt = format.toLowerCase() || 'json';
  
  switch (fmt) {
    case 'json':
      return exportDecompositionJSON(lastDecomposition);
    case 'yaml':
      return exportWorkflow(lastDecomposition, 'yaml');
    case 'markdown':
    case 'md':
      return exportWorkflow(lastDecomposition, 'markdown');
    default:
      return chalk.yellow(`Unknown format: ${fmt}. Use: json, yaml, or markdown`);
  }
}

/**
 * Check if prompt is complex
 */
function handleComplexityCheck(prompt: string): string {
  if (!prompt) {
    return chalk.yellow('Usage: /pde check "your prompt"');
  }
  
  const isComplex = isComplexPrompt(prompt);
  const wordCount = prompt.split(/\s+/).length;
  
  const lines: string[] = [];
  lines.push('📊 Complexity Analysis');
  lines.push('─'.repeat(40));
  lines.push(`Word count: ${wordCount}`);
  lines.push(`Threshold: ${DEFAULT_PDE_CONFIG.complexityThreshold}`);
  lines.push(`Is complex: ${isComplex ? '✓ Yes - decomposition recommended' : '✗ No - simple prompt'}`);
  
  if (isComplex) {
    lines.push('');
    lines.push(chalk.cyan('Tip: Run /pde decompose to break this down'));
  }
  
  return lines.join('\n');
}

/**
 * Show ceremony information
 */
function handleCeremonyInfo(ceremony: string): string {
  const ceremonies = ['vision_inquiry', 'wave_counting', 'talking_circles', 'elder_council'];
  
  if (!ceremony || ceremony === 'all') {
    const lines: string[] = [];
    lines.push('🧭 Ceremony Types (Medicine Wheel)');
    lines.push('═'.repeat(50));
    
    const info = [
      { dir: 'EAST', ceremony: 'vision_inquiry', glyph: '🌅', desc: 'Vision/inquiry - asking questions, exploring' },
      { dir: 'SOUTH', ceremony: 'wave_counting', glyph: '🌱', desc: 'Growth/learning - data gathering, building' },
      { dir: 'WEST', ceremony: 'talking_circles', glyph: '🌊', desc: 'Integration - validation, reflection' },
      { dir: 'NORTH', ceremony: 'elder_council', glyph: '❄️', desc: 'Wisdom/action - completion, deployment' },
    ];
    
    for (const item of info) {
      lines.push(`\n${item.glyph} ${item.dir} - ${item.ceremony}`);
      lines.push(`   ${item.desc}`);
      lines.push(`   Requirements:`);
      lines.push(`   • ${getCeremonyRequirements(item.ceremony as any)}`);
    }
    
    return lines.join('\n');
  }
  
  const ceremonyLower = ceremony.toLowerCase();
  if (ceremonies.includes(ceremonyLower)) {
    return `🧭 ${ceremonyLower}\n\nRequirements:\n  • ${getCeremonyRequirements(ceremonyLower as any)}`;
  }
  
  return chalk.yellow(`Unknown ceremony: ${ceremony}. Use: ${ceremonies.join(', ')}`);
}

/**
 * Show last decomposition
 */
function handleLastDecomposition(): string {
  if (!lastDecomposition) {
    return chalk.yellow('No previous decomposition. Run /pde decompose first.');
  }
  
  return formatDecomposition(lastDecomposition);
}

/**
 * PDE help text
 */
function getPDEHelp(): string {
  return `
🔍 Prompt Decomposition Engine (PDE)
═══════════════════════════════════════════════════

Decompose complex prompts into actionable workflows.

COMMANDS:
  /pde decompose "prompt"  Full 5-layer decomposition (keyword)
  /pde llm "prompt"        LLM-enhanced decomposition (active engine)
  /pde decompose --llm "p" Same as /pde llm
  /pde decompose --engine copilot "p"  Use specific engine
  /pde quick "prompt"      Quick summary view
  /pde intents "prompt"    Layer 1: Intent extraction only
  /pde deps "prompt"       Layer 2: Dependency graph only
  /pde wheel "prompt"      Layer 3: Medicine Wheel mapping
  /pde workflow "prompt"   Layer 4: Workflow template
  /pde plan "prompt"       Layer 5: Execution plan
  /pde check "prompt"      Check if prompt is complex
  /pde ceremony [type]     Show ceremony requirements
  /pde export [format]     Export last result (json|yaml|md)
  /pde last                Show last decomposition

LAYERS:
  1. Intent Extraction     Parse explicit/implicit intents
  2. Dependency Analysis   Build execution order graph
  3. Medicine Wheel        Map to ceremonial directions
  4. Workflow Generation   Create stage/task structure
  5. Execution Planning    Generate checkpointed plan

EXAMPLES:
  /pde decompose "Create auth system with JWT, add tests, then deploy"
  /pde quick "Analyze codebase and refactor the API"
  /pde check "Build a new feature"
  /pde ceremony vision_inquiry
`.trim();
}
