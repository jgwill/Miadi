// lib/mobile-payload-consumer.ts
//
// Consumes STC JSONL files from .pde/ directories and transforms them
// into mobile-digestible structures: action cards, decision points,
// and scannable sections for on-the-go review.

import { readFileSync, readdirSync, existsSync } from "fs"
import { join, basename } from "path"

// ── STC Entity Types (from JSONL) ────────────────────────────────

export interface STCEntity {
  type: "entity"
  name: string
  entityType: string
  observations: string[]
  metadata: {
    chartId?: string
    level?: number
    order?: number
    completionStatus?: boolean
    direction?: "south" | "west" | "north" | "east"
    confidence?: number
    source?: string
    createdAt?: string
    updatedAt?: string
  }
}

export interface STCRelation {
  type: "relation"
  from: string
  to: string
  relationType: string
}

export type STCLine = STCEntity | STCRelation

// ── Mobile Card Types ────────────────────────────────────────────

export interface MobileActionCard {
  id: string
  order: number
  direction: string
  directionGlyph: string
  title: string
  details: string[]
  completed: boolean
}

export interface MobileDecisionPoint {
  id: string
  question: string
  suggestion?: string
}

export interface MobilePayload {
  chartId: string
  vision: string[]
  currentReality: string[]
  tension: string
  actions: MobileActionCard[]
  decisions: MobileDecisionPoint[]
  secondaryIntents: Array<{ text: string; confidence: number }>
  generatedAt: string
}

// ── Direction Glyphs ─────────────────────────────────────────────

const DIRECTION_GLYPHS: Record<string, string> = {
  east: "🌅",
  south: "🔥",
  west: "🌊",
  north: "❄️",
}

// ── Parser ───────────────────────────────────────────────────────

export function parseSTCJsonl(filePath: string): STCLine[] {
  const content = readFileSync(filePath, "utf-8")
  return content
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as STCLine)
}

export function stcToMobilePayload(lines: STCLine[]): MobilePayload {
  const entities = lines.filter((l): l is STCEntity => l.type === "entity")

  const chart = entities.find((e) => e.entityType === "structural_tension_chart")
  const desired = entities.find((e) => e.entityType === "desired_outcome")
  const current = entities.find((e) => e.entityType === "current_reality")
  const actions = entities
    .filter((e) => e.entityType === "action_step")
    .sort((a, b) => (a.metadata.order ?? 0) - (b.metadata.order ?? 0))
  const ambiguities = entities.filter(
    (e) => e.entityType === "observation" && e.name.includes("ambiguity")
  )
  const secondaries = entities.filter(
    (e) => e.entityType === "observation" && e.name.includes("secondary")
  )

  // Extract vision lines from chart observations
  const vision = (chart?.observations ?? []).filter((o) => o.startsWith("[EAST]"))
    .map((o) => o.replace("[EAST] Vision: ", ""))

  const currentReality = (current?.observations ?? []).filter(
    (o) => !o.startsWith("File needed:") && !o.startsWith("Tool required:")
  )

  const desiredOutcome = (desired?.observations ?? []).join("; ")

  const actionCards: MobileActionCard[] = actions.map((a, i) => {
    const dir = a.metadata.direction ?? "north"
    return {
      id: a.name,
      order: a.metadata.order ?? i + 1,
      direction: dir,
      directionGlyph: DIRECTION_GLYPHS[dir] ?? "⬜",
      title: a.observations[0] ?? `Step ${i + 1}`,
      details: a.observations.slice(1),
      completed: a.metadata.completionStatus ?? false,
    }
  })

  const decisions: MobileDecisionPoint[] = ambiguities.map((a) => {
    const obs = a.observations
    return {
      id: a.name,
      question: obs.find((o) => o.startsWith("Ambiguity:"))?.replace("Ambiguity: ", "") ?? obs[0],
      suggestion: obs.find((o) => o.startsWith("Suggestion:"))?.replace("Suggestion: ", ""),
    }
  })

  const secondaryIntents = secondaries.map((s) => ({
    text: s.observations[0] ?? "",
    confidence: s.metadata.confidence ?? 0.5,
  }))

  return {
    chartId: chart?.metadata.chartId ?? "unknown",
    vision,
    currentReality,
    tension: `${currentReality[0] ?? "current state"} → ${desiredOutcome}`,
    actions: actionCards,
    decisions,
    secondaryIntents,
    generatedAt: new Date().toISOString(),
  }
}

// ── Markdown Generator (mobile-optimized) ────────────────────────

export function mobilePayloadToMarkdown(payload: MobilePayload): string {
  const lines: string[] = []

  lines.push(`# 📱 Mobile Payload — ${payload.chartId}`)
  lines.push(`*Generated: ${payload.generatedAt}*`)
  lines.push("")

  // Vision
  if (payload.vision.length > 0) {
    lines.push("## 🌅 Vision")
    payload.vision.forEach((v) => lines.push(`- ${v}`))
    lines.push("")
  }

  // Tension
  lines.push("## ⚡ Tension")
  lines.push(payload.tension)
  lines.push("")

  // Current Reality (short)
  if (payload.currentReality.length > 0) {
    lines.push("## 📍 Current Reality")
    payload.currentReality.forEach((r) => lines.push(`- ${r}`))
    lines.push("")
  }

  // Action Cards — the core mobile content
  lines.push("## 🎯 Actions")
  lines.push("")
  for (const card of payload.actions) {
    const check = card.completed ? "x" : " "
    lines.push(`### ${card.directionGlyph} ${card.order}. ${card.title}`)
    lines.push(`- [${check}] **${card.direction.toUpperCase()}** — ${card.completed ? "Done" : "Pending"}`)
    if (card.details.length > 0) {
      card.details.forEach((d) => lines.push(`  - ${d}`))
    }
    lines.push("")
  }

  // Decision Points
  if (payload.decisions.length > 0) {
    lines.push("## ⚡ Decisions Needed")
    lines.push("")
    for (const d of payload.decisions) {
      lines.push(`- [ ] **${d.question}**`)
      if (d.suggestion) {
        lines.push(`  - 💡 ${d.suggestion}`)
      }
    }
    lines.push("")
  }

  // Secondary Intents (collapsed for mobile)
  if (payload.secondaryIntents.length > 0) {
    lines.push("## 📋 Secondary Intents")
    payload.secondaryIntents
      .filter((s) => s.confidence >= 0.8)
      .forEach((s) => lines.push(`- ${s.text} *(${Math.round(s.confidence * 100)}%)*`))
    lines.push("")
  }

  return lines.join("\n")
}

// ── Discovery: find latest .pde/ STC JSONL ───────────────────────

export function findLatestPdePayload(baseDir: string): string | null {
  const pdeDir = join(baseDir, ".pde")
  if (!existsSync(pdeDir)) return null

  const subdirs = readdirSync(pdeDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .reverse()

  for (const dir of subdirs) {
    const full = join(pdeDir, dir)
    const files = readdirSync(full).filter((f) => f.endsWith(".stc.jsonl"))
    if (files.length > 0) {
      return join(full, files[0])
    }
  }
  return null
}

// ── All-in-one: parse latest PDE → mobile markdown ──────────────

export function generateMobileDocument(baseDir: string): {
  payload: MobilePayload
  markdown: string
  sourcePath: string
} | null {
  const stcPath = findLatestPdePayload(baseDir)
  if (!stcPath) return null

  const lines = parseSTCJsonl(stcPath)
  const payload = stcToMobilePayload(lines)
  const markdown = mobilePayloadToMarkdown(payload)

  return { payload, markdown, sourcePath: stcPath }
}
