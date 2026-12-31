/** The colours and faces the components draw with: custom properties a host may set, whose defaults are Miadi's dark ground. */
export const PALETTE = {
  panel: "var(--plan-ui-panel, #1c1c1c)",
  card: "var(--plan-ui-card, #242424)",
  row: "var(--plan-ui-row, #202020)",
  border: "var(--plan-ui-border, #404040)",
  borderMid: "var(--plan-ui-border-mid, #383838)",
  text: "var(--plan-ui-text, #f9f9f9)",
  textDim: "var(--plan-ui-dim, #d0d0d0)",
  faint: "var(--plan-ui-faint, #959595)",
  accent: "var(--plan-ui-accent, #d4a843)",
  onAccent: "var(--plan-ui-on-accent, #151515)",
  live: "var(--plan-ui-live, #6cc28a)",
} as const
export const FAILED = "var(--plan-ui-warn, #ff7b72)"
export const FONT_MONO = "var(--plan-ui-mono, 'JetBrains Mono', ui-monospace, monospace)"
