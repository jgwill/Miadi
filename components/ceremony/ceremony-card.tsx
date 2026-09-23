"use client"

/**
 * One ceremony as a card, leading with what it is about (its intention, else
 * its research context, its episode, its circle; `ceremonyHeadline`) rather
 * than its type alone, with its episode and circle as doors. Tap to unfold its
 * intentions, participants and medicines. Controlled (`expanded` + `onToggle`)
 * or on its own. For compact rows inside another card, use CeremonyList.
 */

import { useId, useState } from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { CEREMONY_ICONS, DIRECTION_COLORS, type CeremonyType, type DirectionName } from "@medicine-wheel/ontology-core"
import {
  ceremonyHeadline,
  ceremonyTypeLabel,
  episodeNumber,
  participantName,
  type CeremonyContext,
  type CeremonyRecord,
} from "@/lib/ceremony-view"
import { CircleChip, CountChip, DetailBlock, DirectionMark, EpisodeChip, Sep, StatePill, WhenLabel } from "./ceremony-parts"

export type CeremonyCardRecord = CeremonyRecord & { medicines_used?: string[] }

export interface CeremonyCardProps {
  ceremony: CeremonyCardRecord
  /** Its episode's title and its circle's name, when the list knows them (`contextFor`). */
  context?: CeremonyContext
  /** A closing in view names this ceremony. */
  closed?: boolean
  expanded?: boolean
  onToggle?: () => void
  /** Map a participant id to a name (`participantName` with the list context). Never shows a bare wheel id. */
  nameOf?: (id: string) => string
}

export function CeremonyCard({ ceremony: c, context = {}, closed = false, expanded, onToggle, nameOf = (id) => participantName(id, undefined) }: CeremonyCardProps) {
  const [ownExpanded, setOwnExpanded] = useState(false)
  const open = expanded ?? ownExpanded
  const toggle = onToggle ?? (() => setOwnExpanded((v) => !v))
  const detailsId = useId()

  const intentions = c.intentions ?? []
  const participants = c.participants ?? []
  const medicines = c.medicines_used ?? []
  const headline = ceremonyHeadline(c, context)
  const color = DIRECTION_COLORS[c.direction as DirectionName]
  const more = intentions.filter((s) => s.trim()).length - (headline.source === "intention" ? 1 : 0)
  const epNumber = context.episode?.number ?? episodeNumber(c.episode_path)
  const episodeLabel = headline.source === "episode" && epNumber !== undefined ? `Episode ${epNumber}` : headline.episode
  const hasChips = Boolean(c.episode_path || c.circle_id || participants.length || medicines.length)

  return (
    <article
      className="border rounded-lg bg-card overflow-hidden hover:border-ring/50 transition-colors"
      style={{ borderLeftColor: color, borderLeftWidth: 4 }}
    >
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={detailsId}
        className="w-full text-left px-4 pt-4 pb-3 flex items-start gap-3"
      >
        <span className="text-2xl leading-none mt-0.5 shrink-0" aria-hidden="true">
          {CEREMONY_ICONS[c.type as CeremonyType] ?? "🪶"}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-sm font-medium leading-snug line-clamp-2 ${headline.source === "type" ? "text-muted-foreground" : ""}`}
            title={headline.title}
          >
            {headline.title}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
            {headline.source !== "type" && headline.source !== "circle" && (
              <>
                <span>{ceremonyTypeLabel(c.type)}</span>
                <Sep />
              </>
            )}
            <DirectionMark direction={c.direction} />
            <Sep />
            <WhenLabel iso={c.timestamp} />
            {more > 0 && (
              <>
                <Sep />
                <span>+{more} intention{more !== 1 ? "s" : ""}</span>
              </>
            )}
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {closed && <StatePill>closed</StatePill>}
          <ChevronDown size={16} className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </span>
      </button>

      {hasChips && (
        <div className="px-4 pb-3 pl-[3.25rem] flex flex-wrap gap-1.5">
          {c.episode_path && episodeLabel && <EpisodeChip episodePath={c.episode_path} label={episodeLabel} title={headline.episode} />}
          {c.circle_id && <CircleChip circleId={c.circle_id} name={context.circle?.name} />}
          <CountChip glyph="👥" count={participants.length} noun="participant" />
          <CountChip glyph="🌿" count={medicines.length} noun="medicine" title={medicines.join(", ")} />
        </div>
      )}

      {open && (
        <div id={detailsId} className="px-4 pb-4 space-y-3 border-t pt-3">
          <Link href={`/ceremony/${encodeURIComponent(c.id)}`} className="inline-block text-sm underline">
            Enter this ceremony →
          </Link>
          {intentions.length > 0 && (
            <DetailBlock label="Intentions">
              {intentions.map((int, i) => (
                <p key={i} className="text-sm">{int}</p>
              ))}
            </DetailBlock>
          )}
          {participants.length > 0 && (
            <DetailBlock label="Participants">
              <div className="flex flex-wrap gap-1">
                {participants.map((p) => (
                  <span key={p} className="px-2 py-0.5 rounded bg-secondary text-xs">{nameOf(p)}</span>
                ))}
              </div>
            </DetailBlock>
          )}
          {medicines.length > 0 && (
            <DetailBlock label="Medicines">
              <div className="flex flex-wrap gap-1">
                {medicines.map((m) => (
                  <span key={m} className="px-2 py-0.5 rounded bg-secondary text-xs">🌿 {m}</span>
                ))}
              </div>
            </DetailBlock>
          )}
          {c.research_context && (
            <DetailBlock label="Research Context">
              <p className="text-sm">{c.research_context}</p>
            </DetailBlock>
          )}
        </div>
      )}
    </article>
  )
}
