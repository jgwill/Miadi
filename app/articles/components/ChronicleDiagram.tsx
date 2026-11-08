/**
 * ChronicleDiagram — renders a miadi-chronicle:// diagram reference as a card:
 * the state machine an episode holds, addressed by name.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. Pre-computed resolution +
 * pre-loaded diagram (server-side, no client fetching). Phrasing-valid
 * span-based markup — it renders inside a paragraph, like ChronicleInventory.
 * A resolved episode whose diagram is missing renders as an INVITATION, not
 * an error: naming a missing diagram is how an episode's first one is born.
 * The marks people and agents left on the drawing (smcraft Spec 83) are
 * counted under it; they are read and answered on the loom.
 */

import Link from "next/link"
import type { ChronicleResolution } from "@/app/chronicle/lib/resolveRef"
import type { ParsedChronicleUri } from "@/app/chronicle/lib/dsl"
import type { EpisodeDiagram } from "@/app/chronicle/lib/diagram"

const DIRECTION_CLASSES: Record<string, string> = {
  east: "border-yellow-400 text-yellow-700 dark:text-yellow-300",
  south: "border-red-400 text-red-700 dark:text-red-300",
  west: "border-blue-400 text-blue-700 dark:text-blue-300",
  north: "border-gray-400 text-gray-700 dark:text-gray-200",
}

export interface ChronicleDiagramProps {
  parsed: ParsedChronicleUri
  resolution: ChronicleResolution
  diagram?: EpisodeDiagram
}

export function ChronicleDiagram({ parsed, resolution, diagram }: ChronicleDiagramProps) {
  const { target } = resolution

  if (!target.resolved || !diagram) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-400 px-2 py-0.5 text-xs text-gray-500"
        title={`Chronicle diagram reference: ${parsed.uri} (unresolved)`}
        data-miadi-uri={parsed.uri}
        data-miadi-resolved="false"
      >
        ⟐ diagram · {parsed.episodePath} <span className="opacity-60">(unresolved)</span>
      </span>
    )
  }

  const dirClass = DIRECTION_CLASSES[target.direction ?? ""] ?? DIRECTION_CLASSES.east
  const epBadge = target.number !== undefined ? `ep ${String(target.number).padStart(3, "0")}` : target.name
  // The loom's address as a browser reaches it. Unset, there is no link to a loom: one on
  // 127.0.0.1 opens only on the host, and the room draws the diagram for everyone else.
  const loom = process.env.STATELOOM_CANVAS_URL?.trim().replace(/\/$/, "")
  const canvasUrl = loom ? `${loom}/?doc=${encodeURIComponent(diagram.path)}` : null

  return (
    <span
      className={`not-prose my-6 block rounded-lg border-l-4 ${dirClass} bg-gray-50 shadow-sm dark:bg-gray-900`}
      data-miadi-uri={parsed.uri}
      data-miadi-episode={target.name}
      data-miadi-resolved="true"
      data-miadi-diagram={diagram.name}
      data-miadi-diagram-found={String(diagram.found)}
    >
      <span className="block px-4 py-3">
        <span className={`font-mono text-xs uppercase ${dirClass}`}>
          ⟐ {epBadge} · state machine
        </span>
        <span className="mt-1 block font-semibold text-gray-900 dark:text-gray-100">
          {parsed.options.label || diagram.machineName || diagram.name}
        </span>
        <span className="mt-0.5 block text-xs text-gray-500">
          {diagram.found && diagram.counts
            ? `${diagram.counts.states} states · ${diagram.counts.events} events · ${diagram.counts.transitions} transitions`
            : "not yet drawn — naming it is how an episode's first diagram is born"}
        </span>
        {diagram.marks && diagram.marks.total > 0 && (
          <span className="mt-0.5 block text-xs text-gray-500" data-miadi-diagram-marks={diagram.marks.total}>
            {diagram.marks.total} mark{diagram.marks.total === 1 ? "" : "s"} on the drawing
            {diagram.marks.waiting > 0 && ` · ${diagram.marks.waiting} waiting for an agent`}
            {diagram.marks.questions > 0 && ` · ${diagram.marks.questions} question${diagram.marks.questions === 1 ? "" : "s"} for a person`}
          </span>
        )}
      </span>

      <span className="block border-t border-gray-200 px-4 py-2 dark:border-gray-800">
        <span className="block font-mono text-[11px] text-gray-500">{parsed.uri}</span>
        <span className="mt-0.5 block truncate font-mono text-[11px] text-gray-400" title={diagram.path}>
          {diagram.path}
        </span>
      </span>

      <span className="block border-t border-gray-200 px-4 py-2 dark:border-gray-800">
        {diagram.found && target.route && (
          <Link href={`${target.route}#diagrams`} className={`mr-4 text-xs no-underline hover:underline ${dirClass}`}>
            see it drawn, with its marks →
          </Link>
        )}
        {diagram.found && canvasUrl && (
          <a
            href={canvasUrl}
            className={`mr-4 text-xs no-underline hover:underline ${dirClass}`}
            target="_blank"
            rel="noreferrer"
          >
            open on the loom ⇄
          </a>
        )}
        {target.route && (
          <Link href={target.route} className={`text-xs no-underline hover:underline ${dirClass}`}>
            enter the episode room →
          </Link>
        )}
      </span>
    </span>
  )
}
