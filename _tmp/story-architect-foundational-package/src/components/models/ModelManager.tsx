"use client"
import type { Model, ModelType, EvaluationMode } from "../../types/models"
import { ModeToggle } from "./ModeToggle"
import { ModelTypeSelector } from "./ModelTypeSelector"

interface ModelManagerProps {
  model: Model
  onModelUpdate: (model: Model) => void
  onModeChange: (mode: EvaluationMode) => void
  onTypeChange: (type: ModelType) => void
}

export function ModelManager({ model, onModelUpdate, onModeChange, onTypeChange }: ModelManagerProps) {
  return (
    <div className="bg-slate-800 rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">{model.name}</h2>
          <p className="text-slate-400 text-sm">{model.description}</p>
        </div>

        <div className="flex items-center gap-4">
          <ModelTypeSelector currentType={model.type} onChange={onTypeChange} />
          <ModeToggle currentMode={model.mode} onChange={onModeChange} />
        </div>
      </div>

      {/* Model-specific content will be rendered here */}
      <div className="space-y-4">
        {model.type === "performance-review" ? (
          <PerformanceReviewContent model={model} onUpdate={onModelUpdate} />
        ) : (
          <DecisionMakingContent model={model} onUpdate={onModelUpdate} />
        )}
      </div>
    </div>
  )
}

// Placeholder components - to be implemented
function PerformanceReviewContent({ model, onUpdate }: any) {
  return <div className="text-slate-400">Performance Review Model Content</div>
}

function DecisionMakingContent({ model, onUpdate }: any) {
  return <div className="text-slate-400">Decision Making Model Content</div>
}
