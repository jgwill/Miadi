// Every text colour the panel paints must read at 4.5:1 or better (WCAG AA,
// small text) on every surface it can sit on. Measured, never eyeballed:
// opacity dimming once took muted row text to 2.75:1.
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_THEME } from "../dist/index.js";

const hex = (h) => h.replace("#", "").slice(0, 6);
const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (h) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex(h).slice(i, i + 2), 16) / 255);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const over = (fg, bg, alpha) =>
  "#" + [0, 2, 4].map((i) => {
    const f = parseInt(hex(fg).slice(i, i + 2), 16);
    const b = parseInt(hex(bg).slice(i, i + 2), 16);
    return Math.round(alpha * f + (1 - alpha) * b).toString(16).padStart(2, "0");
  }).join("");
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// The palettes the panel ships on today: its default, Miadi's chronicle (as
// app/chronicle/lib/attentionHost.ts passes it), and the phone.
const PALETTES = {
  default: DEFAULT_THEME,
  "miadi chronicle": { ...DEFAULT_THEME, background: "#151515", card: "#242424", text: "#f9f9f9", textDim: "#d0d0d0", muted: "#959595", accent: "#d4a843" },
  "gmtermux phone": { ...DEFAULT_THEME, background: "#0a1512", card: "#0d1b17", text: "#edf7f1", textDim: "#c5d2cb", muted: "#9db0a5", accent: "#edc46a", success: "#62d7a1" },
};

for (const [name, t] of Object.entries(PALETTES)) {
  test(`every text colour reads at 4.5:1 on every panel surface — ${name}`, () => {
    const surfaces = {
      "urgent panel": over(t.accent, t.background, 0x0d / 255),
      "quiet panel": over(t.card, t.background, 0x80 / 255),
      "dialogue card": t.card,
    };
    for (const [surface, bg] of Object.entries(surfaces)) {
      for (const [role, fg] of Object.entries({ text: t.text, textDim: t.textDim, muted: t.muted, accent: t.accent })) {
        const r = ratio(fg, bg);
        assert.ok(r >= 4.5, `${role} on ${surface}: ${r.toFixed(2)}:1`);
      }
    }
  });
}
