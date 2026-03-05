// lib/chart-editor.ts - Chart editing logic

import type { EntityRecord, RelationRecord, ParsedData } from "./types"

export interface ChartUpdate {
  type:
  | "update_desired_outcome"
  | "update_current_reality"
  | "add_observation"
  | "update_action"
  | "add_action"
  | "delete_action"
  | "toggle_action_completion"
  | "update_due_date"
  | "update_action_due_date"
  chartId: string
  data: any
}

export class ChartEditor {
  private entities: Map<string, EntityRecord>
  private relations: RelationRecord[]

  constructor(parsedData: ParsedData) {
    // Clone data to avoid mutations
    this.entities = new Map(parsedData.entities)
    this.relations = [...parsedData.relations]
  }

  updateDesiredOutcome(chartId: string, newText: string): void {
    const desiredOutcomeName = `${chartId}_desired_outcome`
    const entity = this.entities.get(desiredOutcomeName)

    if (entity) {
      entity.observations = [newText]
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(desiredOutcomeName, entity)
    }
  }

  addCurrentRealityObservation(chartId: string, observation: string): void {
    const currentRealityName = `${chartId}_current_reality`
    const entity = this.entities.get(currentRealityName)

    if (entity) {
      entity.observations.push(observation)
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(currentRealityName, entity)
    }
  }

  updateCurrentReality(chartId: string, newObservations: string[]): void {
    const currentRealityName = `${chartId}_current_reality`
    const entity = this.entities.get(currentRealityName)

    if (!entity) {
      throw new Error(`Chart ${chartId} current reality not found`)
    }

    const uniqueObservations = newObservations.filter((obs) => !entity.observations.includes(obs))
    entity.observations.push(...uniqueObservations)
    entity.metadata.updatedAt = new Date().toISOString()
    this.entities.set(currentRealityName, entity)
  }

  updateCurrentRealityObservation(chartId: string, index: number, newText: string): void {
    const currentRealityName = `${chartId}_current_reality`
    const entity = this.entities.get(currentRealityName)

    if (entity && entity.observations[index] !== undefined) {
      entity.observations[index] = newText
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(currentRealityName, entity)
    }
  }

  deleteCurrentRealityObservation(chartId: string, index: number): void {
    const currentRealityName = `${chartId}_current_reality`
    const entity = this.entities.get(currentRealityName)

    if (entity) {
      entity.observations.splice(index, 1)
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(currentRealityName, entity)
    }
  }

