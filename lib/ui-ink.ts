/**
 * Contrast, computed (skills/miadi-ui-signature, "Measures"): a colour that comes from data, such as
 * a domain's colour, is lifted toward white until it reads on its ground. Text needs 4.5:1, an icon
 * or a dot 3:1. React-free; tests in tests/ui-ink.test.mjs. jgwill/Miadi#868.
 */

function channels(hex: string): [number, number, number] {
  const h = hex.replace("#", "")
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The WCAG contrast ratio of two colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const toHex = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")

/** `color` mixed toward white in steps until it reaches `min` against `ground`; unchanged when it already does. */
export function ink(color: string, ground: string, min = 4.5): string {
  if (contrast(color, ground) >= min) return color
  const [r, g, b] = channels(color)
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const mixed = `#${toHex(r + (255 - r) * t)}${toHex(g + (255 - g) * t)}${toHex(b + (255 - b) * t)}`
    if (contrast(mixed, ground) >= min) return mixed
  }
  return "#ffffff"
}
