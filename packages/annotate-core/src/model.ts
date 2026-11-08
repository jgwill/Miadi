/**
 * The annotator's behaviour as plain functions: one state, one reducer, and the
 * questions every host asks of it. The DOM mount, the React host and any test
 * drive the same transitions, so they cannot disagree about when a mark may be
 * made or what a mark request carries.
 */

import { REACTIONS } from "./types.js";
import type {
  AnnotateBlock,
  AnnotatorAction,
  AnnotatorLabels,
  AnnotatorState,
  AnnotatorTheme,
  MarkAuthor,
  MarkRequest,
  Reaction,
  StoredMark,
} from "./types.js";

/** How long a selection the phone just cleared can still be used, in milliseconds. */
export const DEFAULT_GRACE_MS = 1500;

export const EMPTY_AUTHOR: MarkAuthor = { id: "", name: "" };

/** The cockpit's own look: dark, monospace, gold. Every text colour reads at 4.5:1 or better. */
export const DEFAULT_THEME: AnnotatorTheme = {
  surface: "#0e0e0e",
  panel: "#0a0a0a",
  selected: "#161308",
  border: "#2a2a2a",
  text: "#d0d0d0",
  textStrong: "#f0f0f0",
  muted: "#8a8a8a",
  accent: "#d4a843",
  onAccent: "#1c1c1c",
  danger: "#f87171",
  dangerSurface: "#2a1a1a",
  success: "#9fd8ad",
  successSurface: "#101d13",
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const DEFAULT_LABELS: AnnotatorLabels = {
  title: "Annotate",
  load: "load document",
  reload: "↺ load again",
  loading: "loading…",
  blocks: (n) => plural(n, "block"),
  pick: "select a block, or select words then",
  block: (i) => `block #${i}`,
  line: (n) => `line ${n}`,
  quote: "quote:",
  useSelection: "use selected words",
  clearQuote: "clear quote",
  selectionMissing: "select words inside the document above first, then tap “use selected words”",
  signedAs: "marks are signed as",
  enterName: "enter another name",
  signAs: (name) => `sign as ${name}`,
  enteredBy: (name) => `entered by ${name}`,
  unverified: "not verified",
  by: "by",
  authorIdPlaceholder: "id",
  authorNamePlaceholder: "name",
  authorNeeded: "needed to sign your marks",
  notePlaceholder: "Your note on this block…  (⌘/Ctrl + Enter to mark)",
  kinds: { comment: "comment", looks_good: "looks good", delete: "delete" },
  kindTitle: "looks good and delete anchor on selected words; a block mark is always a comment",
  mark: "mark",
  marking: "marking…",
  kindNeedsQuote: "that kind needs selected words",
  reactions: { up: "this part is good", down: "this part could be better" },
  thread: (n) => plural(n, "note"),
  reply: "reply",
  marks: (n) => `MARKS · ${n}`,
  refreshMarks: "refresh marks",
  unsigned: "unsigned",
  review: (n) => `REVIEW · ${plural(n, "mark")}`,
  deliver: (n) => `deliver ${n}`,
  delivering: "delivering…",
  submitToggle: "submit after delivering",
  delivered: (o) => `✓ ${plural(o.count, "mark")} delivered${o.submitted ? " and submitted" : ""}`,
  held: (o) => `held: ${o.held}. Nothing was written; the marks are safe.`,
  redeliver: "Deliver them later with:",
  nothingToDeliver: "nothing to deliver",
};

export function resolveTheme(theme?: Partial<AnnotatorTheme>): AnnotatorTheme {
  return { ...DEFAULT_THEME, ...(theme ?? {}) };
}

export function resolveLabels(labels?: Partial<AnnotatorLabels>): AnnotatorLabels {
  return {
    ...DEFAULT_LABELS,
    ...(labels ?? {}),
    kinds: { ...DEFAULT_LABELS.kinds, ...(labels?.kinds ?? {}) },
  };
}

export function initialState(overrides: Partial<AnnotatorState> = {}): AnnotatorState {
  return {
    loading: false,
    doc: null,
    selected: null,
    quote: null,
    note: "",
    kind: "comment",
    typed: EMPTY_AUTHOR,
    entering: false,
    marks: [],
    review: null,
    marking: false,
    submit: true,
    delivering: false,
    delivered: null,
    notice: null,
    errors: { load: null, mark: null, deliver: null },
    ...overrides,
  };
}

/** A new document starts a new review: selection, draft and results go; the author and the submit choice stay. */
function freshDocument(s: AnnotatorState): AnnotatorState {
  return {
    ...s,
    selected: null,
    quote: null,
    note: "",
    kind: "comment",
    marks: [],
    review: null,
    marking: false,
    delivering: false,
    delivered: null,
    notice: null,
    errors: { load: null, mark: null, deliver: null },
  };
}

export function reduce(s: AnnotatorState, a: AnnotatorAction): AnnotatorState {
  switch (a.type) {
    case "load:start":
      return { ...s, loading: true, errors: { ...s.errors, load: null } };
    case "load:done":
      return { ...freshDocument(s), loading: false, doc: a.doc, notice: a.notice ?? null };
    case "load:unchanged":
      return { ...s, loading: false };
    case "load:error":
      return { ...s, loading: false, errors: { ...s.errors, load: a.message } };
    case "select":
      return { ...s, selected: a.index, errors: { ...s.errors, mark: null } };
    case "quote":
      return { ...s, quote: a.quote, errors: { ...s.errors, mark: null } };
    case "quote:clear":
      return { ...s, quote: null };
    case "quote:missing":
      return { ...s, errors: { ...s.errors, mark: a.message } };
    case "note":
      return { ...s, note: a.text };
    case "kind":
      return { ...s, kind: a.kind };
    case "typed":
      return { ...s, typed: a.author };
    case "entering":
      return { ...s, entering: a.on };
    case "mark:start":
      return { ...s, marking: true, delivered: null, errors: { ...s.errors, mark: null } };
    case "mark:done":
      return { ...s, marking: false, review: a.outcome, note: "", quote: null, kind: "comment" };
    case "mark:error":
      return { ...s, marking: false, errors: { ...s.errors, mark: a.message } };
    case "react:start":
      return { ...s, marking: true, delivered: null, errors: { ...s.errors, mark: null } };
    case "react:done":
      return { ...s, marking: false, review: a.outcome };
    case "react:error":
      return { ...s, marking: false, errors: { ...s.errors, mark: a.message } };
    case "marks":
      return { ...s, marks: a.marks };
    case "submit":
      return { ...s, submit: a.on };
    case "deliver:start":
      return { ...s, delivering: true, delivered: null, errors: { ...s.errors, deliver: null } };
    case "deliver:done":
      return { ...s, delivering: false, delivered: a.outcome };
    case "deliver:error":
      return { ...s, delivering: false, errors: { ...s.errors, deliver: a.message } };
    case "notice":
      return { ...s, notice: a.text };
  }
}

export function typedReady(s: AnnotatorState): boolean {
  return s.typed.id.trim().length > 0 && s.typed.name.trim().length > 0;
}

/** looks_good and delete anchor on selected words; a block mark is always a comment. */
export function kindNeedsQuote(s: AnnotatorState): boolean {
  return s.kind !== "comment" && !s.quote;
}

/**
 * The text a "looks good" mark carries when the person typed nothing: choosing
 * the kind already says it (Guillaume's screenwalk, 2026-10-16, review
 * a425d070: "I should be able to click Mark").
 */
export const LOOKS_GOOD_TEXT = "👍 looks good";

export function canMark(s: AnnotatorState): boolean {
  return (
    s.doc !== null &&
    (s.note.trim().length > 0 || s.kind === "looks_good") &&
    (s.selected !== null || s.quote !== null) &&
    !s.marking &&
    !kindNeedsQuote(s) &&
    // A person who chose to enter another name must finish it; otherwise the
    // mark would silently go out under their own signature.
    (!s.entering || typedReady(s))
  );
}

/** Marks made here set `review`; marks other people made show in `marks`. */
export function markCount(s: AnnotatorState): number {
  return Math.max(s.review?.count ?? 0, s.marks.length);
}

/** Marks made here that have not been delivered yet. A new document must not wipe them unannounced. */
export function hasUndelivered(s: AnnotatorState): boolean {
  return (s.review?.count ?? 0) > 0 && !s.delivered?.delivered;
}

/**
 * The request a mark sends. The author is left out when the person is signed
 * in — the host takes it from the token and refuses a different one — and when
 * the typed fields are incomplete, so a host that can vouch for the person
 * (a trusted network identity) still can. A signed-in person who chose to
 * enter another name sends it with `entered: true`: the host keeps the name as
 * typed and records the signer as the one who carried it.
 */
export function markRequest(
  s: AnnotatorState,
  identity: { signedAs: MarkAuthor | null; typed?: MarkAuthor },
): MarkRequest {
  const text = s.note.trim().length === 0 && s.kind === "looks_good" ? LOOKS_GOOD_TEXT : s.note;
  const request: MarkRequest = s.quote
    ? { quote: s.quote, text, kind: s.kind }
    : { block: s.selected ?? 0, text };
  return signRequest(request, s, identity);
}

/** A thumbs up or down on one block, signed by the same rule as a mark. */
export function reactionRequest(
  s: AnnotatorState,
  block: number,
  reaction: Reaction,
  identity: { signedAs: MarkAuthor | null; typed?: MarkAuthor },
): MarkRequest {
  return signRequest({ block, text: REACTIONS[reaction] }, s, identity);
}

function signRequest(
  request: MarkRequest,
  s: AnnotatorState,
  identity: { signedAs: MarkAuthor | null; typed?: MarkAuthor },
): MarkRequest {
  const typed = identity.typed ?? s.typed;
  const entering = identity.signedAs !== null && s.entering;
  const author =
    (!identity.signedAs || entering) && typed.id.trim() && typed.name.trim()
      ? { id: typed.id.trim(), name: typed.name.trim() }
      : undefined;
  if (author) request.author = author;
  if (author && entering) request.entered = true;
  return request;
}

/** Who the reader's marks are signed as: the signed-in person, else the typed id. */
export function readerId(s: AnnotatorState, signedAs: MarkAuthor | null): string | null {
  if (signedAs && !s.entering) return signedAs.id;
  return s.typed.id.trim() || null;
}

/** Whether the person may react now: a document, no mark under way, and a finished name when entering one. */
export function canReact(s: AnnotatorState): boolean {
  return s.doc !== null && !s.marking && (!s.entering || typedReady(s));
}

/** The reaction a stored mark is, or null for a note. */
export function reactionOf(mark: Pick<StoredMark, "text">): Reaction | null {
  const text = mark.text.trim();
  if (text === REACTIONS.up) return "up";
  if (text === REACTIONS.down) return "down";
  return null;
}

/**
 * The block a stored mark sits on. The block the store recorded wins, when it
 * names a block of this document and that block still holds the mark's words.
 * Otherwise the first block whose text holds the quote (a block mark's quote is
 * the block's own text, a word mark's is the words). Null when no block holds
 * it, such as a mark on an earlier reply.
 */
export function blockOfMark(blocks: readonly AnnotateBlock[], mark: Pick<StoredMark, "quote" | "block">): number | null {
  const quote = mark.quote.trim();
  if (typeof mark.block === "number") {
    const recorded = blocks.find((b) => b.index === mark.block);
    // A store's quote can drop markup (backticks) the block keeps, so only a quote that fits nowhere moves it.
    if (recorded && (!quote || recorded.text.includes(quote) || !blocks.some((b) => b.text.includes(quote)))) return recorded.index;
  }
  if (!quote) return null;
  const found = blocks.find((b) => b.text.includes(quote)) ?? blocks.find((b) => quote.includes(b.text.trim()) && b.text.trim());
  return found ? found.index : null;
}

export interface BlockThread {
  /** Notes on the block, in the order the host listed them. */
  notes: StoredMark[];
  reactions: Record<Reaction, number>;
  /** Reactions the reader already left here: one each per author, since a mark cannot be taken back. */
  mine: Record<Reaction, boolean>;
}

/**
 * Every mark beside the block it is on, the thread a reader opens there, and
 * the marks no block holds. Reactions are counted, not listed.
 */
export function threadsOf(
  blocks: readonly AnnotateBlock[],
  marks: readonly StoredMark[],
  me: string | null = null,
): { byBlock: Map<number, BlockThread>; unplaced: StoredMark[] } {
  const byBlock = new Map<number, BlockThread>();
  const unplaced: StoredMark[] = [];
  for (const m of marks) {
    const index = blockOfMark(blocks, m);
    if (index === null) {
      unplaced.push(m);
      continue;
    }
    const thread = byBlock.get(index) ?? { notes: [], reactions: { up: 0, down: 0 }, mine: { up: false, down: false } };
    const reaction = reactionOf(m);
    if (reaction) {
      thread.reactions[reaction] += 1;
      if (me && m.author === me) thread.mine[reaction] = true;
    } else thread.notes.push(m);
    byBlock.set(index, thread);
  }
  return { byBlock, unplaced };
}

/** CSS custom properties for the root element; the stylesheet reads them. */
export function themeVars(theme: AnnotatorTheme): Record<string, string> {
  return {
    "--annotate-surface": theme.surface,
    "--annotate-panel": theme.panel,
    "--annotate-selected": theme.selected,
    "--annotate-border": theme.border,
    "--annotate-text": theme.text,
    "--annotate-text-strong": theme.textStrong,
    "--annotate-muted": theme.muted,
    "--annotate-accent": theme.accent,
    "--annotate-on-accent": theme.onAccent,
    "--annotate-danger": theme.danger,
    "--annotate-danger-surface": theme.dangerSurface,
    "--annotate-success": theme.success,
    "--annotate-success-surface": theme.successSurface,
    "--annotate-mono": theme.mono,
  };
}

/** Marks longer than this show their quote truncated in the list. */
export const MARK_QUOTE_PREVIEW = 80;

export function previewQuote(quote: string): string {
  return quote.length > MARK_QUOTE_PREVIEW ? `${quote.slice(0, MARK_QUOTE_PREVIEW)}…` : quote;
}
