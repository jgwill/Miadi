/**
 * Prompt Intelligence Layer for Miadi-Code
 * Validation, Decomposition, and Semantic Routing
 * 
 * Implements structural understanding of prompts before execution
 */

import chalk from 'chalk';
import { PerspectiveType, GLYPHS, AGENT_NAMES } from '../types.js';

// ═══════════════════════════════════════════════════════════════════
// Data Structures
// ═══════════════════════════════════════════════════════════════════

export interface PromptValidation {
  valid: boolean;
  confidence: number;
  issues: ValidationIssue[];
  suggestions: string[];
  tokenEstimate: number;
  constraints: PromptConstraint[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface PromptConstraint {
  type: 'tone' | 'length' | 'audience' | 'format' | 'depth' | 'style';
  value: string;
  valid: boolean;
  conflict?: string;
}

export interface PromptPhase {
  index: number;
  description: string;
  type: PhaseType;
  confidence: number;
  dependencies: number[];
  suggestedPerspective: PerspectiveType;
}

export type PhaseType = 'analysis' | 'ideation' | 'transformation' | 'validation' | 'generation' | 'explanation';

export interface PromptDecomposition {
  originalPrompt: string;
  phaseCount: number;
  phases: PromptPhase[];
  threadingRequired: boolean;
  complexity: 'simple' | 'moderate' | 'complex';
}

export interface RoutingDecision {
  phases: {
    index: number;
    perspectiveType: PerspectiveType;
    reasoning: string;
  }[];
  primaryPerspective: PerspectiveType;
  coherenceScore: number;
}

export interface PromptAnalysis {
  validation: PromptValidation;
  decomposition: PromptDecomposition;
  routing: RoutingDecision;
}

// ═══════════════════════════════════════════════════════════════════
// Phase Type Detection Patterns
// ═══════════════════════════════════════════════════════════════════

const PHASE_PATTERNS: { type: PhaseType; patterns: RegExp[]; perspectiveType: PerspectiveType }[] = [
  {
    type: 'analysis',
    patterns: [
      /\b(analyze|analyse|examine|inspect|review|audit|assess|evaluate|investigate|study)\b/i,
      /\b(find|identify|detect|discover|locate|extract)\b/i,
      /\b(understand|comprehend|interpret)\b/i,
    ],
    perspectiveType: 'engineer',
  },
  {
    type: 'ideation',
    patterns: [
      /\b(suggest|recommend|propose|brainstorm|ideate|imagine)\b/i,
      /\b(creative|innovate|invent|design)\b/i,
      /\b(improve|enhance|optimize|refine)\b/i,
    ],
    perspectiveType: 'story_engine',
  },
  {
    type: 'transformation',
    patterns: [
      /\b(convert|transform|format|reformat|restructure|refactor)\b/i,
      /\b(change|modify|update|edit|revise)\b/i,
      /\b(translate|migrate|port)\b/i,
    ],
    perspectiveType: 'engineer',
  },
  {
    type: 'validation',
    patterns: [
      /\b(validate|verify|check|test|confirm|ensure)\b/i,
      /\b(lint|audit|review)\b/i,
    ],
    perspectiveType: 'engineer',
  },
  {
    type: 'generation',
    patterns: [
      /\b(create|generate|write|build|make|produce|implement)\b/i,
      /\b(code|script|function|class|module)\b/i,
    ],
    perspectiveType: 'engineer',
  },
  {
    type: 'explanation',
    patterns: [
      /\b(explain|describe|clarify|elaborate|teach|demonstrate)\b/i,
      /\b(what is|how does|why does|tell me about)\b/i,
      /\b(summarize|summary|overview)\b/i,
    ],
    perspectiveType: 'story_engine',
  },
];

// Logical connectors for phase boundaries
const PHASE_CONNECTORS = [
  /\s+and\s+(?:then\s+)?/gi,
  /\s+then\s+/gi,
  /\s+after\s+that\s*/gi,
  /\s*,\s+(?:then\s+)?/g,
  /\s+finally\s+/gi,
  /\s+next\s+/gi,
  /\s+also\s+/gi,
];

// ═══════════════════════════════════════════════════════════════════
// Validation Layer
// ═══════════════════════════════════════════════════════════════════

export function validatePrompt(
  prompt: string,
  constraints: string[] = []
): PromptValidation {
  const issues: ValidationIssue[] = [];
  const suggestions: string[] = [];
  const parsedConstraints: PromptConstraint[] = [];
  
  // Estimate tokens (~4 chars per token)
  const tokenEstimate = Math.ceil(prompt.length / 4);
  
  // Check for vague prompts
  if (prompt.split(/\s+/).length < 3) {
    issues.push({
      severity: 'warning',
      code: 'VAGUE_PROMPT',
      message: 'Prompt is very short. Consider adding more context.',
    });
    suggestions.push('Specify: purpose, constraints, or expected output format');
  }
  
  // Check for ultra-vague patterns
  const vaguePatterns = [
    /^(do|make|create|write|generate)\s+(something|it|this|code|stuff)$/i,
    /^(help|fix|improve)\s*(it|this|me)?$/i,
  ];
  
  for (const pattern of vaguePatterns) {
    if (pattern.test(prompt.trim())) {
      issues.push({
        severity: 'error',
        code: 'TOO_VAGUE',
        message: 'Prompt lacks specific intent. What exactly do you want?',
      });
    }
  }
  
  // Check for conflicting instructions
  if (/\bdon't\b.*\bbut\b.*\bdo\b/i.test(prompt) || /\bdo\b.*\bbut\b.*\bdon't\b/i.test(prompt)) {
    issues.push({
      severity: 'warning',
      code: 'CONFLICTING_INSTRUCTIONS',
      message: 'Prompt may contain conflicting instructions.',
    });
  }
  
  // Parse and validate constraints
  for (const constraint of constraints) {
    const [type, value] = constraint.split(':');
    const constraintType = type as PromptConstraint['type'];
    
    if (['tone', 'length', 'audience', 'format', 'depth', 'style'].includes(constraintType)) {
      parsedConstraints.push({
        type: constraintType,
        value,
        valid: true,
      });
    } else {
      issues.push({
        severity: 'warning',
        code: 'UNKNOWN_CONSTRAINT',
        message: `Unknown constraint type: ${type}`,
      });
    }
  }
  
  // Check for constraint conflicts
  const toneConstraint = parsedConstraints.find(c => c.type === 'tone');
  const audienceConstraint = parsedConstraints.find(c => c.type === 'audience');
  
  if (toneConstraint?.value === 'technical' && 
      audienceConstraint?.value?.includes('beginner')) {
    issues.push({
      severity: 'warning',
      code: 'CONSTRAINT_TENSION',
      message: 'Technical tone may conflict with beginner audience.',
    });
    suggestions.push('Consider using tone:accessible for beginner audiences');
  }
  
  // Check token feasibility for length constraints
  const lengthConstraint = parsedConstraints.find(c => c.type === 'length');
  if (lengthConstraint) {
    const wordMatch = lengthConstraint.value.match(/(\d+)[\s-]?word/i);
    if (wordMatch) {
      const targetWords = parseInt(wordMatch[1], 10);
      if (targetWords < 10) {
        issues.push({
          severity: 'warning',
          code: 'VERY_SHORT_LENGTH',
          message: `${targetWords} words may be too constraining for a quality response.`,
        });
      }
    }
  }
  
  // Calculate validity
  const hasErrors = issues.some(i => i.severity === 'error');
  const confidence = hasErrors ? 0.3 : 
                    issues.length > 2 ? 0.6 : 
                    issues.length > 0 ? 0.8 : 0.95;
  
  return {
    valid: !hasErrors,
    confidence,
    issues,
    suggestions,
    tokenEstimate,
    constraints: parsedConstraints,
  };
}

// ═══════════════════════════════════════════════════════════════════
// Decomposition Layer
// ═══════════════════════════════════════════════════════════════════

export function decomposePrompt(prompt: string): PromptDecomposition {
  // Split on logical connectors
  let segments = [prompt];
  
  for (const connector of PHASE_CONNECTORS) {
    const newSegments: string[] = [];
    for (const segment of segments) {
      const parts = segment.split(connector).map(s => s.trim()).filter(s => s.length > 0);
      newSegments.push(...parts);
    }
    segments = newSegments;
  }
  
  // Deduplicate and filter tiny segments
  segments = [...new Set(segments)].filter(s => s.split(/\s+/).length >= 2);
  
  // If no decomposition, treat as single phase
  if (segments.length <= 1) {
    const phaseType = detectPhaseType(prompt);
    return {
      originalPrompt: prompt,
      phaseCount: 1,
      phases: [{
        index: 0,
        description: prompt,
        type: phaseType.type,
        confidence: phaseType.confidence,
        dependencies: [],
        suggestedPerspective: phaseType.perspectiveType,
      }],
      threadingRequired: false,
      complexity: 'simple',
    };
  }
  
  // Build phases
  const phases: PromptPhase[] = segments.map((segment, index) => {
    const phaseType = detectPhaseType(segment);
    return {
      index,
      description: segment,
      type: phaseType.type,
      confidence: phaseType.confidence,
      dependencies: index > 0 ? [index - 1] : [], // Sequential dependency by default
      suggestedPerspective: phaseType.perspectiveType,
    };
  });
  
  // Determine threading requirement
  const hasSequentialDependency = phases.some(p => p.dependencies.length > 0);
  
  // Determine complexity
  const complexity = phases.length <= 2 ? 'moderate' : 'complex';
  
  return {
    originalPrompt: prompt,
    phaseCount: phases.length,
    phases,
    threadingRequired: hasSequentialDependency,
    complexity,
  };
}

function detectPhaseType(text: string): { type: PhaseType; confidence: number; perspectiveType: PerspectiveType } {
  let bestMatch: { type: PhaseType; confidence: number; perspectiveType: PerspectiveType } = {
    type: 'generation',
    confidence: 0.5,
    perspectiveType: 'engineer',
  };
  
  for (const { type, patterns, perspectiveType } of PHASE_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        // Higher confidence if multiple patterns match
        const matchCount = patterns.filter(p => p.test(text)).length;
        const confidence = Math.min(0.95, 0.7 + (matchCount * 0.1));
        
        if (confidence > bestMatch.confidence) {
          bestMatch = { type, confidence, perspectiveType };
        }
      }
    }
  }
  
