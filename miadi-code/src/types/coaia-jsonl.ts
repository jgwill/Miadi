/**
 * COAIA Narrative JSONL Data Types
 * Based on schema: /schema/coaia-narrative-jsonl.schema.json
 *
 * These types represent the exact format used by coaia-narrative
 * for storing structural tension charts in JSONL files.
 */

// ═══════════════════════════════════════════════════════════════════
// Entity Types
// ═══════════════════════════════════════════════════════════════════

/**
 * Entity record in JSONL file
 */
export interface CoaiaEntity {
  type: 'entity';
  name: string;
  entityType: CoaiaEntityType;
  observations: string[];
  metadata?: CoaiaEntityMetadata;
}

/**
 * Known entity types used by coaia-narrative
 */
export type CoaiaEntityType =
  | 'structural_tension_chart'
  | 'desired_outcome'
  | 'current_reality'
  | 'action_step'
  | 'narrative_beat';

/**
 * Entity metadata fields
 */
export interface CoaiaEntityMetadata {
  chartId?: string;              // e.g. "chart_1234567890123"
  dueDate?: string;              // ISO date: "2026-02-01"
  level?: number;                // 0 for master, 1+ for telescoped
  phase?: 'germination' | 'assimilation' | 'completion';
  completionStatus?: boolean;    // For action steps
  parentChart?: string;          // For telescoped charts
  parentActionStep?: string;     // For telescoped action steps
  createdAt?: string;            // ISO timestamp
  updatedAt?: string;            // ISO timestamp
  [key: string]: any;            // Allow additional fields
}

// ═══════════════════════════════════════════════════════════════════
// Relation Types
// ═══════════════════════════════════════════════════════════════════

/**
 * Relation record in JSONL file
 */
export interface CoaiaRelation {
  type: 'relation';
  from: string;
  to: string;
  relationType: CoaiaRelationType;
  metadata?: CoaiaRelationMetadata;
}

/**
 * Known relation types used by coaia-narrative
 */
export type CoaiaRelationType =
  | 'contains'                    // Chart contains outcome/reality/actions
  | 'creates_tension_with'        // Current reality → desired outcome
  | 'parent_of'                   // Parent chart → child chart
  | 'telescoped_from'             // Child chart ← parent action
  | 'depends_on'                  // Action depends on another
  | 'blocks';                     // Action blocks another

/**
 * Relation metadata fields
 */
export interface CoaiaRelationMetadata {
  createdAt?: string;             // ISO timestamp
  strength?: number;              // 0-1
  context?: string;
  description?: string;
  [key: string]: any;             // Allow additional fields
}

// ═══════════════════════════════════════════════════════════════════
// JSONL Line Type
// ═══════════════════════════════════════════════════════════════════

/**
 * A single line in the JSONL file (either entity or relation)
 */
export type CoaiaJsonlLine = CoaiaEntity | CoaiaRelation;

// ═══════════════════════════════════════════════════════════════════
// Chart Data Structures
// ═══════════════════════════════════════════════════════════════════

/**
 * Parsed structural tension chart from JSONL data
 */
export interface StructuralTensionChart {
  chartId: string;
  desiredOutcome: string;
  currentReality: string;
  dueDate?: string;
  level: number;
  phase?: 'germination' | 'assimilation' | 'completion';
  actionSteps: ActionStep[];
  parentChart?: string;
  parentActionStep?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Action step (can be telescoped into a sub-chart)
 */
export interface ActionStep {
  name: string;
  title: string;
  currentReality: string;
  dueDate?: string;
  completionStatus: boolean;
  telescopedChartId?: string;    // If telescoped, ID of child chart
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Narrative beat
 */
export interface NarrativeBeat {
  name: string;
  title: string;
  act: number;
  dramaticType: string;
  perspective_types?: string[];
  /** @deprecated read only from records written before coaia-narrative 0.17.0 */
  universes?: string[];
  description: string;
  prose: string;
  lessons: string[];
  chartId?: string;
  createdAt?: string;
}

// ═══════════════════════════════════════════════════════════════════
// Helper Functions
// ═══════════════════════════════════════════════════════════════════

/**
 * Type guard to check if a JSONL line is an entity
 */
export function isEntity(line: CoaiaJsonlLine): line is CoaiaEntity {
  return line.type === 'entity';
}

/**
 * Type guard to check if a JSONL line is a relation
 */
export function isRelation(line: CoaiaJsonlLine): line is CoaiaRelation {
  return line.type === 'relation';
}

/**
 * Generate chart ID (timestamp-based)
 */
export function generateChartId(): string {
  return `chart_${Date.now()}`;
}

/**
 * Parse chart ID from entity name
 * @example parseChartId("chart_1234567890123_desired_outcome") => "chart_1234567890123"
 */
export function parseChartId(entityName: string): string | null {
  const match = entityName.match(/^(chart_\d{13})/);
  return match ? match[1] : null;
}

/**
 * Check if entity belongs to a specific chart
 */
export function belongsToChart(entity: CoaiaEntity, chartId: string): boolean {
  return entity.name.startsWith(chartId) || entity.metadata?.chartId === chartId;
}
