import type { EntityRecord, RelationRecord, JSONLRecord, Chart, ParsedData } from "./types"

export function parseJSONL(content: string): JSONLRecord[] {
  const lines = content.trim().split("\n")
  const records: JSONLRecord[] = []

  for (const line of lines) {
    if (!line.trim()) continue
    try {
      const record = JSON.parse(line)
      records.push(record)
    } catch (error) {
      console.error("Failed to parse line:", line, error)
    }
  }

  return records
}

export function organizeData(records: JSONLRecord[]): ParsedData {
  const entities = new Map<string, EntityRecord>()
  const relations: RelationRecord[] = []
  const charts = new Map<string, Chart>()

  console.log("[v0] Total records to process:", records.length)

  // First pass: separate entities and relations
  for (const record of records) {
    if (record.type === "entity") {
      entities.set(record.name, record)
    } else if (record.type === "relation") {
      relations.push(record)
    }
  }

  console.log("[v0] Total entities:", entities.size)
  console.log("[v0] Total relations:", relations.length)

  // Second pass: create chart structures
  for (const [name, entity] of entities.entries()) {
    if (entity.entityType === "structural_tension_chart") {
      const chartId = entity.metadata.chartId || entity.name.replace("_chart", "")
      console.log("[v0] Found chart:", chartId, "Level:", entity.metadata.level, "Name:", entity.name)

      if (!charts.has(chartId)) {
        charts.set(chartId, {
          id: chartId,
          chartEntity: entity,
          actions: [],
          narrativeBeats: [],
          subCharts: [],
          level: entity.metadata.level || 0,
          parentChart: entity.metadata.parentChart,
          relations: [],
        })
      }
    }
  }

  console.log("[v0] Total charts created:", charts.size)

  // Third pass: populate charts with their components
  for (const [name, entity] of entities.entries()) {
    let chartId = entity.metadata.chartId

    // If no chartId in metadata, extract from entity name
    if (!chartId && name.includes("_")) {
      const match = name.match(/^(chart_\d+)/)
      if (match) {
        chartId = match[1]
      }
    }

    const chart = charts.get(chartId)

    if (!chart) {
      if (entity.entityType !== "structural_tension_chart") {
        console.log("[v0] No chart found for entity:", name, "chartId:", chartId)
      }
      continue
    }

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

  // Recognize telescoped charts (sub-charts with level > 0) as action steps
  for (const [id, chart] of charts.entries()) {
    if (chart.level > 0 && chart.parentChart && chart.desiredOutcome) {
      // This is a telescoped chart representing an action step
      const parentId = chart.parentChart.replace("chart_", "")
      const parentChart = charts.get(parentId) || charts.get(chart.parentChart)
      if (parentChart) {
        // Add the desired_outcome as an action step to the parent
        const actionEntity = {
          ...chart.desiredOutcome,
          metadata: {
            ...chart.desiredOutcome.metadata,
            isTelescopedChart: true,
            telescopedChartId: chart.id,
            completionStatus: chart.chartEntity.metadata?.completionStatus || false,
            dueDate: chart.chartEntity.metadata?.dueDate
          }
        }
        if (!parentChart.actions.some(a => 
          a.name === chart.desiredOutcome!.name || 
          a.metadata?.telescopedChartId === chart.id ||
          (a.observations[0] === chart.desiredOutcome!.observations[0] && a.metadata?.isTelescopedChart)
        )) {
          parentChart.actions.push(actionEntity)
        }
      }
    }
  }

  for (const [id, chart] of charts.entries()) {
    console.log(
      `[v0] Chart ${id}: ${chart.actions.length} actions, ${chart.narrativeBeats.length} beats, level ${chart.level}`,
    )
  }

  // Fourth pass: organize chart hierarchy and relations
  for (const chart of charts.values()) {
    chart.relations = relations.filter(
      (r) =>
        r.from.startsWith(chart.id) ||
        r.to.startsWith(chart.id) ||
        r.from.startsWith(`chart_${chart.id}`) ||
        r.to.startsWith(`chart_${chart.id}`),
    )

    if (chart.parentChart) {
      const parentId = chart.parentChart.replace("chart_", "")
      const parentChart = charts.get(parentId) || charts.get(chart.parentChart)
      if (parentChart) {
        parentChart.subCharts.push(chart)
        console.log(`[v0] Added ${chart.id} as subChart of ${parentChart.id}`)
      } else {
        console.log(`[v0] Parent chart not found: ${chart.parentChart} for chart ${chart.id}`)
      }
    }
  }

  // Identify root charts (level 0 or no parent)
  const rootCharts = Array.from(charts.values()).filter((chart) => chart.level === 0 || !chart.parentChart)

  console.log("[v0] Root charts found:", rootCharts.length)
  console.log(
    "[v0] Root chart IDs:",
    rootCharts.map((c) => c.id),
  )

  return {
    charts: Array.from(charts.values()),
    entities,
    relations,
    rootCharts,
  }
}

export function getChartSummary(chart: Chart): string {
  const outcome = chart.desiredOutcome?.observations[0] || "No desired outcome"
  return outcome.length > 100 ? outcome.substring(0, 100) + "..." : outcome
}

export function getChartProgress(chart: Chart): number {
  if (chart.actions.length === 0) return 0
  const completed = chart.actions.filter((a) => a.metadata.completionStatus).length
  return Math.round((completed / chart.actions.length) * 100)
}