  addSimpleActionStep(parentChartId: string, actionStepTitle: string): string {
    const parentChart = this.entities.get(parentChartId)
    if (!parentChart || parentChart.entityType !== "structural_tension_chart") {
      throw new Error(`Parent chart ${parentChartId} not found`)
    }

    const chartId = parentChart.metadata?.chartId || parentChartId.replace("_chart", "")
    const timestamp = new Date().toISOString()
    const actionName = `${chartId}_action_${Date.now()}`

    this.entities.set(actionName, {
      type: "entity",
      name: actionName,
      entityType: "action_step",
      observations: [actionStepTitle],
      metadata: {
        chartId,
        completionStatus: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    this.relations.push({
      type: "relation",
      from: chartId,
      to: actionName,
      relationType: "contains",
      metadata: { createdAt: timestamp },
    })

    return actionName
  }

  addActionStep(
    parentChartId: string,
    actionStepTitle: string,
    currentReality: string,
    dueDate?: string,
  ): { chartId: string; actionStepName: string } {
    const parentChart = this.entities.get(parentChartId)
    if (!parentChart || parentChart.entityType !== "structural_tension_chart") {
      throw new Error(`Parent chart ${parentChartId} not found`)
    }

    const parentLevel = parentChart.metadata?.level || 0
    const parentDueDate = parentChart.metadata?.dueDate

    if (!currentReality) {
      throw new Error(
        `Current reality required for action step "${actionStepTitle}". Provide honest assessment of actual current state relative to this action step.`,
      )
    }

    let telescopedDueDate = dueDate
    if (!telescopedDueDate && parentDueDate) {
      const now = new Date()
      const parentEnd = new Date(parentDueDate)
      const midpoint = new Date(now.getTime() + (parentEnd.getTime() - now.getTime()) / 2)
      telescopedDueDate = midpoint.toISOString()
    }

    const newChartId = `chart_${Date.now()}`
    const timestamp = new Date().toISOString()

    // Extract chart ID from parentChartId (entity name) for parentChart reference
    const parentChartId_normalized = parentChartId.replace("_chart", "")

    const chartEntityName = `${newChartId}_chart`
    this.entities.set(chartEntityName, {
      type: "entity",
      name: chartEntityName,
      entityType: "structural_tension_chart",
      observations: [`Telescoped chart for: ${actionStepTitle}`],
      metadata: {
        chartId: newChartId,
        level: parentLevel + 1,
        parentChart: parentChartId_normalized,
        dueDate: telescopedDueDate,
        completionStatus: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    const desiredOutcomeName = `${newChartId}_desired_outcome`
    this.entities.set(desiredOutcomeName, {
      type: "entity",
      name: desiredOutcomeName,
      entityType: "desired_outcome",
      observations: [actionStepTitle],
      metadata: {
        chartId: newChartId,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    const currentRealityName = `${newChartId}_current_reality`
    this.entities.set(currentRealityName, {
      type: "entity",
      name: currentRealityName,
      entityType: "current_reality",
      observations: [currentReality],
      metadata: {
        chartId: newChartId,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    this.relations.push({
      type: "relation",
      from: newChartId,
      to: desiredOutcomeName,
      relationType: "contains",
      metadata: { createdAt: timestamp },
    })

    this.relations.push({
      type: "relation",
      from: newChartId,
      to: currentRealityName,
      relationType: "contains",
      metadata: { createdAt: timestamp },
    })

    this.relations.push({
      type: "relation",
      from: currentRealityName,
      to: desiredOutcomeName,
      relationType: "creates_tension_with",
      metadata: { createdAt: timestamp },
    })

    const parentDesiredOutcome = `${parentChartId}_desired_outcome`
    this.relations.push({
      type: "relation",
      from: desiredOutcomeName,
      to: parentDesiredOutcome,
      relationType: "advances_toward",
      metadata: { createdAt: timestamp },
    })

    return { chartId: newChartId, actionStepName: desiredOutcomeName }
  }

  updateActionStep(chartId: string, actionName: string, description: string): void {
    const entity = this.entities.get(actionName)

    if (entity && (entity.entityType === "action_step" || entity.entityType === "desired_outcome")) {
      entity.observations = [description]
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(actionName, entity)
    }
  }

  markActionStepComplete(actionStepName: string): void {
    const actionStep = this.entities.get(actionStepName)
    if (!actionStep || (actionStep.entityType !== "action_step" && actionStep.entityType !== "desired_outcome")) {
      throw new Error(`Action step ${actionStepName} not found`)
    }

    const chartId = actionStep.metadata?.chartId
    if (!chartId) {
      throw new Error(`Chart ID not found for action step ${actionStepName}`)
    }

    if (actionStep.metadata) {
      actionStep.metadata.completionStatus = true
      actionStep.metadata.updatedAt = new Date().toISOString()
    }
    this.entities.set(actionStepName, actionStep)

    const chartEntity = this.entities.get(chartId)
    if (chartEntity && chartEntity.metadata) {
      chartEntity.metadata.completionStatus = true
      chartEntity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(chartId, chartEntity)
    }

    const parentChartId = chartEntity?.metadata?.parentChart
    if (parentChartId) {
      const parentCurrentRealityName = `${parentChartId}_current_reality`
      const parentCurrentReality = this.entities.get(parentCurrentRealityName)

      if (parentCurrentReality) {
        const completionMessage = `Completed: ${actionStep.observations[0]}`
        if (!parentCurrentReality.observations.includes(completionMessage)) {
          parentCurrentReality.observations.push(completionMessage)
          if (parentCurrentReality.metadata) {
            parentCurrentReality.metadata.updatedAt = new Date().toISOString()
          }
          this.entities.set(parentCurrentRealityName, parentCurrentReality)
        }
      }
    }
  }

  updateActionProgress(actionStepName: string, progressObservation: string, updateCurrentReality?: boolean): void {
    const actionStep = this.entities.get(actionStepName)

    if (!actionStep || (actionStep.entityType !== "action_step" && actionStep.entityType !== "desired_outcome")) {
      throw new Error(`Action step ${actionStepName} not found`)
    }

    actionStep.observations.push(progressObservation)
    if (actionStep.metadata) {
      actionStep.metadata.updatedAt = new Date().toISOString()
    }
    this.entities.set(actionStepName, actionStep)

    if (updateCurrentReality && actionStep.metadata?.chartId) {
      const chartEntity = this.entities.get(actionStep.metadata.chartId)
      const parentChartId = chartEntity?.metadata?.parentChart

      if (parentChartId) {
        const parentCurrentRealityName = `${parentChartId}_current_reality`
        const parentCurrentReality = this.entities.get(parentCurrentRealityName)

        if (parentCurrentReality) {
          const progressMessage = `Progress on ${actionStep.observations[0]}: ${progressObservation}`
          if (!parentCurrentReality.observations.includes(progressMessage)) {
            parentCurrentReality.observations.push(progressMessage)
            if (parentCurrentReality.metadata) {
              parentCurrentReality.metadata.updatedAt = new Date().toISOString()
            }
            this.entities.set(parentCurrentRealityName, parentCurrentReality)
          }
        }
      }
    }
  }

  toggleActionCompletion(actionName: string): void {
    const entity = this.entities.get(actionName)

    if (entity && (entity.entityType === "action_step" || entity.entityType === "desired_outcome")) {
      entity.metadata.completionStatus = !entity.metadata.completionStatus
      entity.metadata.updatedAt = new Date().toISOString()
      if (entity.metadata.completionStatus) {
        entity.metadata.completedAt = new Date().toISOString()
      } else {
        delete entity.metadata.completedAt
      }
      this.entities.set(actionName, entity)
    }
  }

  updateActionDueDate(actionName: string, dueDate: string | null): void {
    const entity = this.entities.get(actionName)

    if (entity && entity.entityType === "action_step") {
      if (dueDate) {
        entity.metadata.dueDate = dueDate
      } else {
        delete entity.metadata.dueDate
      }
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(actionName, entity)
    }
  }

  deleteActionStep(actionName: string): void {
    // Remove entity
    this.entities.delete(actionName)

    // Remove related relations
    this.relations = this.relations.filter((r) => r.from !== actionName && r.to !== actionName)
  }

  createTelescopedChartFromAction(parentChartId: string, actionName: string, currentReality?: string): string {
    const actionEntity = this.entities.get(actionName)
    if (!actionEntity || (actionEntity.entityType !== "action_step" && actionEntity.entityType !== "desired_outcome")) {
      throw new Error(`Action ${actionName} not found`)
    }

    const parentChart = this.entities.get(parentChartId)
    if (!parentChart || parentChart.entityType !== "structural_tension_chart") {
      throw new Error(`Parent chart ${parentChartId} not found`)
    }

    const actionDescription = actionEntity.observations[0] || "Untitled Action"
    const parentLevel = parentChart.metadata?.level || 0
    const parentDueDate = parentChart.metadata?.dueDate

    // Calculate telescoped due date (midpoint or default 30 days)
    let telescopedDueDate: string | undefined
    if (parentDueDate) {
      const now = new Date()
      const parentEnd = new Date(parentDueDate)
      const midpoint = new Date(now.getTime() + (parentEnd.getTime() - now.getTime()) / 2)
      telescopedDueDate = midpoint.toISOString()
    }

    const newChartId = `chart_${Date.now()}`
    const timestamp = new Date().toISOString()

    // Extract chart ID from parentChartId (entity name) for parentChart reference
    const parentChartId_normalized = parentChartId.replace("_chart", "")

    // Create new chart
    const chartEntityName = `${newChartId}_chart`
    this.entities.set(chartEntityName, {
      type: "entity",
      name: chartEntityName,
      entityType: "structural_tension_chart",
      observations: [`Telescoped chart for: ${actionDescription}`],
      metadata: {
        chartId: newChartId,
        level: parentLevel + 1,
        parentChart: parentChartId_normalized,
        ...(telescopedDueDate ? { dueDate: telescopedDueDate } : {}),
        completionStatus: false,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    // Create desired outcome (use action description)
    const desiredOutcomeName = `${newChartId}_desired_outcome`
    this.entities.set(desiredOutcomeName, {
      type: "entity",
      name: desiredOutcomeName,
      entityType: "desired_outcome",
      observations: [actionDescription],
      metadata: {
        chartId: newChartId,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    // Create current reality (needs initial observation)
    const currentRealityName = `${newChartId}_current_reality`
    this.entities.set(currentRealityName, {
      type: "entity",
      name: currentRealityName,
      entityType: "current_reality",
      observations: [currentReality || "Starting work on this action step"],
      metadata: {
        chartId: newChartId,
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    })

    // Create relations
    this.relations.push({
      type: "relation",
      from: newChartId,
      to: desiredOutcomeName,
      relationType: "contains",
      metadata: { createdAt: timestamp },
    })

    this.relations.push({
      type: "relation",
      from: newChartId,
      to: currentRealityName,
      relationType: "contains",
      metadata: { createdAt: timestamp },
    })

    this.relations.push({
      type: "relation",
      from: currentRealityName,
      to: desiredOutcomeName,
      relationType: "creates_tension_with",
      metadata: { createdAt: timestamp },
    })

    // Link new chart's desired outcome to parent desired outcome
    const parentDesiredOutcome = `${parentChartId}_desired_outcome`
    this.relations.push({
      type: "relation",
      from: desiredOutcomeName,
      to: parentDesiredOutcome,
      relationType: "advances_toward",
      metadata: { createdAt: timestamp },
    })

    // Mark the original action as a telescoped chart
    if (actionEntity.metadata) {
      actionEntity.metadata.isTelescopedChart = true
      actionEntity.metadata.telescopedChartId = newChartId
      actionEntity.metadata.updatedAt = timestamp
      this.entities.set(actionName, actionEntity)
    }

    return newChartId
  }

  updateChartDueDate(chartId: string, dueDate: string | null): void {
    const chartName = chartId
    const entity = this.entities.get(chartName)

    if (entity && entity.entityType === "structural_tension_chart") {
      if (dueDate) {
        entity.metadata.dueDate = dueDate
      } else {
        delete entity.metadata.dueDate
      }
      entity.metadata.updatedAt = new Date().toISOString()
      this.entities.set(chartName, entity)
    }
  }

  exportToJSONL(): string {
    const lines: string[] = []

    // Export entities
    for (const entity of this.entities.values()) {
      lines.push(JSON.stringify(entity))
    }

    // Export relations
    for (const relation of this.relations) {
      lines.push(JSON.stringify(relation))
    }

    return lines.join("\n") + "\n"
  }

  getUpdatedData(): ParsedData {
    const chartsMap = new Map<string, any>()

    // Organize entities into charts
    for (const [name, entity] of this.entities.entries()) {
      if (entity.entityType === "structural_tension_chart") {
        const chartId = entity.metadata?.chartId || name
        chartsMap.set(chartId, {
          id: chartId,
          chartEntity: entity,
          desiredOutcome: undefined,
          currentReality: undefined,
          actions: [],
          narrativeBeats: [],
          subCharts: [],
          level: entity.metadata?.level || 0,
          parentChart: entity.metadata?.parentChart,
          relations: [],
        })
      }
    }

    // Populate chart components
    for (const [name, entity] of this.entities.entries()) {
      const chartId = entity.metadata?.chartId
      if (!chartId) continue

      const chart = chartsMap.get(chartId)
      if (!chart) continue

      switch (entity.entityType) {
        case "desired_outcome":
          chart.desiredOutcome = entity
          break
        case "current_reality":
          chart.currentReality = entity
          break
        case "action_step":
          chart.actions.push(entity)
          break
        case "narrative_beat":
          chart.narrativeBeats.push(entity)
          break
      }
    }

    // Add relevant relations to each chart
    for (const relation of this.relations) {
      for (const [chartId, chart] of chartsMap.entries()) {
        if (
          relation.from.startsWith(chartId) ||
          relation.to.startsWith(chartId) ||
          relation.from === chartId ||
          relation.to === chartId
        ) {
          chart.relations.push(relation)
        }
      }
    }

    const chartsArray: any[] = Array.from(chartsMap.values())

    // Build hierarchy - add subcharts to parent charts
    for (const chart of chartsArray) {
      const parentChartId = chart.parentChart
      if (parentChartId) {
        const parentChart = chartsArray.find((c) => c.id === parentChartId)
        if (parentChart) {
          parentChart.subCharts.push(chart)
        }
      }
    }

    const rootCharts = chartsArray.filter((c) => !c.parentChart)

    return {
      entities: this.entities,
      relations: this.relations,
      charts: chartsArray,
      rootCharts: rootCharts,
    }
  }
}
