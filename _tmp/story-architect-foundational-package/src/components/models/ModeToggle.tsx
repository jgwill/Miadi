"use client"
import type { EvaluationMode } from "../../types/models"

interface ModeToggleProps {
  currentMode: EvaluationMode
  onChange: (mode: EvaluationMode) => void
}

export function ModeToggle({ currentMode, onChange }: ModeToggleProps) {
  return (
    <div className="flex bg-slate-700 rounded-lg p-1">
      <button
        onClick={() => onChange("editing")}
        className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
          currentMode === "editing" ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
        }`}
      >
        Editing
      </button>
      <button
        onClick={() => onChange("analyzing")}
        className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
          currentMode === "analyzing" ? "bg-green-600 text-white" : "text-slate-300 hover:text-white"
        }`}
      >
        Analyzing
      </button>
    </div>
  )
}
