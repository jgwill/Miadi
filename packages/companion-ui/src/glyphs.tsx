"use client"

/**
 * The companions a page can open, as a row of glyphs: 🧠 for Mia, then each agent
 * that holds a companion seat. Pressing a glyph asks the host to show (or hide) that
 * agent's opener, so the opener takes no room until someone wants it (Guillaume's
 * screenwalk of the cockpit, review a425d070, jgwill/Miadi#817).
 *
 * The agents come from the host: the factory serves them at /api/factory/agents,
 * built from ~/.agents/agents and data/GlyphMap.json. Only agents with a seat are
 * drawn, because only they can be opened.
 */

import type { CSSProperties } from "react"
import { OPENER_THEME, type CompanionOpenerTheme } from "./opener.js"

export interface CompanionAgent {
  key: string
  name: string
  glyph: string
  role?: string | null
  /** True when tide can open a companion seat for this agent. */
  seat: boolean
}

export interface CompanionGlyphBarProps {
  agents: readonly CompanionAgent[]
  /** The agent whose opener is shown, or null when all are collapsed. */
  open: string | null
  onToggle(key: string): void
  theme?: Partial<CompanionOpenerTheme>
  style?: CSSProperties
}

/** The agents the bar draws: seat holders, in the order the host gave them. */
export function seatAgents(agents: readonly CompanionAgent[]): CompanionAgent[] {
  return agents.filter((a) => a.seat && a.glyph)
}

export function CompanionGlyphBar({ agents, open, onToggle, theme, style }: CompanionGlyphBarProps) {
  const t = { ...OPENER_THEME, ...theme }
  const shown = seatAgents(agents)
  if (shown.length === 0) return null
  return (
    <div role="group" aria-label="companions" data-companion-glyphs="" style={{ display: "inline-flex", gap: 4, ...style }}>
      {shown.map((a) => {
        const pressed = open === a.key
        return (
          <button
            key={a.key}
            type="button"
            aria-pressed={pressed}
            aria-label={`${pressed ? "Hide" : "Open"} ${a.name}`}
            title={`${a.name}${a.role ? ` · ${a.role}` : ""}`}
            data-companion-glyph={a.key}
            onClick={() => onToggle(a.key)}
            style={{
              minWidth: 36, minHeight: 36, padding: "0 6px", borderRadius: 999, cursor: "pointer",
              fontSize: 18, lineHeight: 1, fontFamily: t.mono,
              background: pressed ? `${t.accent}26` : "transparent",
              border: `1px solid ${pressed ? t.accent : `${t.accent}55`}`,
              color: t.text,
            }}
          >
            <span aria-hidden="true">{a.glyph}</span>
          </button>
        )
      })}
    </div>
  )
}
