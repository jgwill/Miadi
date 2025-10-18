export type ModelType = "performance-review" | "decision-making"

export type EvaluationMode = "editing" | "analyzing"

export interface BaseElement {
  id: string
  title: string
  description: string
  createdAt: Date
  updatedAt: Date
}

export interface PerformanceElement extends BaseElement {
  // Binary evaluation: 1 = acceptable, 0 = unacceptable
  acceptable?: number
  // Performance trend: 1 = getting better, 0 = same, -1 = getting worse
  performanceTrend?: number
  priority?: string // A, B, C, etc.
}

export interface DecisionElement extends BaseElement {
  // Binary evaluation: 1 = acceptable, 0 = unacceptable
  acceptable?: number
  // Dominance score calculated from pairwise comparisons
  dominanceScore?: number
  // Whether this element is mandatory for positive decision
  isMandatory?: boolean
}

export interface PairwiseComparison {
  elementA: string
  elementB: string
  // "If you have elementA but not elementB, would you decide YES?"
  decision: boolean
  createdAt: Date
}

export interface BaseModel {
  id: string
  name: string
  description: string
  type: ModelType
  mode: EvaluationMode
  createdAt: Date
  updatedAt: Date
}

export interface PerformanceReviewModel extends BaseModel {
  type: "performance-review"
  elements: PerformanceElement[]
  // Generated priority hierarchy
  priorityHierarchy?: string[]
}

export interface DecisionMakingModel extends BaseModel {
  type: "decision-making"
  elements: DecisionElement[]
  comparisons: PairwiseComparison[]
  // Final decision based on current reality evaluation
  currentDecision?: boolean
}

export type Model = PerformanceReviewModel | DecisionMakingModel
