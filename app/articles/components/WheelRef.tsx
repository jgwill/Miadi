/**
 * WheelRef — renders a miadi-ceremony: or miadi-circle: reference, and
 * WheelList the miadi-chronicle:<N>/ceremonies and /circles lists.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §9 (jgwill/Miadi#680).
 * Receives a view built on the server for THIS reader
 * (app/chronicle/lib/references.tsx); nothing is fetched here.
 *   - hidden: one dashed chip for "not readable" and "not found" alike, with
 *     the author's label when there is one and a link to sign in or sit down
 *   - chip (default) and card (mc.show=card) for a reader the circle admits
 * Cards show no counts of turns, witnesses or members (the circle's
 * hide_engagement_metrics) and no turn text: turns are read on the
 * ceremony's own page. Text colour is inherited, so the same markup reads on
 * an article's light page and on the chronicle room's dark one.
 *
 * Markup note: a reference arrives inside a markdown paragraph, so blocks are
 * spans styled as blocks, as in ChronicleInventory.
 */

import Link from "next/link"
import type { ParsedWheelRef } from "@/app/chronicle/lib/dsl"
import {
  ceremonyTypeLabel,
  wheelRoute,
  type CeremonyView,
  type CircleView,
  type WheelRefView,
} from "@/app/chronicle/lib/wheelRefView"
import type { WheelListKind } from "@/app/chronicle/lib/wheelListRef"

const DIRECTION_BORDER: Record<string, string> = {
  east: "border-yellow-400",
  south: "border-red-400",
  west: "border-blue-400",
  north: "border-gray-400",
}

const INHERIT = { color: "inherit" } as const

function dirBorder(direction?: string): string {
  return DIRECTION_BORDER[direction ?? ""] ?? "border-gray-400"
}

function shorten(text: string, max = 80): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

export interface WheelRefProps {
  parsed: ParsedWheelRef
  /** Undefined when nothing was loaded for this reference (the wheel was unreachable). */
  view?: WheelRefView
}

export function WheelRef({ parsed, view }: WheelRefProps) {
  const label = parsed.options.label
  const card = parsed.options.show === "card"

  if (!view || !view.readable) {
    const ambiguous = view && !view.readable && view.ambiguous
    return (
      <span
        className="not-prose inline-flex items-center gap-1 rounded-full border border-dashed border-gray-400 px-2 py-0.5 text-xs"
        data-miadi-uri={parsed.uri}
        data-miadi-resolved="false"
        data-miadi-private="true"
      >
        <Link href={view?.route ?? wheelRoute(parsed.kind, parsed.id)} className="no-underline" style={INHERIT}>
          ⟐ {label || `a ${parsed.kind}`} ·{" "}
          {ambiguous ? "more than one ceremony starts with this id" : "sign in or take your seat to see it"}
        </Link>
      </span>
    )
  }

  return view.kind === "ceremony" ? (
    <CeremonyRef parsed={parsed} view={view} label={label} card={card} />
  ) : (
    <CircleRef parsed={parsed} view={view} label={label} card={card} />
  )
}

function CeremonyRef({ parsed, view, label, card }: { parsed: ParsedWheelRef; view: CeremonyView; label?: string; card: boolean }) {
  const kindLabel = ceremonyTypeLabel(view.type)
  const data = { "data-miadi-uri": parsed.uri, "data-miadi-ceremony": view.id, "data-miadi-resolved": "true" }

  if (!card) {
    return (
      <Link
        href={view.route}
        className={`not-prose inline-flex items-center gap-1 rounded-full border ${dirBorder(view.direction)} px-2 py-0.5 text-xs font-medium no-underline`}
        style={INHERIT}
        title={view.intentions.join(" · ")}
        {...data}
      >
        <span className="font-mono">⟐ {kindLabel}</span> {label || shorten(view.intentions[0] ?? view.id)}
        {view.closed ? " · closed" : ""}
      </Link>
    )
  }

  return (
    <span className={`not-prose my-4 block rounded-lg border border-l-4 ${dirBorder(view.direction)} px-4 py-3`} {...data}>
      <span className="block font-mono text-xs uppercase">
        ⟐ {kindLabel} · {view.direction} · {view.closed ? "closed" : "open"}
      </span>
      {label && <span className="mt-1 block font-semibold">{label}</span>}
      <span className="mt-1 block">
        {view.intentions.map((intention, i) => (
          <span key={i} className="block">
            {intention}
          </span>
        ))}
      </span>
      <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <Link href={view.route} className="underline" style={INHERIT}>
          Enter the ceremony
        </Link>
        {view.episode && (
          <Link href={view.episode.route} className="underline" style={INHERIT}>
            {view.episode.number !== undefined ? `Episode ${view.episode.number}` : view.episode.path}
          </Link>
        )}
        {view.circle && (
          <Link href={view.circle.route} className="underline" style={INHERIT}>
            {view.circle.name}
          </Link>
        )}
      </span>
    </span>
  )
}

