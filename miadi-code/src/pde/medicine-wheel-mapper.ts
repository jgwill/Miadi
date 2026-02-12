/**
 * Medicine Wheel Mapper - PDE Layer 3
 * 
 * Maps intents to Etuaptmumk (Two-Eyed Seeing) epistemological framework
 * for ceremony-aware processing using the Four Directions.
 */

import {
  ClassifiedIntent,
  IntentType,
  MedicineWheelDirection,
  CeremonyType,
  MedicineWheelAssignment,
  DIRECTION_MEANINGS,
  DIRECTION_TO_CEREMONY,
} from './pde-types.js';

// Mapping of intent types to primary directions
const TYPE_TO_DIRECTION: Record<IntentType, MedicineWheelDirection> = {
  ANALYSIS: 'EAST',      // Vision/inquiry - exploratory
  CREATION: 'SOUTH',     // Growth/learning - building skills
  VALIDATION: 'WEST',    // Integration - testing, reflection
  MODIFICATION: 'WEST',  // Integration - refinement
  INTEGRATION: 'NORTH',  // Wisdom/action - deployment
  COMMUNICATION: 'NORTH',// Wisdom/action - completion
};

// Secondary direction affinities
const SECONDARY_AFFINITIES: Record<MedicineWheelDirection, MedicineWheelDirection> = {
  EAST: 'SOUTH',   // Vision leads to growth
  SOUTH: 'WEST',   // Growth leads to integration
  WEST: 'NORTH',   // Integration leads to action
  NORTH: 'EAST',   // Action leads back to new vision
};

// Ceremony descriptions for display
const CEREMONY_DESCRIPTIONS: Record<CeremonyType, string> = {
  vision_inquiry: 'Opening to new understanding, asking questions, exploring possibilities',
  wave_counting: 'Gathering data, building patterns, accumulating knowledge through observation',
  talking_circles: 'Reflecting together, validating insights, integrating perspectives',
  elder_council: 'Final wisdom, decisive action, completing the cycle with authority',
};

/**
 * Get direction based on intent characteristics
 */
function getDirection(intent: ClassifiedIntent): MedicineWheelDirection {
  // Use type-based mapping as primary
  return TYPE_TO_DIRECTION[intent.type] || 'EAST';
}

/**
 * Determine if intent needs secondary direction
 */
function needsSecondaryDirection(intent: ClassifiedIntent): boolean {
  // Complex intents that span multiple phases
  const complexTypes: IntentType[] = ['INTEGRATION', 'CREATION'];
  return complexTypes.includes(intent.type) || intent.confidence < 0.8;
}

/**
 * Generate rationale for direction assignment
 */
function generateRationale(
  intent: ClassifiedIntent,
  direction: MedicineWheelDirection
): string {
  const typeReason = `${intent.type} intent maps to ${direction}`;
  const meaningContext = DIRECTION_MEANINGS[direction].split(' - ')[1];
  
  if (intent.explicit) {
    return `Explicit ${typeReason}. Focus: ${meaningContext}`;
  } else {
    return `Implicit ${typeReason} (${Math.round(intent.confidence * 100)}% confidence). Focus: ${meaningContext}`;
  }
}

/**
 * Map a single intent to Medicine Wheel direction
 */
export function mapIntentToWheel(intent: ClassifiedIntent): MedicineWheelAssignment {
  const primaryDirection = getDirection(intent);
  const ceremony = DIRECTION_TO_CEREMONY[primaryDirection];
  
  let secondaryDirection: MedicineWheelDirection | undefined;
  if (needsSecondaryDirection(intent)) {
    secondaryDirection = SECONDARY_AFFINITIES[primaryDirection];
  }
  
  return {
    intentId: intent.intentId,
    primaryDirection,
    secondaryDirection,
    ceremony,
    rationale: generateRationale(intent, primaryDirection),
  };
}

/**
 * Map all intents to Medicine Wheel assignments
 */
export function mapIntentsToWheel(intents: ClassifiedIntent[]): MedicineWheelAssignment[] {
  return intents.map(mapIntentToWheel);
}

