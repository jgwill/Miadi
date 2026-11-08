/**
 * ChronicleInventory — renders a miadi-chronicle:// inventory reference as a
 * block: the infrastructure census an episode holds, in two layers.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. Receives pre-computed
 * resolution + pre-loaded inventory (pages load server-side; no client
 * fetching — same rule as ChronicleRef). The modality achieved is named on
 * the block: `relational` (vessel census + wheel nodes), `standalone`
 * (vessel only), `wheel-only`, or an unresolved/empty degradation chip.
 *
 * Markup note: the reference arrives inside a markdown paragraph, so the
 * whole block is phrasing-valid — spans styled as blocks, a grid instead of
 * a table — mirroring how ChronicleRef's card ships a block-styled anchor.
 */

import Link from "next/link"
import type { ChronicleResolution } from "@/app/chronicle/lib/resolveRef"
import type { ParsedChronicleUri } from "@/app/chronicle/lib/dsl"
import type { EpisodeInventory } from "@/app/chronicle/lib/inventory"

const DIRECTION_CLASSES: Record<string, string> = {
  east: "border-yellow-400 text-yellow-700 dark:text-yellow-300",
  south: "border-red-400 text-red-700 dark:text-red-300",
  west: "border-blue-400 text-blue-700 dark:text-blue-300",
  north: "border-gray-400 text-gray-700 dark:text-gray-200",
}

const MODALITY_LABEL: Record<EpisodeInventory["modality"], string> = {
  relational: "relational — vessel census + medicine wheel",
  standalone: "standalone — vessel census only, wheel unreachable",
  "wheel-only": "wheel-only — no census in the vessel",
  none: "no inventory recorded",
}

export interface ChronicleInventoryProps {
  parsed: ParsedChronicleUri
  resolution: ChronicleResolution
  inventory?: EpisodeInventory
}

function portsLabel(ports?: { port: number; bind?: string }[]): string {
  if (!ports || ports.length === 0) return "—"
  return ports.map((p) => `${p.bind && p.bind !== "*" ? "" : "*:"}${p.port}`).join(", ")
}

export function ChronicleInventory({ parsed, resolution, inventory }: ChronicleInventoryProps) {
  const { target } = resolution

  if (!target.resolved || !inventory || inventory.modality === "none") {
    const reason = !target.resolved ? "unresolved" : "no inventory recorded"
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-400 px-2 py-0.5 text-xs text-gray-500"
        title={`Chronicle inventory reference: ${parsed.uri} (${reason})`}
        data-miadi-uri={parsed.uri}
        data-miadi-resolved={String(target.resolved)}
      >
        ⟐ inventory · {parsed.episodePath} <span className="opacity-60">({reason})</span>
      </span>
    )
  }

  const dirClass = DIRECTION_CLASSES[target.direction ?? ""] ?? DIRECTION_CLASSES.east
  const epBadge = target.number !== undefined ? `ep ${String(target.number).padStart(3, "0")}` : target.name
  const { artifact, wheel } = inventory
  const kinds = new Map<string, number>()
  for (const e of artifact.entries) kinds.set(e.kind ?? "other", (kinds.get(e.kind ?? "other") ?? 0) + 1)
  const smdfCount = artifact.entries.reduce((n, e) => n + (e.smdf_files?.length ?? 0), 0)

  return (
    <span
      className={`not-prose my-6 block rounded-lg border-l-4 ${dirClass} bg-gray-50 shadow-sm dark:bg-gray-900`}
      data-miadi-uri={parsed.uri}
      data-miadi-episode={target.name}
      data-miadi-resolved="true"
      data-miadi-inventory-modality={inventory.modality}
    >
      <span className="block px-4 py-3">
        <span className={`font-mono text-xs uppercase ${dirClass}`}>
          ⟐ {epBadge} · infrastructure inventory
        </span>
        <span className="mt-1 block font-semibold text-gray-900 dark:text-gray-100">
          {parsed.options.label || `The running world of ${target.title ?? target.name}`}
        </span>
        <span className="mt-0.5 block text-xs text-gray-500">
          {MODALITY_LABEL[inventory.modality]}
          {artifact.generatedAt ? ` · census ${artifact.generatedAt}` : ""}
          {wheel.reachable ? ` · ${wheel.nodeCount} service nodes on the wheel` : ""}
        </span>
      </span>

      {artifact.entries.length > 0 && (
        <span className="block border-t border-gray-200 px-4 py-2 dark:border-gray-800">
          <span className="block text-xs text-gray-500">
            {artifact.entries.length} services —{" "}
            {[...kinds.entries()].map(([k, n]) => `${k} ${n}`).join(" · ")} · {smdfCount} state
            machine bindings
          </span>
          <span className="mt-2 block overflow-x-auto">
            <span className="grid min-w-[32rem] grid-cols-[2fr_1fr_1fr_6rem] gap-x-3 text-xs">
              <span className="py-1 font-medium text-gray-500">service</span>
              <span className="py-1 font-medium text-gray-500">kind</span>
              <span className="py-1 font-medium text-gray-500">ports</span>
              <span className="py-1 font-medium text-gray-500">state machine</span>
              {artifact.entries.map((e) => (
                <span key={e.name} className="contents text-gray-800 dark:text-gray-200">
                  <span className="border-t border-gray-100 py-1 dark:border-gray-800">{e.name}</span>
                  <span className="border-t border-gray-100 py-1 font-mono dark:border-gray-800">
                    {e.kind ?? "—"}
                  </span>
                  <span className="border-t border-gray-100 py-1 font-mono dark:border-gray-800">
                    {portsLabel(e.ports)}
                  </span>
                  <span className="border-t border-gray-100 py-1 font-mono dark:border-gray-800">
                    {e.smdf_files && e.smdf_files.length > 0 ? `✓ ${e.smdf_files.length}` : "—"}
                  </span>
                </span>
              ))}
            </span>
          </span>
        </span>
      )}

      {wheel.reachable && wheel.nodes.length > 0 && (
        <span className="block border-t border-gray-200 px-4 py-2 dark:border-gray-800">
          <span className="block text-xs text-gray-500">
            the relational layer — {wheel.nodeCount} service nodes, métis carried
          </span>
          <span className="mt-2 block space-y-2">
            {wheel.nodes.map((n) => (
              <span key={n.id} className="block text-xs">
                <span className="font-medium text-gray-800 dark:text-gray-200">{n.name}</span>
                {n.ports.length > 0 && (
                  <span className="ml-2 font-mono text-gray-500">{portsLabel(n.ports)}</span>
                )}
                {n.metisNotes.length > 0 && (
                  <span className="mt-0.5 block text-gray-500">{n.metisNotes[0]}</span>
                )}
              </span>
            ))}
          </span>
        </span>
      )}

      {target.route && (
        <span className="block border-t border-gray-200 px-4 py-2 dark:border-gray-800">
          <Link href={target.route} className={`text-xs no-underline hover:underline ${dirClass}`}>
            enter the episode room →
          </Link>
        </span>
      )}
    </span>
  )
}
