"use client"
import type { ModelType } from "../../types/models"

interface ModelTypeSelectorProps {
  currentType: ModelType
  onChange: (type: ModelType) => void
}

export function ModelTypeSelector({ currentType, onChange }: ModelTypeSelectorProps) {
  return (
    <select
      value={currentType}
      onChange={(e) => onChange(e.target.value as ModelType)}
      className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      <option value="performance-review">Digital Performance Review</option>
      <option value="decision-making">Digital Decision Making</option>
    </select>
  )
}
