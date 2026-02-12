// Type definitions for coaia-narrative JSONL data structures

export interface EntityRecord {
  type: "entity"
  name: string
  entityType: "structural_tension_chart" | "desired_outcome" | "current_reality" | "action_step" | "narrative_beat"
  observations: string[]
  metadata: Record<string, any>
}

export interface RelationRecord {
  type: "relation"
  from: string
  to: string
  relationType: "contains" | "creates_tension_with" | "advances_toward" | "documents"
  metadata: Record<string, any>
}

export type JSONLRecord = EntityRecord | RelationRecord

export interface Chart {
  id: string
  chartEntity: EntityRecord
  desiredOutcome?: EntityRecord
  currentReality?: EntityRecord
  actions: EntityRecord[]
  narrativeBeats: EntityRecord[]
  subCharts: Chart[]
  level: number
  parentChart?: string
  relations: RelationRecord[]
}

export interface ParsedData {
  charts: Chart[]
  entities: Map<string, EntityRecord>
  relations: RelationRecord[]
  rootCharts: Chart[]
}
