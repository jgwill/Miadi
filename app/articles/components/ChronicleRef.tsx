/**
 * ChronicleRef — renders a miadi-chronicle:// reference inside article prose.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §2–3. Receives a pre-computed
 * resolution (pages resolve server-side against the catalog; no client
 * fetching). Two shapes:
 *   - chip (default): inline, direction-colored `⟐ ep NNN · label` link
 *   - card (mc.show=card): block card with title, date, direction, theme
 * Unresolved references degrade to a muted broken-reference chip — the DSL
 * rule is graceful degradation, never a hard error.
 */

import Link from "next/link"
import type { ReactNode } from "react"
import type { ChronicleResolution } from "@/app/chronicle/lib/resolveRef"
import type { ParsedChronicleUri } from "@/app/chronicle/lib/dsl"

const DIRECTION_CLASSES: Record<string, string> = {
  east: "border-yellow-400 text-yellow-700 dark:text-yellow-300",
  south: "border-red-400 text-red-700 dark:text-red-300",
  west: "border-blue-400 text-blue-700 dark:text-blue-300",
  north: "border-gray-400 text-gray-700 dark:text-gray-200",
}

export interface ChronicleRefProps {
  parsed: ParsedChronicleUri
  resolution: ChronicleResolution
  children?: ReactNode
}

export function ChronicleRef({ parsed, resolution, children }: ChronicleRefProps) {
  const { target, waypoints } = resolution
  const show = parsed.options.show ?? "chip"
  const label = parsed.options.label || children || parsed.episodePath
  const highlight = parsed.options.highlight === "true"

  if (!target.resolved) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-400 px-2 py-0.5 text-xs text-gray-500"
        title={`Unresolved chronicle reference: ${parsed.uri}`}
        data-miadi-uri={parsed.uri}
        data-miadi-resolved="false"
      >
        ⟐ {label} <span className="opacity-60">(unresolved)</span>
      </span>
    )
  }

  const dirClass = DIRECTION_CLASSES[target.direction ?? ""] ?? DIRECTION_CLASSES.east
  const epBadge = target.number !== undefined ? `ep ${String(target.number).padStart(3, "0")}` : target.name

  if (show === "card") {
    return (
      <Link
        href={target.route!}
        className={`not-prose my-4 block rounded-lg border-l-4 ${dirClass} bg-gray-50 px-4 py-3 no-underline shadow-sm transition hover:shadow-md dark:bg-gray-900 ${highlight ? "ring-2 ring-current" : ""}`}
        data-miadi-uri={parsed.uri}
        data-miadi-episode={target.name}
        data-miadi-resolved="true"
      >
        <span className={`font-mono text-xs uppercase ${dirClass}`}>⟐ {epBadge} · {target.direction}</span>
        {/* SPEC §3: label overrides the display; catalog title demotes to meta. */}
        <span className="mt-1 block font-semibold text-gray-900 dark:text-gray-100">
          {parsed.options.label || target.title}
        </span>
        <span className="mt-0.5 block text-xs text-gray-500">
          {parsed.options.label && parsed.options.label !== target.title ? `${target.title} · ` : ""}
          {target.date}
          {target.theme ? ` · ${target.theme}` : ""}
          {waypoints.length > 0 &&
            ` · via ${waypoints.map((w) => (w.number !== undefined ? `ep ${w.number}` : w.segment)).join(" → ")}`}
        </span>
      </Link>
    )
  }

  return (
    <Link
      href={target.route!}
      className={`inline-flex items-center gap-1 rounded-full border ${dirClass} px-2 py-0.5 text-xs font-medium no-underline transition hover:bg-gray-100 dark:hover:bg-gray-800 ${highlight ? "ring-1 ring-current" : ""}`}
      title={`${target.title ?? target.name}${target.date ? ` (${target.date})` : ""}`}
      data-miadi-uri={parsed.uri}
      data-miadi-episode={target.name}
      data-miadi-resolved="true"
    >
      <span className="font-mono">⟐ {epBadge}</span> {label}
    </Link>
  )
}
