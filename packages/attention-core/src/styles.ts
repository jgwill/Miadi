/**
 * The panel's visual specification, once. React passes these objects to
 * `style={}`; the HTML renderer serializes them with `styleAttribute`. A
 * change here moves every host together — there is no second copy to forget.
 *
 * The stylesheet (`@miadi/attention-core/styles.css`) carries what inline
 * style cannot: responsive layout, focus rings, touch-sized targets.
 */

import type { AttentionPanelTheme, AttentionSubmitResult } from "./types.js";

export type StyleObject = Record<string, string | number>;

type T = AttentionPanelTheme;

export const attentionStyles = {
  panel: (t: T, o: { urgent: boolean; compact: boolean }): StyleObject => ({
    "--attention-accent": t.accent,
    border: `1px solid ${o.urgent ? `${t.accent}55` : t.border}`,
    borderLeft: o.urgent ? `4px solid ${t.accent}` : `1px solid ${t.border}`,
    borderRadius: 10,
    background: o.urgent ? `${t.accent}0d` : `${t.card}80`,
    padding: o.compact ? "8px 12px" : "12px 16px",
  }),
  header: (): StyleObject => ({
    display: "flex",
    alignItems: "center",
    gap: 10,
    justifyContent: "space-between",
    flexWrap: "wrap",
  }),
  heading: (t: T, urgent: boolean): StyleObject => ({
    fontSize: 14,
    fontWeight: 800,
    color: urgent ? t.text : t.textDim,
    margin: 0,
  }),
  headingMeta: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 11,
    fontWeight: 400,
    color: t.muted,
    marginLeft: 8,
  }),
  historyToggle: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.textDim,
    background: "transparent",
    border: `1px solid ${t.border}`,
    borderRadius: 6,
    padding: "5px 8px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  }),
  parseError: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 11.5,
    color: t.accent,
    marginBottom: 8,
  }),
  tabs: (t: T): StyleObject => ({
    display: "flex",
    gap: 6,
    marginTop: 10,
    borderBottom: `1px solid ${t.border}`,
    paddingBottom: 8,
  }),
  tab: (t: T, selected: boolean): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 11,
    fontWeight: selected ? 700 : 400,
    color: selected ? t.text : t.muted,
    background: selected ? `${t.accent}18` : "transparent",
    border: `1px solid ${selected ? `${t.accent}66` : t.border}`,
    borderRadius: 999,
    padding: "5px 10px",
    cursor: "pointer",
  }),
  items: (): StyleObject => ({
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: 9,
  }),
  // No opacity: dimming composites every colour in the row and took muted
  // text under 4.5:1. An answered row says "answered" in words and steps its
  // question down to textDim; test/contrast.test.mjs holds the floor.
  item: (t: T): StyleObject => ({
    borderTop: `1px solid ${t.border}`,
    paddingTop: 9,
  }),
  itemRow: (): StyleObject => ({
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
  }),
  summary: (): StyleObject => ({
    flex: 1,
    minWidth: 0,
    padding: 0,
    border: 0,
    background: "transparent",
    color: "inherit",
    textAlign: "left",
    cursor: "pointer",
  }),
  summaryHead: (): StyleObject => ({
    display: "flex",
    gap: 8,
    alignItems: "baseline",
    flexWrap: "wrap",
  }),
  question: (t: T, open: boolean): StyleObject => ({
    fontSize: 13.5,
    fontWeight: 650,
    color: open ? t.text : t.textDim,
  }),
  meta: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
  }),
  registration: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10,
    color: t.accent,
    border: `1px solid ${t.accent}66`,
    padding: "0 5px",
    borderRadius: 4,
  }),
  line: (t: T): StyleObject => ({
    fontSize: 12,
    color: t.muted,
    marginTop: 2,
  }),
  toggle: (t: T, open: boolean): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: open ? t.accent : t.muted,
    background: t.card,
    border: `1px solid ${open ? `${t.accent}66` : t.border}`,
    borderRadius: 6,
    padding: "5px 8px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  }),
  itemRef: (t: T): StyleObject => ({
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
    marginTop: 3,
  }),
  dialogue: (t: T): StyleObject => ({
    marginTop: 10,
    padding: 12,
    borderRadius: 8,
    background: t.card,
    border: `1px solid ${t.border}`,
  }),
  identity: (t: T): StyleObject => ({
    display: "flex",
    alignItems: "baseline",
    gap: 7,
    flexWrap: "wrap",
    marginBottom: 10,
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
  }),
  identityCode: (t: T): StyleObject => ({ color: t.textDim }),
  context: (open: boolean): StyleObject => ({
    display: "grid",
    gap: 8,
    marginBottom: open ? 12 : 0,
  }),
  contextLabel: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
  }),
  contextSummary: (t: T, exists: boolean): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 11,
    color: exists ? t.text : t.accent,
    cursor: "pointer",
  }),
  contextExcerpt: (t: T): StyleObject => ({
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    maxHeight: 320,
    overflow: "auto",
    margin: "8px 0 0",
    padding: 10,
    background: t.background,
    borderRadius: 6,
    fontFamily: t.mono,
    fontSize: 11,
    lineHeight: 1.45,
    color: t.textDim,
  }),
  noContext: (t: T, open: boolean): StyleObject => ({
    marginBottom: open ? 12 : 0,
    fontSize: 12,
    color: t.muted,
  }),
  answerLabel: (t: T): StyleObject => ({
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    color: t.text,
    marginBottom: 5,
  }),
  textarea: (t: T): StyleObject => ({
    width: "100%",
    resize: "vertical",
    boxSizing: "border-box",
    borderRadius: 7,
    border: `1px solid ${t.border}`,
    background: t.background,
    color: t.text,
    padding: "9px 10px",
    fontFamily: "inherit",
    fontSize: 13,
    lineHeight: 1.45,
  }),
  formActions: (): StyleObject => ({
    display: "flex",
    gap: 8,
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    flexWrap: "wrap",
  }),
  invariant: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
  }),
  counter: (t: T): StyleObject => ({
    fontFamily: t.mono,
    fontSize: 10.5,
    color: t.muted,
    fontVariantNumeric: "tabular-nums",
  }),
  submit: (t: T, submitting: boolean): StyleObject => ({
    borderRadius: 6,
    border: `1px solid ${t.accent}`,
    background: `${t.accent}20`,
    color: t.text,
    padding: "7px 11px",
    fontSize: 12,
    fontWeight: 700,
    cursor: submitting ? "wait" : "pointer",
  }),
  readOnly: (t: T): StyleObject => ({
    borderTop: `1px solid ${t.border}`,
    marginTop: 12,
    paddingTop: 10,
    fontSize: 12,
    lineHeight: 1.5,
    color: t.textDim,
  }),
  feedback: (t: T, tone: AttentionSubmitResult["tone"]): StyleObject => ({
    marginTop: 7,
    fontSize: 12,
    color: tone === "warn" ? t.accent : t.success,
  }),
};

// The properties that take a bare number, as React serializes them.
const UNITLESS = new Set([
  "flex", "flexGrow", "flexShrink", "fontWeight", "lineHeight", "opacity",
  "order", "zIndex", "zoom", "columnCount", "tabSize", "orphans", "widows",
]);

function kebab(name: string): string {
  return name.startsWith("--") ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

/** Serialize a style object the way React's server renderer does. */
export function styleAttribute(style: StyleObject): string {
  return Object.entries(style)
    .map(([name, value]) => {
      const rendered =
        typeof value === "number" && value !== 0 && !UNITLESS.has(name) && !name.startsWith("--")
          ? `${value}px`
          : String(value).trim();
      return `${kebab(name)}:${rendered}`;
    })
    .join(";");
}