  return bestMatch;
}

// ═══════════════════════════════════════════════════════════════════
// Routing Layer
// ═══════════════════════════════════════════════════════════════════

export function routePhases(decomposition: PromptDecomposition): RoutingDecision {
  const routedPhases = decomposition.phases.map(phase => ({
    index: phase.index,
    perspectiveType: phase.suggestedPerspective,
    reasoning: getRoutingReasoning(phase),
  }));
  
  // Determine primary perspective (most phases)
  const perspectiveCounts: Record<PerspectiveType, number> = {
    engineer: 0,
    ceremony: 0,
    story_engine: 0,
  };
  
  for (const phase of routedPhases) {
    perspectiveCounts[phase.perspectiveType]++;
  }
  
  const primaryPerspective = (Object.entries(perspectiveCounts) as [PerspectiveType, number][])
    .sort((a, b) => b[1] - a[1])[0][0];
  
  // Calculate coherence (how aligned are the phases)
  const primaryCount = perspectiveCounts[primaryPerspective];
  const coherenceScore = primaryCount / decomposition.phaseCount;
  
  return {
    phases: routedPhases,
    primaryPerspective,
    coherenceScore,
  };
}

function getRoutingReasoning(phase: PromptPhase): string {
  const agent = AGENT_NAMES[phase.suggestedPerspective];
  
  switch (phase.type) {
    case 'analysis':
      return `${agent} excels at structural analysis and pattern detection`;
    case 'ideation':
      return `${agent} provides creative suggestions and narrative-driven ideas`;
    case 'transformation':
      return `${agent} handles precise transformations with structural integrity`;
    case 'validation':
      return `${agent} ensures correctness through systematic checking`;
    case 'generation':
      return `${agent} produces well-structured code and artifacts`;
    case 'explanation':
      return `${agent} crafts clear, contextual explanations`;
    default:
      return `Routed based on intent detection`;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Full Analysis Pipeline
// ═══════════════════════════════════════════════════════════════════

export function analyzePrompt(
  prompt: string,
  constraints: string[] = []
): PromptAnalysis {
  const validation = validatePrompt(prompt, constraints);
  const decomposition = decomposePrompt(prompt);
  const routing = routePhases(decomposition);
  
  return {
    validation,
    decomposition,
    routing,
  };
}

// ═══════════════════════════════════════════════════════════════════
// Formatting for Display
// ═══════════════════════════════════════════════════════════════════

export function formatValidation(validation: PromptValidation): string {
  const lines: string[] = [
    chalk.bold.cyan('━━━ Prompt Validation ━━━'),
    '',
  ];
  
  // Status
  if (validation.valid) {
    lines.push(chalk.green(`${GLYPHS.success} Valid (confidence: ${(validation.confidence * 100).toFixed(0)}%)`));
  } else {
    lines.push(chalk.red(`${GLYPHS.error} Invalid (confidence: ${(validation.confidence * 100).toFixed(0)}%)`));
  }
  
  lines.push(chalk.dim(`Token estimate: ~${validation.tokenEstimate}`));
  lines.push('');
  
  // Issues
  if (validation.issues.length > 0) {
    lines.push(chalk.dim('Issues:'));
    for (const issue of validation.issues) {
      const icon = issue.severity === 'error' ? GLYPHS.error :
                   issue.severity === 'warning' ? GLYPHS.warning : GLYPHS.info;
      const color = issue.severity === 'error' ? chalk.red :
                    issue.severity === 'warning' ? chalk.yellow : chalk.blue;
      lines.push(color(`  ${icon} ${issue.message}`));
    }
    lines.push('');
  }
  
  // Suggestions
  if (validation.suggestions.length > 0) {
    lines.push(chalk.dim('Suggestions:'));
    for (const suggestion of validation.suggestions) {
      lines.push(chalk.cyan(`  → ${suggestion}`));
    }
    lines.push('');
  }
  
  // Constraints
  if (validation.constraints.length > 0) {
    lines.push(chalk.dim('Constraints:'));
    for (const constraint of validation.constraints) {
      const icon = constraint.valid ? GLYPHS.success : GLYPHS.warning;
      lines.push(chalk.dim(`  ${icon} ${constraint.type}: ${constraint.value}`));
    }
  }
  
  return lines.join('\n');
}

export function formatDecomposition(decomposition: PromptDecomposition): string {
  const lines: string[] = [
    chalk.bold.yellow('━━━ Prompt Decomposition ━━━'),
    '',
    chalk.dim(`Complexity: ${decomposition.complexity}`),
    chalk.dim(`Phases: ${decomposition.phaseCount}`),
    chalk.dim(`Threading: ${decomposition.threadingRequired ? 'required' : 'not needed'}`),
    '',
  ];
  
  for (const phase of decomposition.phases) {
    const perspectiveGlyph = phase.suggestedPerspective === 'engineer' ? GLYPHS.engineer :
                          phase.suggestedPerspective === 'ceremony' ? GLYPHS.ceremony :
                          GLYPHS.storyEngine;
    const agent = AGENT_NAMES[phase.suggestedPerspective];
    
    lines.push(chalk.bold(`Phase ${phase.index + 1}: ${phase.type}`));
    lines.push(chalk.white(`  "${phase.description}"`));
    lines.push(chalk.dim(`  ${perspectiveGlyph} Route to: ${agent} (${(phase.confidence * 100).toFixed(0)}% confidence)`));
    
    if (phase.dependencies.length > 0) {
      lines.push(chalk.dim(`  ↳ Depends on: Phase ${phase.dependencies.map(d => d + 1).join(', ')}`));
    }
    lines.push('');
  }
  
  return lines.join('\n');
}

export function formatRouting(routing: RoutingDecision): string {
  const primaryGlyph = routing.primaryPerspective === 'engineer' ? GLYPHS.engineer :
                       routing.primaryPerspective === 'ceremony' ? GLYPHS.ceremony :
                       GLYPHS.storyEngine;
  const primaryAgent = AGENT_NAMES[routing.primaryPerspective];
  
  const lines: string[] = [
    chalk.bold.magenta('━━━ Routing Decision ━━━'),
    '',
    `${primaryGlyph} ${chalk.bold('Primary Perspective:')} ${primaryAgent}`,
    chalk.dim(`Coherence: ${(routing.coherenceScore * 100).toFixed(0)}%`),
    '',
  ];
  
  for (const phase of routing.phases) {
    const glyph = phase.perspectiveType === 'engineer' ? GLYPHS.engineer :
                  phase.perspectiveType === 'ceremony' ? GLYPHS.ceremony :
                  GLYPHS.storyEngine;
    const agent = AGENT_NAMES[phase.perspectiveType];
    
    lines.push(`${glyph} Phase ${phase.index + 1} → ${agent}`);
    lines.push(chalk.dim(`   ${phase.reasoning}`));
  }
  
  return lines.join('\n');
}

export function formatFullAnalysis(analysis: PromptAnalysis): string {
  return [
    formatValidation(analysis.validation),
    '',
    formatDecomposition(analysis.decomposition),
    '',
    formatRouting(analysis.routing),
  ].join('\n');
}
