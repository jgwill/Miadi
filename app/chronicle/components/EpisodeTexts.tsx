"use client"

/**
 * The texts a room can read, and the one being read (jgwill/Miadi#1347). Up to six
 * are tabs. Beyond, tabs wrapped into nine ragged lines on a phone and showed only
 * numbers (Episode 587, miadi-chronicle://587), so the bar says the one being read and
 * unfolds the list, one full name per line.
 */

import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"

export interface RoomText {
  id: string
  /** A tab's words. */
  label: string
  /** The full name, `Chapter 5 · Kherix takes the admin role`. */
  name?: string
  icon: LucideIcon
}

const TABS_AT_MOST = 6

const BUTTON = {
  display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, maxWidth: "100%", minHeight: 36, boxSizing: "border-box",
  border: "none", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
} as const
const WORDS = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const

export function EpisodeTexts({ texts, reading, open, onOpen, onRead }: {
  texts: readonly RoomText[]
  reading: string | undefined
  /** Whether the list is unfolded, when there are too many for tabs. */
  open: boolean
  onOpen: (open: boolean) => void
  onRead: (id: string) => void
}) {
  if (texts.length < 2) return null
  const line = `1px solid ${PALETTE.borderSubtle}`

  if (texts.length <= TABS_AT_MOST) {
    return (
      <div style={{ display: "flex", gap: 4, padding: "10px 16px 0", borderBottom: line, flexWrap: "wrap" }}>
        {texts.map(({ id, label, name, icon: Icon }) => {
          const on = id === reading
          return (
            <button key={id} type="button" onClick={() => onRead(id)} className="miadi-press" aria-pressed={on} title={name ?? label} aria-label={name ?? label}
              style={{ ...BUTTON, padding: "8px 13px", borderBottom: `2px solid ${on ? PALETTE.accent : "transparent"}`, borderRadius: "6px 6px 0 0", color: on ? PALETTE.text : PALETTE.faint }}>
              <Icon size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              <span style={WORDS}>{label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  const at = texts.findIndex((text) => text.id === reading)
  const now = texts[at] ?? texts[0]!
  const Now = now.icon
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <nav aria-label="Texts of this episode" style={{ padding: 8, borderBottom: line }}>
      <button type="button" onClick={() => onOpen(!open)} className="miadi-press" aria-expanded={open} aria-controls="room-texts"
        title={open ? "Close the list of texts" : "Open the list of texts"}
        style={{ ...BUTTON, display: "flex", width: "100%", minHeight: 40, padding: "4px 10px", borderRadius: 8, color: PALETTE.text }}>
        <Now size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        <span style={{ ...WORDS, flex: 1 }}>{now.name ?? now.label}</span>
        <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 400, color: PALETTE.faint }}>
          {at < 0 ? texts.length : `${at + 1} of ${texts.length}`}
        </span>
        <Chevron size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} style={{ flex: "0 0 auto" }} />
      </button>
      <div id="room-texts" hidden={!open} style={open ? { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: 2, marginTop: 4 } : undefined}>
        {open && texts.map(({ id, label, name, icon: Icon }) => {
          const on = id === reading
          return (
            <button key={id} type="button" onClick={() => onRead(id)} className="miadi-press" aria-pressed={on} title={name ?? label}
              style={{ ...BUTTON, display: "flex", padding: "6px 10px", borderRadius: 8, borderLeft: `2px solid ${on ? PALETTE.accent : "transparent"}`, color: on ? PALETTE.text : PALETTE.textDim, fontWeight: on ? 700 : 500 }}>
              <Icon size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.faint }} />
              <span style={WORDS}>{name ?? label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
