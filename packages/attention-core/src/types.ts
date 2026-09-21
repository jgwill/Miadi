/**
 * The attention item and panel vocabulary, shared by every host.
 *
 * Structural on purpose: any attention-compatible backend can supply an item,
 * and no renderer — React, vanilla DOM, or an HTML string on a server — owns a
 * URL, token, filesystem root, or medicine-wheel address.
 */

export interface AttentionContextView {
  ref: string;
  exists: boolean;
  excerpt?: string;
  error?: string;
}

export interface AttentionDecisionItem {
  id: string;
  question: string;
  state: "open" | "answered";
  episode?: string;
  unlocks?: string;
  asked?: string;
  answer?: string | null;
  answered_at?: string | null;
  registration?: "registered" | "pending" | "unregistered";
  context?: AttentionContextView[];
}

export interface AttentionSubmitResult {
  message?: string;
  tone?: "ok" | "warn";
}

export interface AttentionPanelTheme {
  background: string;
  card: string;
  text: string;
  textDim: string;
  muted: string;
  accent: string;
  border: string;
  success: string;
  mono: string;
}

export interface AttentionPanelLabels {
  title?: string;
  completeTitle?: string;
  openSuffix?: string;
  completeSuffix?: string;
  openTab?: string;
  historyTab?: string;
  viewDecisions?: string;
  hideDecisions?: string;
  review?: string;
  reviewReadOnly?: string;
  viewDecision?: string;
  close?: string;
  context?: string;
  noContext?: string;
  identity?: string;
  answer?: string;
  emptyAnswer?: string;
  placeholder?: string;
  confirm?: string;
  submitting?: string;
  invariant?: string;
  readOnly?: string;
}

export type AttentionInteraction = "answer" | "read-only";

/** Which list the panel shows: open work, answered history, or one quiet row. */
export type AttentionView = "open" | "history" | "summary";

/** Everything that changes while a person reads and answers. */
export interface AttentionPanelState {
  activeKey: string | null;
  selectedView: AttentionView;
  drafts: Record<string, string>;
  submitting: string | null;
  feedback: Record<string, AttentionSubmitResult>;
}

/** A host's navigation for one item, rendered and escaped by the package. */
export interface AttentionEpisodeLink {
  href: string;
  label: string;
}
