"use client"

/**
 * The screenwalks an episode holds: recordings of a person working live with agent sessions,
 * each with its state, video, review and the sessions on screen with their ledgers. Nothing is
 * shown for an episode that holds none. Read from `GET …/episodes/<ref>/screenwalks`.
 * jgwill/Miadi#707.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface Session {
  session_id?: string
  name?: string
  note?: string
  ledger?: string
}

interface Record {
  screenwalk: string
  reference: string
  state?: string
  stamp?: string
  recording?: { started?: string; length?: string; retake?: string }
  video?: { url: string; title?: string }
  review?: { id: string; version?: number }
  sessions: Session[]
  transcriptions: { file: string; coverage?: string }[]
  outputs: { kind: string; ref?: string; starts_at?: string }[]
  finding?: string
}

interface Item {
  record: Record
  relativePath: string
  early: boolean
}

const REVIEW_BASE = "https://miadi-review-service.vercel.app"

function fileHref(episode: string, path: string): string {
  return `/chronicle/${encodeURIComponent(episode)}?file=${encodeURIComponent(path)}`
}

function when(r: Record): string {
  if (r.stamp) return r.stamp.replace("T", " ")
  const digits = /^(\d{2})(\d{2})(\d{2})/.exec(r.screenwalk)
  return digits ? `20${digits[1]}-${digits[2]}-${digits[3]}` : r.screenwalk
}

export function EpisodeScreenwalks({ episode }: { episode: string }) {
  const [items, setItems] = useState<Item[] | null>(null)

  useEffect(() => {
    let live = true
    fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/screenwalks`, { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { screenwalks: [] }))
      .then((body: { screenwalks?: Item[] }) => live && setItems(body.screenwalks ?? []))
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
  }, [episode])

  if (!items || items.length === 0) return null
  const newestFirst = [...items].sort((a, b) => b.record.screenwalk.localeCompare(a.record.screenwalk))

  return (
    <div style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15 }} data-screenwalks={items.length}>
      <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted, marginBottom: 11 }}>
        Screenwalks
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {newestFirst.map(({ record: r, relativePath, early }) => {
          const folder = relativePath.slice(0, relativePath.lastIndexOf("/"))
          return (
            <div key={r.screenwalk} data-screenwalk={r.screenwalk} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 700, color: PALETTE.text }}>{r.reference}</span>
                {r.state && (
                  <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.textDim, border: `1px solid ${PALETTE.accent}`, borderRadius: 999, padding: "1px 7px" }}>
                    {r.state}
                  </span>
                )}
                <span style={{ fontSize: 11.5, color: PALETTE.textDim }}>{when(r)}</span>
              </div>
              {r.video && (
                <a href={r.video.url} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, color: PALETTE.accent, lineHeight: 1.35, overflowWrap: "anywhere" }}>
                  ▶ {r.video.title ?? r.video.url}
                </a>
              )}
              {r.review && (
                <a href={`${REVIEW_BASE}/review/${r.review.id}`} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: PALETTE.textDim }}>
                  review {r.review.id.slice(0, 8)}
                  {r.review.version ? ` v${r.review.version}` : ""}
                </a>
              )}
              {r.sessions.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {r.sessions.map((s, i) =>
                    s.ledger ? (
                      <Link
                        key={i}
                        href={fileHref(episode, `${folder}/${s.ledger}`)}
                        title={s.note}
                        style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, borderRadius: 6, padding: "2px 7px" }}
                      >
                        {s.name ?? s.session_id?.slice(0, 8) ?? "seat"} · ledger
                      </Link>
                    ) : (
                      <span key={i} title={s.note} style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.textDim, border: `1px solid ${PALETTE.borderMid}`, borderRadius: 6, padding: "2px 7px" }}>
                        {s.name ?? s.session_id?.slice(0, 8) ?? "session"}
                      </span>
                    ),
                  )}
                </div>
              )}
              {r.finding && <div style={{ fontSize: 12, color: PALETTE.textDim, lineHeight: 1.45 }}>{r.finding}</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 11, color: PALETTE.textDim }}>
                <Link href={fileHref(episode, relativePath)} style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>
                  {early ? "capture.json (early form)" : "screenwalk.json"}
                </Link>
                {r.transcriptions.map((t) => (
                  <Link key={t.file} href={fileHref(episode, `${folder}/${t.file}`)} title={t.coverage} style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>
                    {t.file}
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
