"use client"

import { useId, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight, CircleDot, Flame, Hourglass, Sunrise, Sunset, Users, UsersRound, Wind, type LucideIcon } from "lucide-react"
import { OJIBWE_NAMES, type DirectionName } from "@medicine-wheel/ontology-core"
import {
  ceremonyHeadline,
  ceremonyTypeLabel,
  contextFor,
  episodeNumber,
  formatDuration,
  formatWhen,
  holdCeremonies,
  type CeremonyListContext,
  type CeremonyRecord,
  type HeldCeremony,
} from "@/lib/ceremony-view"
import styles from "./ceremony-list.module.css"

const TYPE_ICONS: Record<string, LucideIcon> = {
  talking_circle: UsersRound,
  opening: Sunrise,
  closing: Sunset,
  smudging: Wind,
  spirit_feeding: Flame,
}

const DIRECTION_LABELS: Record<string, string> = { east: "East", south: "South", west: "West", north: "North" }

export interface CeremonyListProps {
  /** Ceremony records as the wheel returns them, closings included; they are folded into what they close. */
  ceremonies: readonly CeremonyRecord[]
  /** `auto` follows the app theme; `night` is for a surface that is always dark (the chronicle room). */
  tone?: "auto" | "night"
  /** Rows shown before "Show more". Open ceremonies are always among them. */
  limit?: number
  /** Show the episode number in each row (for lists that span episodes). */
  showEpisode?: boolean
  /** Hide the "N ceremonies · N open" line. */
  hideSummary?: boolean
  emptyText?: string
  /** Episode titles and circle names from the list answer, so each row can say what its ceremony is about. */
  context?: CeremonyListContext
}

/**
 * The ceremonies a place holds (an episode, a circle), each one a door into
 * `/ceremony/[id]`. Open ceremonies come first and are the only ones that
 * glow; a closed one says how long it was held. jgwill/Miadi#648.
 */
export function CeremonyList({ ceremonies, tone = "auto", limit = 5, showEpisode = false, hideSummary = false, emptyText = "No ceremony has been held here yet.", context }: CeremonyListProps) {
  const held = useMemo(() => holdCeremonies(ceremonies), [ceremonies])
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const openCount = held.filter((h) => h.open).length
  // Never hide an open ceremony, and never hide a single row behind a button.
  const keep = Math.max(limit, openCount)
  const cut = held.length - keep > 1 ? keep : held.length
  const visible = expanded ? held : held.slice(0, cut)
  const hidden = held.length - cut

  return (
    <div className={styles.root} data-tone={tone === "night" ? "night" : undefined}>
      {held.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <>
          {!hideSummary && (
            <p className={styles.summary}>
              <span>
                <strong>{held.length}</strong> {held.length === 1 ? "ceremony" : "ceremonies"}
              </span>
              {openCount > 0 && (
                <>
                  <span className={styles.sep} aria-hidden="true">·</span>
                  <span className={styles.summaryLive}>
                    <span className={styles.dot} aria-hidden="true" />
                    {openCount} open now
                  </span>
                </>
              )}
            </p>
          )}
          <ul className={styles.list} id={listId}>
            {visible.map((h) => (
              <li key={h.ceremony.id} className={styles.item}>
                <CeremonyRow held={h} showEpisode={showEpisode} context={context} />
              </li>
            ))}
          </ul>
          {hidden > 0 && (
            <button type="button" className={styles.more} aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded((v) => !v)}>
              <ChevronDown size={14} aria-hidden="true" />
              {expanded ? "Show fewer" : `Show ${hidden} more`}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function CeremonyRow({ held, showEpisode, context }: { held: HeldCeremony; showEpisode: boolean; context?: CeremonyListContext }) {
  const { ceremony, open, durationMs } = held
  const Icon = TYPE_ICONS[ceremony.type] ?? CircleDot
  const typeLabel = ceremonyTypeLabel(ceremony.type)
  const around = contextFor(ceremony, context)
  const headline = ceremonyHeadline(ceremony, around)
  // The circle it was held in, unless the title already names it.
  const circle = headline.source !== "circle" ? around.circle?.name : undefined
  const title = headline.title
  // The type is its own meta item unless the title already says it.
  const typeInMeta = headline.source !== "type" && headline.source !== "circle"
  const direction = DIRECTION_LABELS[ceremony.direction] ?? ceremony.direction
  const ojibwe = OJIBWE_NAMES[ceremony.direction as DirectionName]
  const when = formatWhen(ceremony.timestamp)
  const present = ceremony.participants?.length ?? 0
  const ep = showEpisode && ceremony.episode_path
    ? (headline.source === "episode" ? `ep ${episodeNumber(ceremony.episode_path) ?? ""}`.trim() : headline.episode)
    : undefined

  return (
    <Link href={`/ceremony/${encodeURIComponent(ceremony.id)}`} className={styles.row} data-direction={ceremony.direction} data-open={open}>
      <span className={styles.seal} data-open={open} aria-hidden="true">
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <span className={styles.body}>
        <span className={styles.head}>
          <span className={styles.title} title={title}>{title}</span>
          {open ? (
            <span className={`${styles.badge} ${styles.badgeOpen}`}>
              <span className={styles.dot} aria-hidden="true" />
              Open
            </span>
          ) : (
            <span className={`${styles.badge} ${styles.badgeClosed}`}>Closed</span>
          )}
        </span>
        <span className={styles.meta}>
          {typeInMeta && <span>{typeLabel}</span>}
          <span className={styles.direction} title={ojibwe}>
            <span className={styles.directionDot} aria-hidden="true" />
            {direction}
            {ojibwe && <span className={styles.srOnly}> ({ojibwe})</span>}
          </span>
          <time dateTime={ceremony.timestamp} title={when.full} suppressHydrationWarning>
            {when.label}
          </time>
          {durationMs !== undefined && (
            <span className={styles.metaIcon} title={`Held ${formatDuration(durationMs)}`}>
              <Hourglass size={12} aria-hidden="true" />
              <span className={styles.srOnly}>held </span>
              {formatDuration(durationMs)}
            </span>
          )}
          {present > 0 && (
            <span className={styles.metaIcon} title={`${present} present`}>
              <Users size={12} aria-hidden="true" />
              {present}
              <span className={styles.srOnly}> present</span>
            </span>
          )}
          {circle && <span className={styles.episode} title={`Held in ${circle}`}><span aria-hidden="true">⭕ </span>{circle}</span>}
          {ep && <span className={styles.episode} title={headline.episode}>{ep}</span>}
        </span>
      </span>
      <ChevronRight className={styles.chevron} size={16} aria-hidden="true" />
    </Link>
  )
}
