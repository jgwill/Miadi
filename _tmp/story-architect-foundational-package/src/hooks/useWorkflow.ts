"use client"

import { useState, useCallback } from "react"
import type { WorkflowState, WorkflowPhase } from "../types/workflow"

export function useWorkflow(initialState: WorkflowState) {
  const [workflowState, setWorkflowState] = useState<WorkflowState>(initialState)

  const changePhase = useCallback((phase: WorkflowPhase) => {
    setWorkflowState((prev) => {
      const completedPhases = [...prev.completedPhases]

      // Mark previous phase as completed if moving forward
      if (prev.currentPhase && !completedPhases.includes(prev.currentPhase)) {
        completedPhases.push(prev.currentPhase)
      }

      return {
        ...prev,
        currentPhase: phase,
        completedPhases,
      }
    })
  }, [])

  const resetWorkflow = useCallback(() => {
    setWorkflowState((prev) => ({
      ...prev,
      currentPhase: "conceptualizing",
      completedPhases: [],
    }))
  }, [])

  return {
    workflowState,
    changePhase,
    resetWorkflow,
  }
}
