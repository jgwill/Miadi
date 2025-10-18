"use client"

import type React from "react"
import type { WorkflowPhase, WorkflowState } from "../../types/workflow"

interface WorkflowOrchestratorProps {
  workflowState: WorkflowState
  onPhaseChange: (phase: WorkflowPhase) => void
  children: React.ReactNode
}

const PHASES: { key: WorkflowPhase; label: string; icon: string }[] = [
  { key: "conceptualizing", label: "Conceptualizing", icon: "💡" },
  { key: "planning", label: "Planning", icon: "📋" },
  { key: "implementing", label: "Implementing", icon: "⚡" },
  { key: "reviewing", label: "Reviewing", icon: "🔍" },
  { key: "documenting", label: "Documenting", icon: "📝" },
]

export function WorkflowOrchestrator({ workflowState, onPhaseChange, children }: WorkflowOrchestratorProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="bg-slate-800 border-b border-slate-700 p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-100">Workflow</h2>
          <span className="text-sm text-slate-400">Session: {workflowState.sessionId}</span>
        </div>

        <div className="flex gap-2">
          {PHASES.map((phase) => {
            const isCompleted = workflowState.completedPhases.includes(phase.key)
            const isCurrent = workflowState.currentPhase === phase.key

            return (
              <button
                key={phase.key}
                onClick={() => onPhaseChange(phase.key)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isCurrent
                    ? "bg-blue-600 text-white"
                    : isCompleted
                      ? "bg-green-600 text-white"
                      : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                }`}
              >
                <span>{phase.icon}</span>
                <span>{phase.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