function CircleRef({ parsed, view, label, card }: { parsed: ParsedWheelRef; view: CircleView; label?: string; card: boolean }) {
  const data = { "data-miadi-uri": parsed.uri, "data-miadi-circle": view.id, "data-miadi-resolved": "true" }

  if (!card) {
    return (
      <Link
        href={view.route}
        className={`not-prose inline-flex items-center gap-1 rounded-full border ${dirBorder(view.direction)} px-2 py-0.5 text-xs font-medium no-underline`}
        style={INHERIT}
        title={view.intention ?? view.name}
        {...data}
      >
        <span className="font-mono">⟐ circle</span> {label || view.name}
        {view.active ? "" : " · inactive"}
      </Link>
    )
  }

  const meta = [view.circleType?.replace(/_/g, " "), view.direction, view.active ? "active" : "inactive"].filter(Boolean)
  return (
    <span className={`not-prose my-4 block rounded-lg border border-l-4 ${dirBorder(view.direction)} px-4 py-3`} {...data}>
      <span className="block font-mono text-xs uppercase">⟐ circle · {meta.join(" · ")}</span>
      <span className="mt-1 block font-semibold">{label || view.name}</span>
      {label && label !== view.name && <span className="block text-xs">{view.name}</span>}
      {view.intention && <span className="mt-1 block">{view.intention}</span>}
      <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <Link href={view.route} className="underline" style={INHERIT}>
          Enter the circle
        </Link>
        {view.openHref && (
          <Link href={view.openHref} className="underline" style={INHERIT}>
            Open a ceremony here
          </Link>
        )}
      </span>
    </span>
  )
}

export interface WheelListProps {
  uri: string
  kind: WheelListKind
  /** "ep 349", or the path as written when the episode did not resolve. */
  episodeLabel: string
  resolved: boolean
  /** What this reader may see, already filtered on the server. */
  views: WheelRefView[]
  signedIn: boolean
}

export function WheelList({ uri, kind, episodeLabel, resolved, views, signedIn }: WheelListProps) {
  // An episode for the community does not resolve for a visitor, and it exists. The words are the same for one that
  // does not, so they tell a visitor nothing of which it is.
  const empty = !signedIn
    ? "sign in or take your seat to see what it holds"
    : resolved
      ? `no ${kind} you can see`
      : "no such episode"
  return (
    <span className="not-prose my-4 block rounded-lg border border-gray-400 px-4 py-3" data-miadi-uri={uri} data-miadi-resolved={String(resolved)}>
      <span className="block font-mono text-xs uppercase">
        ⟐ {episodeLabel} · {kind}
      </span>
      {views.length === 0 ? (
        <span className="mt-1 block text-sm">{empty}</span>
      ) : (
        views.map((view) => (
          <span key={view.id} className="mt-1 block">
            <WheelRef
              parsed={{ uri: `miadi-${view.kind}:${view.id}`, canonical: `miadi-${view.kind}:${view.id}`, kind: view.kind, id: view.id, query: {}, options: {} }}
              view={view}
            />
          </span>
        ))
      )}
    </span>
  )
}
