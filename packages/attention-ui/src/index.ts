/**
 * Reusable human interface for Chronicle ATTENTION.
 *
 * The package is transport-agnostic: it never fetches, resolves a path, holds
 * a token, or knows a medicine-wheel URL. A host passes items and an onAnswer
 * callback, then chooses its own API/MCP/local transaction adapter and theme.
 *
 * Refs: jgwill/Miadi#631, jgwill/Miadi#635
 */

export { AttentionPanel } from "./attention-panel.js";
export type {
  AttentionContextView,
  AttentionDecisionItem,
  AttentionInteraction,
  AttentionPanelLabels,
  AttentionPanelProps,
  AttentionPanelTheme,
  AttentionSubmitResult,
} from "./attention-panel.js";
