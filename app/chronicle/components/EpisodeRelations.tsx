"use client"

/**
 * What the walks an episode keeps relate to that episode, gathered from their registrations at the time of reading
 * (Guillaume's brief of 2026-11-26): each relation with its label, the walk it comes from and its timeframes, grouped
 * by the heading its label opens with ("SharedSpark possibility") or else by its kind. Nothing is copied into the
 * episode, so a corrected record is seen here as corrected. Shown to those who see the episode's registrations;
 * nothing is shown otherwise, or when no walk relates anything here. Read from `GET …/episodes/<ref>/relations`.
 * Ref: jgwill/Miadi#1102.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Clapperboard, Film, Link2 } from "lucide-react"
import { FONT_MONO, PALETTE } from "../lib/theme"
import { Card } from "./Card"
import { ROW_CLASS } from "./Reference"

interface Timeframe {
  start: string
  end?: string
}

interface Gathered {
  walk: { screenwalk: string; reference: string; title: string; video_url: string; duration: string | null }
  relation: { id: string; kind: string; target: string; label?: string; note?: string; by: string; at: string }
  words: string
  group: string
  text: string
  timeframes: Timeframe[]
  note: string
}

const ICON = { flex: "0 0 auto" } as const
const LINK = { alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontFamily: FONT_MONO, fontSize: 12, gap: 5, minHeight: 34, textDecoration: "none" } as const

/** `12:31` or `1:02:03` → seconds. */
function seconds(at: string): number | null {
  if (!/^\d{1,2}(?::\d{2}){1,2}$/.test(at)) return null
  return at.split(":").reduce((total, part) => total * 60 + Number(part), 0)
}

/** The video's page, starting at a moment. */
function videoAt(url: string, at: string): string {
  const s = seconds(at)
  try {
    const u = new URL(url)
    if (s !== null) u.searchParams.set("t", `${s}s`)
    return u.toString()
  } catch {
    return url
  }
}

/** Groups in the order a hunter reads them: those a label names, the largest first, then those named by kind. */
function grouped(items: Gathered[]): { name: string; byKind: boolean; items: Gathered[] }[] {
  const map = new Map<string, { name: string; byKind: boolean; items: Gathered[] }>()
  for (const item of items) {
    const byKind = item.group === item.words
    const key = `${byKind ? "k" : "h"}:${item.group}`
    const g = map.get(key) ?? { name: byKind ? `${item.words.charAt(0).toUpperCase()}${item.words.slice(1)} this episode` : item.group, byKind, items: [] }
    g.items.push(item)
    map.set(key, g)
  }
  return [...map.values()].sort((a, b) => Number(a.byKind) - Number(b.byKind) || b.items.length - a.items.length)
}

export function EpisodeRelations({ episode }: { episode: string }) {
  const [items, setItems] = useState<Gathered[] | null>(null)

  useEffect(() => {
    let live = true
    fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/relations`, { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { relations: [] }))
      .then((body: { relations?: Gathered[] }) => live && setItems(body.relations ?? []))
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
  }, [episode])

  if (!items || items.length === 0) return null
  const walks = new Set(items.map((i) => i.walk.screenwalk)).size

  return (
    <Card title="Related here by its walks" id="walk-relations" icon={<Link2 aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>
      <p style={{ color: PALETTE.textDim, fontSize: 12.5, lineHeight: 1.5, margin: "0 0 12px" }}>
        {items.length} relation{items.length === 1 ? "" : "s"} toward this episode, held by {walks} of its walks and read from their registrations as they stand now.
      </p>
      <div style={{ display: "grid", gap: 16 }} data-walk-relations={items.length}>
        {grouped(items).map((g) => {
          // A note most items of the group carry is said once, under the group's name; an item with its own note keeps it.
          const counts = new Map<string, number>()
          for (const i of g.items) if (i.note) counts.set(i.note, (counts.get(i.note) ?? 0) + 1)
          const [common, times] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0]
          const shared = g.items.length > 1 && times * 2 > g.items.length ? common : null
          return (
          <section key={`${g.byKind}-${g.name}`} aria-label={g.name} style={{ display: "grid", gap: 6, minWidth: 0 }}>
            <h3 style={{ alignItems: "baseline", color: PALETTE.text, display: "flex", flexWrap: "wrap", fontSize: 13.5, fontWeight: 700, gap: 8, margin: "0 0 2px" }}>
              {g.name}
              <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12, fontWeight: 400 }}>{g.items.length}</span>
            </h3>
            {shared && <p style={{ color: PALETTE.faint, fontSize: 12, lineHeight: 1.4, margin: "-4px 0 2px" }}>{shared}</p>}
            <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
              {g.items.map((item) => (
                <li
                  key={`${item.walk.screenwalk}/${item.relation.id}`}
                  className={ROW_CLASS}
                  data-relation={`${item.walk.screenwalk}/${item.relation.id}`}
                  style={{ border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, boxSizing: "border-box", display: "grid", gap: 2, minWidth: 0, padding: "8px 10px 4px" }}
                >
                  <span style={{ color: PALETTE.text, fontSize: 13.5, lineHeight: 1.45, overflowWrap: "anywhere" }} title={item.relation.label}>
                    {item.text || item.relation.target}
                  </span>
                  <span style={{ alignItems: "center", columnGap: 14, display: "flex", flexWrap: "wrap", minWidth: 0 }}>
                    <Link href={`/screenwalks/${encodeURIComponent(item.walk.screenwalk)}`} className="miadi-press" title={`${item.walk.reference}: ${item.walk.title}. Recorded by ${item.relation.by} on ${item.relation.at.slice(0, 10)}.`} aria-label={`Open the walk ${item.walk.reference}`} style={LINK}>
                      <Clapperboard aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                      {item.walk.reference}
                    </Link>
                    {item.timeframes.map((t) => (
                      <a
                        key={`${t.start}-${t.end ?? ""}`}
                        href={videoAt(item.walk.video_url, t.start)}
                        target="_blank"
                        rel="noreferrer"
                        className="miadi-press"
                        aria-label={`Play ${item.walk.reference} from ${t.start}${t.end ? ` to ${t.end}` : ""}, on YouTube in a new tab`}
                        title={`${item.walk.reference} from ${t.start}${t.end ? ` to ${t.end}` : ""}, on YouTube`}
                        style={LINK}
                      >
                        <Film aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                        {t.end ? `${t.start}–${t.end}` : t.start}
                        <ArrowUpRight aria-hidden size={14} strokeWidth={1.9} style={ICON} />
                      </a>
                    ))}
                  </span>
                  {item.note && item.note !== shared && <span style={{ color: PALETTE.faint, fontSize: 12, lineHeight: 1.4, overflowWrap: "anywhere", paddingBottom: 4 }}>{item.note}</span>}
                </li>
              ))}
            </ul>
          </section>
          )
        })}
      </div>
    </Card>
  )
}
