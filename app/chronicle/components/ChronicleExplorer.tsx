"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import type { ChronicleEntryView } from "../lib/types"
import type { OpenAttention } from "../lib/attention"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, DIRECTION_ORDER, type DirectionKey } from "../lib/theme"
import { LineageWeb } from "./LineageWeb"
import { Almanac } from "./Almanac"
import { OperatorConsole } from "./OperatorConsole"
import { BeginFromReview } from "./BeginFromReview"
import { ChronicleAttention } from "./ChronicleAttention"
import { PieceDoors } from "./PieceDoors"

type ViewKey = "lineage" | "almanac" | "console" | "attention"

const VIEWS: Array<{ key: ViewKey; label: string; blurb: string }> = [
  { key: "lineage", label: "Lineage Web", blurb: "A living constellation — the spine is time, the threads are kinship." },
  { key: "almanac", label: "Directional Almanac", blurb: "Walkable by the Four Directions and by book arc." },
  { key: "console", label: "Operator Console", blurb: "Dense, filterable index — the working-tool take." },
  {
    key: "attention",
    label: "Attention",
    blurb: "Everything across the chronicle that waits on a human — newest asked first.",
  },
]

export function ChronicleExplorer({
  entries,
  attention,
  generatedAt,
  collisions,
  series,
}: {
  entries: ChronicleEntryView[]
  attention: OpenAttention[]
  generatedAt?: string
  collisions: number
  series: string
}) {
  const [view, setView] = useState<ViewKey>("lineage")
  const [q, setQ] = useState("")
  const [dir, setDir] = useState<DirectionKey | "all">("all")
  const [selected, setSelected] = useState<string | null>(entries[0]?.name ?? null)

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase()
    return entries.filter(
      (e) =>
        (dir === "all" || e.direction === dir) &&
        (!query ||
          e.title.toLowerCase().includes(query) ||
          e.name.toLowerCase().includes(query) ||
          String(e.number ?? "").includes(query) ||
          (e.type ?? "").toLowerCase().includes(query)),
    )
  }, [entries, q, dir])

  // A search selects what it found: the web lights the match's relations and the
  // inspector shows it, not an episode chosen before the search. Picking a
  // relative afterwards keeps that pick, since only a new result runs this.
  useEffect(() => {
    if (!q.trim() || filtered.length === 0) return
    setSelected((current) => (filtered.some((e) => e.name === current) ? current : filtered[0].name))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered])

  // The one search box serves both: episodes in the three index views, open
  // ATTENTION items in the fourth.
  const filteredAttention = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return attention
    return attention.filter(
      (a) =>
        a.question.toLowerCase().includes(query) ||
        a.episode.toLowerCase().includes(query) ||
        (a.unlocks ?? "").toLowerCase().includes(query),
    )
  }, [attention, q])

  const selectedEntry = useMemo(
    () => entries.find((e) => e.name === selected) ?? null,
    [entries, selected],
  )

  const counts = useMemo(() => {
    const dates = entries.map((e) => e.date).filter(Boolean).sort() as string[]
    const span = dates.length ? `${dates[0]} → ${dates[dates.length - 1]}` : ""
    return {
      total: entries.length,
      voiced: entries.filter((e) => e.hasAudioHint).length,
      booked: entries.filter((e) => e.books?.primary).length,
      arcs: 3,
      span,
    }
  }, [entries])

  const activeView = VIEWS.find((v) => v.key === view)!
  const onAttention = view === "attention"

  return (
    <div style={{ maxWidth: 1440, margin: "0 auto", padding: "26px 22px 60px" }}>
      {/* ---- masthead ---- */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: PALETTE.bg,
            background: PALETTE.accent,
            padding: "4px 10px",
            borderRadius: 6,
          }}
        >
          CHRONICLE
        </span>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: "-0.01em" }}>The Chronicle</h1>
        <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.muted2 }}>{series}</span>
      </div>
      <p style={{ margin: "10px 0 18px", fontSize: 12.5, color: PALETTE.muted }}>
        {counts.total} episodes · {counts.arcs} arcs · {counts.voiced} voiced · {counts.booked} with a book ·{" "}
        {counts.span}
        {collisions > 0 && (
          <span style={{ color: PALETTE.muted2 }}>
            {"  ·  "}
            {collisions} shared episode numbers — the folder name is the key
          </span>
        )}
      </p>

      <PieceDoors />

      <BeginFromReview />

      {/* ---- controls: view tabs + search + direction chips ---- */}
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 8,
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {VIEWS.map((v) => {
            const active = v.key === view
            return (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                style={{
                  padding: "7px 14px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  background: active ? PALETTE.accent : "transparent",
                  color: active ? PALETTE.bg : PALETTE.faint,
                  border: `1px solid ${active ? PALETTE.accent : PALETTE.border}`,
                }}
              >
                {v.label}
                {v.key === "attention" && attention.length > 0 && (
                  <span
                    style={{
                      marginLeft: 8,
                      fontFamily: FONT_MONO,
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: 999,
                      background: active ? PALETTE.bg : PALETTE.accent,
                      color: active ? PALETTE.accent : PALETTE.bg,
                    }}
                  >
                    {attention.length}
                  </span>
                )}
              </button>
            )
          })}
          {/* The shelf is a fifth way in, and it is a page of its own — a tab
              that says so with an arrow rather than pretending to be a view. */}
          <Link
            href="/chronicle/books"
            style={{
              padding: "7px 14px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              background: "transparent",
              color: PALETTE.faint,
              border: `1px solid ${PALETTE.border}`,
            }}
          >
            Book Shelf →
          </Link>
        </div>

        <div style={{ position: "relative", flex: "1 1 260px", minWidth: 220 }}>
          <span style={{ position: "absolute", left: 11, top: 8, color: PALETTE.muted2, fontSize: 14 }}>⌕</span>
          <input
            aria-label="Search episodes by title, number, or type"
            placeholder="Search episodes, number, type…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 12px 8px 32px",
              borderRadius: 8,
              background: PALETTE.card,
              border: `1px solid ${PALETTE.border}`,
              color: PALETTE.text,
              fontSize: 13,
              fontFamily: "inherit",
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: onAttention ? "none" : "flex",
          gap: 6,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        {(["all", ...DIRECTION_ORDER] as const).map((key) => {
          const active = dir === key
          const meta = key === "all" ? null : DIRECTIONS[key as DirectionKey]
          const color = meta?.color ?? PALETTE.accent
          return (
            <button
              key={key}
              onClick={() => setDir(key as DirectionKey | "all")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 11px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                background: active ? `${color}22` : "transparent",
                color: active ? PALETTE.text : PALETTE.faint,
                border: `1px solid ${active ? `${color}88` : PALETTE.border}`,
              }}
            >
              {meta && <span style={{ width: 8, height: 8, borderRadius: 999, background: color }} />}
              {key === "all" ? "All directions" : `${meta!.label} · ${meta!.oj}`}
            </button>
          )
        })}
      </div>

      {/* The attention panel states its own count and what to do with it. */}
      {!onAttention && (
        <div style={{ fontSize: 13, color: PALETTE.muted, marginBottom: 14 }}>{activeView.blurb}</div>
      )}

      {/* ---- the active view ---- */}
      {view === "lineage" && (
        // A search keeps its relatives on the web, from any direction: the web
        // draws from every episode and marks what the search found.
        <LineageWeb
          entries={q.trim() ? entries : filtered}
          found={q.trim() ? filtered : null}
          selected={selected}
          onSelect={setSelected}
        />
      )}
      {view === "almanac" && <Almanac entries={filtered} selected={selected} onSelect={setSelected} />}
      {view === "console" && (
        <OperatorConsole entries={filtered} selected={selected} onSelect={setSelected} />
      )}
      {onAttention && <ChronicleAttention items={filteredAttention} total={attention.length} />}

      {/* ---- shared inspector: an episode selection, not an attention item ---- */}
      {!onAttention && selectedEntry && <Inspector entry={selectedEntry} />}
    </div>
  )
}

