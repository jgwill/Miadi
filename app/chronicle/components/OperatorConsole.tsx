"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type { ChronicleEntryView } from "../lib/types"
import { PALETTE, FONT_MONO, DIRECTIONS, THEMES, tint } from "../lib/theme"

type SortKey = "number" | "name" | "date" | "status" | "type"

/** The operator console — a dense, sortable mono table. The working-tool take. */
export function OperatorConsole({
  entries,
  selected,
  onSelect,
}: {
  entries: ChronicleEntryView[]
  selected: string | null
  onSelect: (name: string) => void
}) {
  const [sort, setSort] = useState<SortKey>("number")
  const [asc, setAsc] = useState(true)

  const rows = useMemo(() => {
    const dir = asc ? 1 : -1
    return [...entries].sort((a, b) => {
      switch (sort) {
        case "number":
          return ((a.number ?? 0) - (b.number ?? 0)) * dir
        case "date":
          return (a.date ?? "").localeCompare(b.date ?? "") * dir
        case "status":
          return (a.status ?? "").localeCompare(b.status ?? "") * dir
        case "type":
          return (a.type ?? "").localeCompare(b.type ?? "") * dir
        default:
          return a.name.localeCompare(b.name) * dir
      }
    })
  }, [entries, sort, asc])

  const toggle = (k: SortKey) => {
    if (k === sort) setAsc(!asc)
    else {
      setSort(k)
      setAsc(true)
    }
  }

  const th = (label: string, k: SortKey, w?: number) => (
    <th
      scope="col"
      aria-sort={sort === k ? (asc ? "ascending" : "descending") : "none"}
      tabIndex={0}
      onClick={() => toggle(k)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          toggle(k)
        }
      }}
      style={{
        textAlign: "left",
        padding: "8px 10px",
        fontFamily: FONT_MONO,
        fontSize: 10.5,
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        color: sort === k ? PALETTE.accent : PALETTE.muted2,
        cursor: "pointer",
        whiteSpace: "nowrap",
        borderBottom: `1px solid ${PALETTE.border}`,
        width: w,
      }}
    >
      {label}
      {sort === k ? (asc ? " ▲" : " ▼") : ""}
    </th>
  )

  return (
    <div
      style={{
        border: `1px solid ${PALETTE.border}`,
        borderRadius: 12,
        background: PALETTE.panel,
        overflowX: "auto",
      }}
    >
      <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: FONT_MONO }}>
        <thead>
          <tr>
            {th("#", "number", 56)}
            <th scope="col" style={{ padding: "8px 10px", fontFamily: FONT_MONO, fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: PALETTE.muted2, borderBottom: `1px solid ${PALETTE.border}`, width: 40 }}>
              Dir
            </th>
            {th("Name", "name")}
            {th("Date", "date", 96)}
            {th("Status", "status", 150)}
            {th("Type", "type", 180)}
            <th scope="col" style={{ padding: "8px 10px", fontFamily: FONT_MONO, fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: PALETTE.muted2, borderBottom: `1px solid ${PALETTE.border}`, width: 90 }}>
              Struct · ♪
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const dm = DIRECTIONS[e.direction]
            const tm = THEMES[e.theme] ?? THEMES.chronicle
            const isSel = e.name === selected
            return (
              <tr
                key={e.name}
                onMouseEnter={() => onSelect(e.name)}
                style={{
                  background: isSel ? tint(PALETTE.accent, "1a") : "transparent",
                  borderLeft: `3px solid ${isSel ? dm.color : "transparent"}`,
                }}
              >
                <td style={{ padding: "7px 10px", fontSize: 11.5, color: PALETTE.muted, borderBottom: `1px solid ${PALETTE.borderSubtle}` }}>{e.numStr}</td>
                <td style={{ padding: "7px 10px", borderBottom: `1px solid ${PALETTE.borderSubtle}` }}>
                  <span title={`${dm.label} · ${tm.label}`} style={{ display: "inline-block", width: 9, height: 9, borderRadius: 999, background: dm.color, boxShadow: `0 0 6px ${tm.color}` }} />
                </td>
                <td style={{ padding: "7px 10px", borderBottom: `1px solid ${PALETTE.borderSubtle}`, maxWidth: 420 }}>
                  <Link href={`/chronicle/${encodeURIComponent(e.name)}`} style={{ color: PALETTE.text, fontSize: 12.5, fontFamily: "inherit" }}>
                    {e.title}
                  </Link>
                  <div style={{ fontSize: 10, color: PALETTE.faint2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.name}</div>
                </td>
                <td style={{ padding: "7px 10px", fontSize: 11, color: PALETTE.muted, borderBottom: `1px solid ${PALETTE.borderSubtle}`, whiteSpace: "nowrap" }}>{e.date ?? "—"}</td>
                <td style={{ padding: "7px 10px", fontSize: 11, color: PALETTE.textDim3, borderBottom: `1px solid ${PALETTE.borderSubtle}` }}>{e.status ?? "—"}</td>
                <td style={{ padding: "7px 10px", fontSize: 10.5, color: PALETTE.muted, borderBottom: `1px solid ${PALETTE.borderSubtle}` }}>{e.type ?? "—"}</td>
                <td style={{ padding: "7px 10px", fontSize: 11, color: PALETTE.muted, borderBottom: `1px solid ${PALETTE.borderSubtle}`, whiteSpace: "nowrap" }}>
                  <span style={{ color: e.structured ? PALETTE.accent : PALETTE.faint2 }}>{e.structured ? "yaml" : "name"}</span>
                  {e.hasAudioHint ? "  ♪" : ""}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {rows.length === 0 && <div style={{ padding: 24, textAlign: "center", color: PALETTE.muted2, fontFamily: FONT_MONO, fontSize: 12 }}>No episodes match.</div>}
    </div>
  )
}
