// Every text colour the annotator paints must read at 4.5:1 or better (WCAG
// AA, small text) on every surface it sits on. Measured, never eyeballed: the
// component this package came from painted its labels #555 on #0e0e0e (2.6:1).
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_THEME } from "../dist/index.js";

const hex = (h) => h.replace("#", "").slice(0, 6);
const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (h) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex(h).slice(i, i + 2), 16) / 255);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// The palettes it ships on: its default (the tide cockpit) and gmtermux's green.
const PALETTES = {
  default: DEFAULT_THEME,
  "gmtermux green": {
    ...DEFAULT_THEME,
    surface: "#0a1512",
    panel: "#091310",
    selected: "#10261f",
    text: "#d6e4dc",
    textStrong: "#eef6f1",
    muted: "#9db0a5",
    accent: "#8fd6bf",
    onAccent: "#0d1b17",
    success: "#9fd8ad",
    successSurface: "#0e2019",
  },
};

for (const [name, t] of Object.entries(PALETTES)) {
  test(`every text colour reads at 4.5:1 on every surface — ${name}`, () => {
    const pairs = [];
    for (const surface of ["surface", "panel", "selected"]) {
      for (const role of ["text", "textStrong", "muted", "accent"]) pairs.push([role, surface]);
    }
    pairs.push(["onAccent", "accent"], ["danger", "dangerSurface"], ["success", "successSurface"], ["success", "panel"]);
    for (const [role, surface] of pairs) {
      const r = ratio(t[role], t[surface]);
      assert.ok(r >= 4.5, `${role} on ${surface}: ${r.toFixed(2)}:1`);
    }
  });
}
