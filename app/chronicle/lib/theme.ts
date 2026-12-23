/**
 * The Chronicle ceremonial palette (jgwill/Miadi#506).
 *
 * A self-contained dark surface — the design commits to `#151515` ground and
 * gold `#d4a843` accents regardless of the app's light/dark theme, so these
 * tokens are applied as inline styles rather than Tailwind semantic classes.
 * Ported from `Miadi Chronicle.dc.html`.
 */

import type { CSSProperties } from "react"
import type { ArcKey, DirectionKey } from "@miadi/inquiry-weave/readings"

export const PALETTE = {
  bg: "#151515",
  panel: "#1c1c1c",
  panelAlt: "#171717",
  canvas: "#141414",
  card: "#242424",
  cardAlt: "#202020",
  border: "#404040",
  borderMid: "#383838",
  borderSubtle: "#2a2a2a",
  borderFaint: "#232323",
  text: "#f9f9f9",
  textStrong: "#e4e4e4",
  textDim: "#d0d0d0",
  textDim2: "#c8c8c8",
  textDim3: "#c4c4c4",
  muted: "#8a8a8a",
  muted2: "#6f6f6f",
  faint: "#959595",
  faint2: "#5f5f5f",
  accent: "#d4a843",
  accentHover: "#e8c471",
  accentSoft: "#f0e2c0",
} as const

/** The companion's opener on a neutral ground, as the Chronicle, ceremony and circle pages mount it. */
export const COMPANION_THEME = { background: PALETTE.panelAlt, field: PALETTE.bg, text: PALETTE.textStrong, textDim: PALETTE.textDim2 } as const

export const FONT_SANS = "'Nunito', system-ui, -apple-system, sans-serif"
export const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace"

/**
 * The palette as typography variables, for `MarkdownDocument`
 * (components/markdown). Set inline, they win over the plugin's light and
 * dark defaults, so a script reads on this surface whatever the app theme is.
 */
export const PROSE_VARS = {
  "--tw-prose-body": PALETTE.textDim,
  "--tw-prose-headings": PALETTE.text,
  "--tw-prose-lead": PALETTE.textDim3,
  "--tw-prose-links": PALETTE.accent,
  "--tw-prose-bold": PALETTE.text,
  "--tw-prose-counters": PALETTE.muted,
  "--tw-prose-bullets": PALETTE.muted2,
  "--tw-prose-hr": PALETTE.borderSubtle,
  "--tw-prose-quotes": PALETTE.accentSoft,
  "--tw-prose-quote-borders": PALETTE.accent,
  "--tw-prose-captions": PALETTE.muted,
  "--tw-prose-kbd": PALETTE.text,
  "--tw-prose-code": PALETTE.accentSoft,
  "--tw-prose-pre-code": PALETTE.textStrong,
  "--tw-prose-pre-bg": PALETTE.canvas,
  "--tw-prose-th-borders": PALETTE.border,
  "--tw-prose-td-borders": PALETTE.borderSubtle,
  "--tw-prose-th-backgrounds": PALETTE.cardAlt,
  "--md-code-bg": PALETTE.card,
  "--md-font-mono": FONT_MONO,
} as CSSProperties

export type { ArcKey, DirectionKey }

export interface DirectionMeta {
  key: DirectionKey
  label: string
  oj: string
  gloss: string
  color: string
  glyph: string
}

export const DIRECTIONS: Record<DirectionKey, DirectionMeta> = {
  east: { key: "east", label: "East", oj: "Waabinong", gloss: "Vision · Spring", color: "#FFD700", glyph: "🌅" },
  south: { key: "south", label: "South", oj: "Zhaawanong", gloss: "Growth · Summer", color: "#DC143C", glyph: "🔥" },
  west: { key: "west", label: "West", oj: "Epangishmok", gloss: "Reflection · Fall", color: "#5b78b4", glyph: "🌊" },
  north: { key: "north", label: "North", oj: "Kiiwedinong", gloss: "Wisdom · Winter", color: "#E8E8E8", glyph: "❄️" },
}

export const DIRECTION_ORDER: DirectionKey[] = ["east", "south", "west", "north"]

export interface ThemeMeta {
  key: string
  label: string
  color: string
}

export const THEMES: Record<string, ThemeMeta> = {
  orchestration: { key: "orchestration", label: "Orchestration", color: "#e8913a" },
  ceremony: { key: "ceremony", label: "Ceremony", color: "#9a5cc6" },
  runtime: { key: "runtime", label: "Runtime", color: "#5a9ec6" },
  agents: { key: "agents", label: "Agents", color: "#c9a23a" },
  inquiry: { key: "inquiry", label: "Inquiry", color: "#4a9e5c" },
  memory: { key: "memory", label: "Memory", color: "#d4b844" },
  portal: { key: "portal", label: "Portal", color: "#d4a843" },
  chronicle: { key: "chronicle", label: "Chronicle", color: "#8a8a8a" },
}

export const THEME_ORDER = [
  "orchestration",
  "ceremony",
  "runtime",
  "agents",
  "inquiry",
  "memory",
  "portal",
  "chronicle",
] as const

export interface ArcMeta {
  key: ArcKey
  label: string
  color: string
}

export const ARCS: ArcMeta[] = [
  { key: "Book I · The Threshold", label: "Book I · The Threshold", color: "#d4a843" },
  { key: "Book II · The Orchard", label: "Book II · The Orchard", color: "#e8913a" },
  { key: "Book III · The Council", label: "Book III · The Council", color: "#E8E8E8" },
]

/** Translucent tint / border helpers matching the design's `color + '22'/'66'` idiom. */
export const tint = (hex: string, alpha = "22") => `${hex}${alpha}`
