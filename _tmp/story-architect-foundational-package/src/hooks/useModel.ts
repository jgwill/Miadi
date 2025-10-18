"use client"

import { useState, useCallback } from "react"
import type { Model, ModelType, EvaluationMode } from "../types/models"

export function useModel(initialModel: Model) {
  const [model, setModel] = useState<Model>(initialModel)

  const updateModel = useCallback((updatedModel: Model) => {
    setModel(updatedModel)
  }, [])

  const changeMode = useCallback((mode: EvaluationMode) => {
    setModel((prev) => ({ ...prev, mode, updatedAt: new Date() }))
  }, [])

  const changeType = useCallback((type: ModelType) => {
    // This would typically involve more complex logic to transform the model
    setModel((prev) => ({ ...prev, type, updatedAt: new Date() }))
  }, [])

  return {
    model,
    updateModel,
    changeMode,
    changeType,
  }
}