/**
 * Get ceremony requirements for workflow adaptation
 */
export function getCeremonyRequirements(ceremony: CeremonyType): string {
  const requirements: Record<CeremonyType, string[]> = {
    vision_inquiry: [
      'Open with inquiry questions',
      'Allow exploratory divergence',
      'Gather multiple perspectives before narrowing',
      'Document emergent insights',
    ],
    wave_counting: [
      'Establish observation patterns',
      'Track incremental progress',
      'Build from simple to complex',
      'Validate each wave before proceeding',
    ],
    talking_circles: [
      'Invite reflection on results',
      'Validate against original intent',
      'Identify integration points',
      'Allow iterative refinement',
    ],
    elder_council: [
      'Require explicit authorization before action',
      'Document final decisions',
      'Ensure completion criteria are met',
      'Close the cycle with acknowledgment',
    ],
  };
  
  return requirements[ceremony].join('\n  • ');
}

/**
 * Format Medicine Wheel assignments for display
 */
export function formatWheelAssignments(assignments: MedicineWheelAssignment[]): string {
  const lines: string[] = [];
  
  lines.push('🧭 Medicine Wheel Assignments');
  lines.push('═'.repeat(50));
  
  // Group by direction for visualization
  const byDirection: Record<MedicineWheelDirection, MedicineWheelAssignment[]> = {
    EAST: [],
    SOUTH: [],
    WEST: [],
    NORTH: [],
  };
  
  for (const assignment of assignments) {
    byDirection[assignment.primaryDirection].push(assignment);
  }
  
  // Direction glyphs
  const glyphs: Record<MedicineWheelDirection, string> = {
    EAST: '🌅',  // Sunrise/Vision
    SOUTH: '🌱', // Growth
    WEST: '🌊',  // Integration/Water
    NORTH: '❄️',  // Wisdom/Elder
  };
  
  for (const direction of ['EAST', 'SOUTH', 'WEST', 'NORTH'] as MedicineWheelDirection[]) {
    const dirAssignments = byDirection[direction];
    if (dirAssignments.length === 0) continue;
    
    lines.push(`\n${glyphs[direction]} ${direction} - ${DIRECTION_MEANINGS[direction].split(' - ')[0]}`);
    lines.push(`   Ceremony: ${DIRECTION_TO_CEREMONY[direction]}`);
    
    for (const assignment of dirAssignments) {
      const secondary = assignment.secondaryDirection ? ` → ${assignment.secondaryDirection}` : '';
      lines.push(`   • [${assignment.intentId.slice(0, 8)}]${secondary}`);
      lines.push(`     ${assignment.rationale}`);
    }
  }
  
  // Visual medicine wheel
  lines.push('\n');
  lines.push('            🌅 EAST');
  lines.push('              │');
  lines.push('              │');
  lines.push('  ❄️ NORTH ──┼── 🌱 SOUTH');
  lines.push('              │');
  lines.push('              │');
  lines.push('            🌊 WEST');
  
  return lines.join('\n');
}

/**
 * Get the next direction in the wheel (clockwise)
 */
export function getNextDirection(current: MedicineWheelDirection): MedicineWheelDirection {
  const order: MedicineWheelDirection[] = ['EAST', 'SOUTH', 'WEST', 'NORTH'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % 4];
}

/**
 * Check if workflow follows proper ceremonial order
 */
export function validateCeremonialOrder(assignments: MedicineWheelAssignment[]): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const order: MedicineWheelDirection[] = ['EAST', 'SOUTH', 'WEST', 'NORTH'];
  
  let lastIdx = -1;
  for (const assignment of assignments) {
    const currentIdx = order.indexOf(assignment.primaryDirection);
    if (currentIdx < lastIdx) {
      issues.push(`Direction ${assignment.primaryDirection} appears after ${order[lastIdx]} - may need reordering`);
    }
    lastIdx = currentIdx;
  }
  
  return {
    valid: issues.length === 0,
    issues,
  };
}
