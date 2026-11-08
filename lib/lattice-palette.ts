/**
 * Lattice node palette — one opaque fill per Medicine Wheel direction, the text
 * colour drawn on it, and a stroke that marks the node edge.
 *
 * Opaque on purpose. The diagram sits on a white card in light mode and a
 * gray-800 card in dark mode, and a translucent fill composites with whichever
 * it lands on, so its text contrast cannot be known in advance. With an opaque
 * fill and an explicit text colour the node reads the same on both.
 *
 * Dependency-free so `node --test lib/lattice-palette.test.mjs` can load it;
 * that test holds the contrast floors.
 */
export const LATTICE_NODE_TEXT = "#111827"

export const LATTICE_DIRECTION_PALETTE = {
  east: { fill: "#FFF3B0", stroke: "#8A6D00" },
  south: { fill: "#C9F2D9", stroke: "#1E7A45" },
  west: { fill: "#CFE4F7", stroke: "#2167A0" },
  north: { fill: "#F8D3CE", stroke: "#B03A2E" },
} as const

/** The card surfaces the diagram is drawn on (Tailwind white and gray-800). */
export const LATTICE_SURFACES = { light: "#FFFFFF", dark: "#1F2937" } as const

function channel(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/** WCAG 2 contrast ratio between two opaque #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
