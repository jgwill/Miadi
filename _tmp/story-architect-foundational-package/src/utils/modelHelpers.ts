import type { PerformanceReviewModel, DecisionMakingModel } from "../types/models"

export function calculateDominanceHierarchy(model: DecisionMakingModel): DecisionMakingModel {
  const elementScores: Record<string, number> = {}

  // Initialize scores
  model.elements.forEach((element) => {
    elementScores[element.id] = 0
  })

  // Calculate dominance scores from pairwise comparisons
  model.comparisons.forEach((comparison) => {
    if (comparison.decision) {
      // ElementA dominates ElementB
      elementScores[comparison.elementA] += 1
    } else {
      // ElementB dominates ElementA
      elementScores[comparison.elementB] += 1
    }
  })

  // Update elements with dominance scores
  const updatedElements = model.elements.map((element) => ({
    ...element,
    dominanceScore: elementScores[element.id] || 0,
    isMandatory: elementScores[element.id] >= model.elements.length / 2,
  }))

  return {
    ...model,
    elements: updatedElements,
  }
}

export function generatePerformancePriorities(model: PerformanceReviewModel): PerformanceReviewModel {
  // Sort elements by unacceptable first, then by performance trend (worse first)
  const sortedElements = [...model.elements].sort((a, b) => {
    // Unacceptable elements get priority
    if (a.acceptable === 0 && b.acceptable === 1) return -1
    if (a.acceptable === 1 && b.acceptable === 0) return 1

    // Among unacceptable, worse performance gets higher priority
    if (a.acceptable === 0 && b.acceptable === 0) {
      return (a.performanceTrend || 0) - (b.performanceTrend || 0)
    }

    return 0
  })

  // Generate priority letters (A, B, C, etc.)
  const priorityHierarchy = sortedElements.map(
    (_, index) => String.fromCharCode(65 + index), // A, B, C, D...
  )

  // Update elements with priority assignments
  const updatedElements = model.elements.map((element) => {
    const index = sortedElements.findIndex((e) => e.id === element.id)
    return {
      ...element,
      priority: String.fromCharCode(65 + index),
    }
  })

  return {
    ...model,
    elements: updatedElements,
    priorityHierarchy,
  }
}

export function evaluateDecision(model: DecisionMakingModel): boolean {
  // Check if all mandatory elements are acceptable
  const mandatoryElements = model.elements.filter((e) => e.isMandatory)
  return mandatoryElements.every((element) => element.acceptable === 1)
}
