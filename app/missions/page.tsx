"use client"

/**
 * /missions — every mission on this host, from miadi-run, the connector and SwarmClaw, as one view
 * (`MissionView`, @miadi/llmops/missions): by status, with its team, its episodes, what came back and
 * every session that did its work. A SwarmClaw mission links to SwarmClaw's own page; a connector
 * request links to its approval page; a miadi-run mission's addresses open at their provider, and
 * its `miadi-run show` line is ready to copy. Each Claude session opens in the /tide cockpit, and
 * the cockpit links back here: `?mission=<id>` outlines that mission and scrolls to it, `?q=` fills
 * the search box. For a viewer who may write. jgwill/Miadi#868.
 */

import { useEffect, useMemo, useState } from "react"
import type { MissionView } from "@miadi/llmops/missions"
import { Bot, Layers, Plug, Rocket, Search, Target } from "lucide-react"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { MissionRow } from "@/app/chronicle/components/MissionRow"
import { Chip, COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { readMissionsQuery } from "@/lib/tide-missions"
import { MissionStateGlyph, STATE_GLYPH } from "@/components/tide/mission-state"

interface MissionsListing {
  missions: MissionView[]
  episode_folders?: Record<string, string>
  live_sessions?: string[]
  notes: string[]
  read_at: string
  count: number
  swarmclaw_page?: string
  provider_urls?: Record<string, string>
}

/** Each source's icon and name in the filter (skills/miadi-ui-signature: every action is an icon). */
const SOURCE = {
  all: { icon: Layers, words: "all" },
  "miadi-run": { icon: Rocket, words: "miadi-run" },
  connector: { icon: Plug, words: "connector" },
  factory: { icon: Target, words: "Factory" },
  swarmclaw: { icon: Bot, words: "SwarmClaw" },
} as const

const STATUS_ORDER = ["running", "awaiting_decision", "draft", "paused", "completed", "failed", "cancelled", "budget_exhausted"] as const
type SourceFilter = keyof typeof SOURCE

export default function MissionsPage() {
  const [listing, setListing] = useState<MissionsListing | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [source, setSource] = useState<SourceFilter>("all")
  const [query, setQuery] = useState("")
  // The mission a link names (the cockpit's way back): outlined, and scrolled to once it is drawn.
  const [focus, setFocus] = useState<string | null>(null)

  useEffect(() => {
    const asked = readMissionsQuery(new URLSearchParams(window.location.search))
    setFocus(asked.mission)
    if (asked.query) setQuery(asked.query)
    readApi<MissionsListing>("/api/missions").then((r) => {
      if (r.body) setListing(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [])

  useEffect(() => {
    if (!listing || !focus) return
    document.querySelector(`[data-mission="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: "center" })
  }, [listing, focus])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (listing?.missions ?? []).filter(
      (m) =>
        (source === "all" || m.source === source) &&
        (!q || `${m.title} ${m.id} ${m.teams.join(" ")} ${m.episodes.map((n) => `miadi-chronicle://${n}`).join(" ")} ${m.sessions.map((s) => `${s.id} ${s.tmux ?? ""}`).join(" ")}`.toLowerCase().includes(q))
    )
  }, [listing, source, query])

  const live = useMemo(() => new Set(listing?.live_sessions ?? []), [listing])
  const count = (s: SourceFilter) => (listing?.missions ?? []).filter((m) => s === "all" || m.source === s).length

  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header>
          <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Missions</h1>
          <div style={{ fontSize: 12.5, color: PALETTE.faint }}>
            Missions on this host, with their state, team, episodes and sessions.
          </div>
        </header>
        {state.denied && <Card title="Missions">Seeing missions needs write access to this Miadi.</Card>}
        {state.error && <Card title="Missions">Could not read /api/missions: {state.error}</Card>}
        {listing && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 6 }} role="group" aria-label="Filter by source">
              {(["all", "factory", "miadi-run", "connector", "swarmclaw"] as const).map((s) => {
                const { icon: Icon, words } = SOURCE[s]
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={source === s}
                    onClick={() => setSource(s)}
                    className="miadi-press"
                    style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12, padding: "6px 12px", minHeight: 36, borderRadius: 10, ...(source === s ? { background: "rgba(212, 168, 67, .12)" } : {}), color: source === s ? PALETTE.text : PALETTE.textDim, border: `1px solid ${source === s ? PALETTE.accent : PALETTE.border}` }}
                  >
                    <Icon size={15} strokeWidth={1.9} color={source === s ? PALETTE.accent : PALETTE.faint} aria-hidden />
                    {words}
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.faint }}>{count(s)}</span>
                  </button>
                )
              })}
            </div>
            <label style={{ position: "relative", display: "block" }}>
              <Search size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search missions"
                placeholder="Search missions, teams, sessions"
                style={{ width: "100%", boxSizing: "border-box", background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: "9px 10px 9px 34px", fontSize: 14 }}
              />
            </label>
            {STATUS_ORDER.map((status) => {
              const group = rows.filter((m) => m.status === status)
              if (!group.length) return null
              return (
                <Card key={status} title={`${STATE_GLYPH[status].words} · ${group.length}`} icon={<MissionStateGlyph status={status} size={14} />}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {group.map((m) => (
                      <div
                        key={`${m.source}:${m.id}`}
                        data-mission={m.id}
                        style={m.id === focus ? { outline: `2px solid ${PALETTE.accent}`, outlineOffset: 6, borderRadius: 4 } : undefined}
                      >
                        <MissionRow mission={m} swarmclawPage={listing.swarmclaw_page} folders={listing.episode_folders} providers={listing.provider_urls} live={live} />
                      </div>
                    ))}
                  </div>
                </Card>
              )
            })}
            {!rows.length && <div style={{ fontSize: 12.5, color: PALETTE.faint, fontStyle: "italic" }}>No mission matches.</div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 11, color: PALETTE.faint }}>
              <Chip>read {listing.read_at.slice(0, 16).replace("T", " ")} UTC</Chip>
              {listing.notes.map((n) => (
                <Chip key={n}>{n}</Chip>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
