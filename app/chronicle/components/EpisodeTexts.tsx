"use client"

/**
 * The texts a room can read, and the one being read (jgwill/Miadi#1347). A script, a
 * narration and notes are tabs. Chapters have names, and as tabs they showed only their
 * numbers over nine ragged lines of a phone (Episode 587, miadi-chronicle://587), so an
 * episode that has some says the text being read and unfolds a list of full names.
 */

import { ChevronDown, ChevronUp, List, type LucideIcon } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"

export interface RoomText {
  id: string
  /** A tab's words. */
  label: string
  /** A chapter's full name, `Chapter 5 · Kherix takes the admin role`. */
  name?: string
  icon: LucideIcon
}

const BUTTON = {
  display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, maxWidth: "100%", minHeight: 36, boxSizing: "border-box",
  border: "none", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
} as const
const WORDS = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const

export function EpisodeTexts({ texts, reading, open, onOpen, onRead }: {
  texts: readonly RoomText[]
  reading: string | undefined
  /** Whether the list of names is unfolded. */
  open: boolean
  onOpen: (open: boolean) => void
  onRead: (id: string) => void
}) {
  if (texts.length < 2) return null
  const line = `1px solid ${PALETTE.borderSubtle}`

  if (!texts.some((text) => text.name)) {
    return (
      <div style={{ display: "flex", gap: 4, padding: "10px 16px 0", borderBottom: line, flexWrap: "wrap" }}>
        {texts.map(({ id, label, icon: Icon }) => {
          const on = id === reading
          return (
            <button key={id} type="button" onClick={() => onRead(id)} className="miadi-press" aria-pressed={on}
              style={{ ...BUTTON, padding: "8px 13px", borderBottom: `2px solid ${on ? PALETTE.accent : "transparent"}`, borderRadius: "6px 6px 0 0", color: on ? PALETTE.text : PALETTE.faint }}>
              <Icon size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              <span style={WORDS}>{label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  const now = texts.find((text) => text.id === reading) ?? texts[0]!
  const Now = open ? List : now.icon
  const count = `${texts.length} texts`
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <nav aria-label="Texts of this episode" style={{ padding: 8, borderBottom: line }}>
      <button type="button" onClick={() => onOpen(!open)} className="miadi-press" aria-expanded={open} aria-controls="room-texts"
        title={open ? "Close the list of texts" : "Open the list of texts"}
        aria-label={open ? `Close the list of ${count}` : `Reading ${now.name ?? now.label}. Open the list of ${count}`}
        style={{ ...BUTTON, display: "flex", width: "100%", minHeight: 40, padding: "4px 10px", borderRadius: 8, color: PALETTE.text }}>
        <Now size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        <span style={{ ...WORDS, flex: 1 }}>{open ? "Close the list" : now.name ?? now.label}</span>
        <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 400, color: PALETTE.faint }}>
          {count}
        </span>
        <Chevron size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} style={{ flex: "0 0 auto" }} />
      </button>
      <div id="room-texts" hidden={!open} style={open ? { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: 2, marginTop: 4 } : undefined}>
        {open && texts.map(({ id, label, name, icon: Icon }) => {
          const on = id === reading
          return (
            <button key={id} type="button" onClick={() => onRead(id)} className="miadi-press" aria-pressed={on}
              style={{ ...BUTTON, display: "flex", padding: "6px 10px", borderRadius: "0 8px 8px 0", borderLeft: `2px solid ${on ? PALETTE.accent : "transparent"}`, color: on ? PALETTE.text : PALETTE.textDim, fontWeight: on ? 700 : 500 }}>
              <Icon size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.faint }} />
              <span style={{ minWidth: 0, lineHeight: 1.4, overflowWrap: "anywhere" }}>{name ?? label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
