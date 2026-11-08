/**
 * Catalog entries as the lineage web's episodes and edges
 * (`LineageWeb` from `@medicine-wheel/graph-viz`, jgwill/medicine-wheel#162).
 *
 * Pure and serializable: the explorer runs it in the browser, an episode's
 * page runs it on the server and hands the result to its room.
 */

import type { LineageWebEdge, LineageWebEpisode } from "@medicine-wheel/graph-viz"
import type { ChronicleEntryView } from "./types"
import { DIRECTIONS, THEMES } from "./theme"

export interface ChronicleLineage {
  /** In chronicle order: date, then number. */
  episodes: LineageWebEpisode[]
  /** Every relation whose two ends are both among the entries. */
  edges: LineageWebEdge[]
}

export function toLineageWeb(entries: readonly ChronicleEntryView[]): ChronicleLineage {
  const sorted = [...entries].sort((a, b) => {
    const d = (a.date ?? "").localeCompare(b.date ?? "")
    if (d !== 0) return d
    return (a.number ?? 0) - (b.number ?? 0)
  })
  const names = new Set(sorted.map((e) => e.name))
  const episodes: LineageWebEpisode[] = sorted.map((e) => ({
    id: e.name,
    label: e.numStr,
    title: e.title,
    direction: e.direction,
    ...(e.date ? { date: e.date } : {}),
    thread: e.theme,
    caption: `${DIRECTIONS[e.direction].label} · ${THEMES[e.theme]?.label ?? e.theme}`,
  }))
  const edges: LineageWebEdge[] = []
  for (const e of sorted) {
    for (const r of e.relations) {
      if (!r.targetName || !names.has(r.targetName)) continue
      edges.push({
        from: e.name,
        to: r.targetName,
        kind: r.kind === "continues-from" ? "continuation" : "relation",
        ...(r.text ? { words: r.text } : {}),
      })
    }
  }
  return { episodes, edges }
}