function Inspector({ entry }: { entry: ChronicleEntryView }) {
  const dm = DIRECTIONS[entry.direction]
  const tm = THEMES[entry.theme] ?? THEMES.chronicle
  return (
    <div
      style={{
        marginTop: 18,
        background: PALETTE.panelAlt,
        border: `1px solid ${PALETTE.border}`,
        borderLeft: `3px solid ${dm.color}`,
        borderRadius: 12,
        padding: "16px 20px",
        display: "flex",
        gap: 20,
        flexWrap: "wrap",
        alignItems: "flex-start",
      }}
    >
      <div style={{ flex: "1 1 340px", minWidth: 280 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 12,
              fontWeight: 600,
              color: dm.color,
              border: `1px solid ${dm.color}`,
              padding: "2px 7px",
              borderRadius: 5,
            }}
          >
            {entry.numStr}
          </span>
          <span style={{ fontSize: 11, color: PALETTE.muted, fontFamily: FONT_MONO }}>{entry.date}</span>
          {entry.status && <span style={{ marginLeft: "auto", fontSize: 11, color: PALETTE.muted2 }}>{entry.status}</span>}
        </div>
        <h3 style={{ margin: "0 0 10px", fontSize: 20, fontWeight: 900, lineHeight: 1.15 }}>{entry.title}</h3>
        {/* The episode's cover, when it names one (jgwill/Miadi#743). */}
        {entry.cover && (
          <Link href={`/chronicle/${encodeURIComponent(entry.name)}`} style={{ display: "block", marginBottom: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={entry.cover} alt="" loading="lazy" decoding="async" data-cover style={{ display: "block", width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 8, border: `1px solid ${PALETTE.border}` }} />
          </Link>
        )}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          <Chip bg={`${dm.color}22`} border={`${dm.color}66`}>{`${dm.label} · ${dm.oj}`}</Chip>
          <Chip bg={`${tm.color}22`} border={`${tm.color}66`}>{tm.label}</Chip>
          <Chip bg={PALETTE.card} border={PALETTE.border}>{entry.arc}</Chip>
          {entry.type && <Chip bg={PALETTE.card} border={PALETTE.border}>{entry.type}</Chip>}
          {/* the marker: this episode has a published interactive book */}
          {entry.books?.primary && (
            <Chip bg={`${PALETTE.accent}22`} border={`${PALETTE.accent}66`}>
              {`▤ Book${entry.books.count > 1 ? ` ×${entry.books.count}` : ""}`}
            </Chip>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link
            href={`/chronicle/${encodeURIComponent(entry.name)}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 16px",
              borderRadius: 8,
              background: PALETTE.accent,
              color: PALETTE.bg,
              fontWeight: 800,
              fontSize: 13.5,
            }}
          >
            Open episode room →
          </Link>
          {/* a route handler serving raw HTML — a plain anchor, not the client router */}
          {entry.books?.primary?.href && (
            <a
              href={entry.books.primary.href}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 16px",
                borderRadius: 8,
                background: "transparent",
                color: PALETTE.accent,
                border: `1px solid ${PALETTE.accent}66`,
                fontWeight: 800,
                fontSize: 13.5,
              }}
            >
              Enter the book →
            </a>
          )}
        </div>
      </div>

      <div style={{ flex: "1 1 300px", minWidth: 260 }}>
        <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: PALETTE.muted2, marginBottom: 8 }}>
          Lineage
        </div>
        {entry.relations.length === 0 && (
          <div style={{ fontSize: 12.5, color: PALETTE.muted2, fontStyle: "italic" }}>No recorded lineage edges.</div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {entry.relations.map((r, i) => (
            <div key={i} title={r.text} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted2, minWidth: 92 }}>{r.label}</span>
              {r.targetName ? (
                <Link href={`/chronicle/${encodeURIComponent(r.targetName)}`} style={{ color: PALETTE.textDim }}>
                  {r.targetTitle ?? r.targetName}
                </Link>
              ) : (
                <span style={{ color: PALETTE.muted }}>episode {r.targetValue}</span>
              )}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint2 }}>{entry.nodeId}</div>
      </div>
    </div>
  )
}

function Chip({ children, bg, border }: { children: React.ReactNode; bg: string; border: string }) {
  return (
    <span
      style={{
        fontSize: 11.5,
        fontWeight: 700,
        padding: "3px 9px",
        borderRadius: 999,
        background: bg,
        color: PALETTE.text,
        border: `1px solid ${border}`,
      }}
    >
      {children}
    </span>
  )
}
