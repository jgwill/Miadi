/**
 * The panel's behaviour as plain functions: which view is showing, what each
 * control says, and whether an answer may be recorded. Every renderer calls
 * these, so a phone and a web room cannot disagree about what the panel means.
 */

import type {
  AttentionDecisionItem,
  AttentionInteraction,
  AttentionPanelLabels,
  AttentionPanelState,
  AttentionPanelTheme,
  AttentionView,
} from "./types.js";

export const DEFAULT_ANSWER_MAX_LENGTH = 10_000;

export const DEFAULT_THEME: AttentionPanelTheme = {
  background: "#151515",
  card: "#202020",
  text: "#f4f4f5",
  textDim: "#a1a1aa",
  muted: "#8b8b93",
  accent: "#eab308",
  border: "#3f3f46",
  success: "#86efac",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

export const DEFAULT_LABELS: Required<AttentionPanelLabels> = {
  title: "Needs attention",
  completeTitle: "Attention complete",
  openSuffix: "choose one to review and answer",
  completeSuffix: "decisions recorded",
  openTab: "Open",
  historyTab: "History",
  viewDecisions: "View Decisions",
  hideDecisions: "Hide Decisions",
  review: "Review & Answer",
  reviewReadOnly: "Review",
  viewDecision: "View Decision",
  close: "Close",
  context: "Cited context",
  noContext:
    "No cited context was attached. Use the question and its unlocks statement as the decision boundary.",
  identity: "Attention ID",
  answer: "Your answer — this becomes part of the record",
  emptyAnswer: "Write an answer before recording it.",
  placeholder: "Give the word that releases this held decision…",
  confirm: "Record Answer",
  submitting: "Recording…",
  invariant:
    "Saved to this episode first · wheel sync verified when reachable · no silent overwrite",
  readOnly: "View only — answering is available from an authorized host.",
};

function definedOnly<T extends object>(value: T | undefined): Partial<T> {
  const out: Partial<T> = {};
  if (!value) return out;
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) (out as Record<string, unknown>)[key] = entry;
  }
  return out;
}

/** A host overrides any label; an explicitly undefined one keeps the default. */
export function resolveLabels(
  labels?: AttentionPanelLabels,
): Required<AttentionPanelLabels> {
  return { ...DEFAULT_LABELS, ...definedOnly(labels) };
}

export function resolveTheme(
  theme?: Partial<AttentionPanelTheme>,
): AttentionPanelTheme {
  return { ...DEFAULT_THEME, ...definedOnly(theme) };
}

export function safeDomToken(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "-");
}

/** Stable per-item key: an id is unique inside an episode, not across one. */
export function itemKey(item: Pick<AttentionDecisionItem, "id" | "episode">): string {
  return `${item.episode ?? "episode"}:${item.id}`;
}

export function partitionItems<T extends AttentionDecisionItem>(
  items: readonly T[],
): { open: T[]; answered: T[] } {
  return {
    open: items.filter((item) => item.state === "open"),
    answered: items.filter((item) => item.state === "answered"),
  };
}

/**
 * The first state a panel shows. A deep link opens its item on the first
 * render — server-side included — so the reader lands on the question instead
 * of on the list holding it; an answered item opens under History.
 */
export function initialPanelState(
  items: readonly AttentionDecisionItem[],
  initialOpenId?: string,
): AttentionPanelState {
  const linked = initialOpenId
    ? items.find((item) => item.id === initialOpenId)
    : undefined;
  const openCount = items.filter((item) => item.state === "open").length;
  return {
    activeKey: linked ? itemKey(linked) : null,
    selectedView:
      linked?.state === "answered" ? "history" : openCount > 0 ? "open" : "summary",
    drafts: {},
    submitting: null,
    feedback: {},
  };
}

/**
 * The view actually shown. A selection can go stale when items change (the
 * last open item is answered, say); the panel falls back instead of showing
 * an empty list.
 */
export function resolveView(
  selected: AttentionView,
  openCount: number,
  answeredCount: number,
): AttentionView {
  if (selected === "history" && answeredCount === 0)
    return openCount > 0 ? "open" : "summary";
  if (selected === "open" && openCount === 0) return "summary";
  if (selected === "summary" && openCount > 0) return "open";
  return selected;
}

export function canAnswerWith(
  interaction: AttentionInteraction,
  hasAnswerHandler: boolean,
): boolean {
  return interaction === "answer" && hasAnswerHandler;
}

export function headingText(
  urgent: boolean,
  labels: Required<AttentionPanelLabels>,
): string {
  return urgent ? labels.title : labels.completeTitle;
}

export function headingMeta(input: {
  parseError?: string;
  openCount: number;
  answeredCount: number;
  labels: Required<AttentionPanelLabels>;
}): string {
  if (input.parseError) return "attention.json could not be read";
  if (input.openCount > 0) return `${input.openCount} open · ${input.labels.openSuffix}`;
  return `${input.answeredCount} ${input.labels.completeSuffix}`;
}

export function toggleLabel(input: {
  active: boolean;
  open: boolean;
  canAnswer: boolean;
  labels: Required<AttentionPanelLabels>;
}): string {
  const { active, open, canAnswer, labels } = input;
  if (active) return labels.close;
  if (!open) return labels.viewDecision;
  return canAnswer ? labels.review : labels.reviewReadOnly;
}

export type AnswerValidation =
  | { ok: true; answer: string }
  | { ok: false; message: string };

/** The answer as it will be recorded, or why it cannot be. */
export function validateAnswer(
  draft: string,
  labels: Required<AttentionPanelLabels>,
  maxLength = DEFAULT_ANSWER_MAX_LENGTH,
): AnswerValidation {
  const answer = draft.trim();
  if (!answer) return { ok: false, message: labels.emptyAnswer };
  if (answer.length > maxLength)
    return { ok: false, message: `The answer exceeds ${maxLength} characters.` };
  return { ok: true, answer };
}
