/**
 * Reusable human interface for Chronicle ATTENTION.
 *
 * The package is transport-agnostic: it never fetches, resolves a path, holds
 * a token, or knows a medicine-wheel URL. A host passes items and an onAnswer
 * callback, then chooses its own API/MCP/local transaction adapter and theme.
 *
 * Ref: jgwill/Miadi#631
 */

export { AttentionPanel } from "./attention-panel.js"
export type {
  AttentionContextView,
  AttentionDecisionItem,
  AttentionPanelLabels,
  AttentionPanelProps,
  AttentionPanelTheme,
  AttentionSubmitResult,
} from "./attention-panel.js"
