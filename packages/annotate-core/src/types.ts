/**
 * The annotator's vocabulary: what any annotated document has, whoever serves
 * it. A tmux pane, a vessel path or a shell command is a host's business and
 * never appears here; `@miadi/tide` extends these types with its own.
 */

export type MarkKind = "comment" | "looks_good" | "delete";
export const MARK_KINDS: readonly MarkKind[] = ["comment", "looks_good", "delete"];

/**
 * A quick mark on a whole block: thumbs up or down, no typed note. It is stored
 * as an ordinary block mark whose text is the emoji, so every host and the
 * terminal TUI read it without a new field.
 */
export type Reaction = "up" | "down";

/**
 * Someone present on a document, as the host's presence feed tells it, drawn
 * in the thread of the part they are on: who, and what and where ("writing ·
 * in the terminal annotating-t2:0.0"). Never the words of their note.
 */
export interface AnnotatePresence {
  /** The part they are on. */
  block: number;
  /** Who, as a person reads it. */
  who: string;
  /** What they are doing there, and from where. */
  label: string;
}
export const REACTIONS: Readonly<Record<Reaction, string>> = { up: "👍", down: "👎" };

/** Who a mark is by. `id` is stable and filterable; `name` is what a reader sees. */
export interface MarkAuthor {
  id: string;
  name: string;
}

/**
 * How the author named on a mark was known. `signed`: a verified token belongs
 * to the author. `asserted`: the host vouched for the author, such as a trusted
 * network identity. `typed`: the name was entered by hand, and the mark's `by`
 * says whose request carried it when anyone could be named.
 */
export type AuthorBasis = "signed" | "asserted" | "typed";
export const AUTHOR_BASES: readonly AuthorBasis[] = ["signed", "asserted", "typed"];

/** One block of the document as the host split it. `row` is its 0-based first line. */
export interface AnnotateBlock {
  index: number;
  kind: string;
  row: number;
  text: string;
}

/**
 * Exact words in the document, with a little of the text on either side so a
 * phrase that appears more than once still names one place (the W3C Web
 * Annotation `TextQuoteSelector`: exact, prefix, suffix).
 */
export interface QuoteSelector {
  exact: string;
  prefix?: string;
  suffix?: string;
}

export interface AnnotateDocument {
  /** The host's handle for the document; sent back with every mark and delivery. */
  id: string;
  text: string;
  blocks: AnnotateBlock[];
  /** True when the host reopened an earlier copy that already carries marks. */
  reopened?: boolean;
  /** A short line the host wants shown beside the block count. */
  note?: string;
}

export interface MarkRequest {
  block?: number;
  quote?: QuoteSelector;
  text: string;
  kind?: MarkKind;
  /** Left out when the person is signed in: the host takes the author from the token. */
  author?: MarkAuthor;
  /**
   * Signed in, the person entered `author` on purpose to name someone else.
   * The host records the name as typed, carried by the signer, instead of
   * refusing it.
   */
  entered?: boolean;
}

/** One mark as the host's store holds it. Marks made before attribution answer null. */
export interface StoredMark {
  id: string;
  author: string | null;
  author_name: string | null;
  /** How `author` was known. Absent or null on marks made before the basis was recorded. */
  author_basis?: AuthorBasis | null;
  /** Whose request carried the mark: the signer, else the identity the host vouched for. Null when nobody could be named. */
  author_by?: string | null;
  author_by_name?: string | null;
  text: string;
  quote: string;
  /** The block the store anchored the mark on, when it records one. Words repeat across blocks; this does not. */
  block?: number | null;
  created_at: string | null;
}

export interface ReviewView {
  /** The numbered review exactly as the host exports it; empty when count is 0. */
  review: string;
  count: number;
}

export interface MarkOutcome extends ReviewView {
  /** How many new records received the author. */
  stamped?: number;
}

export interface DeliverOutcome {
  delivered: boolean;
  submitted: boolean;
  count: number;
  /** Why the host refused to deliver, when it did: "COMPOSING", "BUSY mid-turn", "gone". */
  held: string | null;
  /** A command that delivers the same review later, when the host has one. */
  redeliver?: string;
}

/** The seam every host fills. The transport knows which document is current. */
export interface AnnotateTransport {
  load(): Promise<AnnotateDocument>;
  mark(request: MarkRequest): Promise<MarkOutcome>;
  marks(): Promise<StoredMark[]>;
  deliver?(options: { submit: boolean }): Promise<DeliverOutcome>;
}

export interface AnnotatorErrors {
  load: string | null;
  mark: string | null;
  deliver: string | null;
}

/** Where the note box sits: under the blocks ("bottom"), or under the picked block ("inline"). */
export type ComposerPlacement = "bottom" | "inline";

export interface AnnotatorState {
  loading: boolean;
  doc: AnnotateDocument | null;
  selected: number | null;
  quote: QuoteSelector | null;
  note: string;
  kind: MarkKind;
  /** The author typed into the form: used when nobody is signed in, or when a signed-in person enters another name. */
  typed: MarkAuthor;
  /** Signed in, the person chose to enter another author's name for their marks. */
  entering: boolean;
  marks: StoredMark[];
  /** The review as the last mark made here left it. */
  review: MarkOutcome | null;
  marking: boolean;
  /** Submit (press Enter) after delivering. */
  submit: boolean;
  delivering: boolean;
  delivered: DeliverOutcome | null;
  /** A status line: a new document arrived, or the other side answered. */
  notice: string | null;
  errors: AnnotatorErrors;
}

export type AnnotatorAction =
  | { type: "load:start" }
  | { type: "load:done"; doc: AnnotateDocument; notice?: string | null }
  /** The host was asked for a newer document and still had the same one. */
  | { type: "load:unchanged" }
  | { type: "load:error"; message: string }
  | { type: "select"; index: number }
  | { type: "quote"; quote: QuoteSelector }
  | { type: "quote:clear" }
  | { type: "quote:missing"; message: string }
  | { type: "note"; text: string }
  | { type: "kind"; kind: MarkKind }
  | { type: "typed"; author: MarkAuthor }
  | { type: "entering"; on: boolean }
  | { type: "mark:start" }
  | { type: "mark:done"; outcome: MarkOutcome }
  | { type: "mark:error"; message: string }
  /** A reaction is a mark that leaves the draft (note, quote, kind) as it was. */
  | { type: "react:start" }
  | { type: "react:done"; outcome: MarkOutcome }
  | { type: "react:error"; message: string }
  | { type: "marks"; marks: StoredMark[] }
  | { type: "submit"; on: boolean }
  | { type: "deliver:start" }
  | { type: "deliver:done"; outcome: DeliverOutcome }
  | { type: "deliver:error"; message: string }
  | { type: "notice"; text: string | null };

/**
 * Colours and the monospace stack. The stylesheet reads them as CSS custom
 * properties set on the annotator's root, so a host restyles it without
 * touching a selector.
 */
export interface AnnotatorTheme {
  /** Blocks, inputs. */
  surface: string;
  /** The marks and review boxes. */
  panel: string;
  /** A selected block. */
  selected: string;
  border: string;
  text: string;
  /** Typed text in the note and author fields. */
  textStrong: string;
  muted: string;
  accent: string;
  onAccent: string;
  danger: string;
  dangerSurface: string;
  success: string;
  successSurface: string;
  mono: string;
}

export interface AnnotatorLabels {
  title: string;
  load: string;
  reload: string;
  loading: string;
  blocks: (count: number) => string;
  pick: string;
  block: (index: number) => string;
  line: (line: number) => string;
  quote: string;
  useSelection: string;
  clearQuote: string;
  selectionMissing: string;
  signedAs: string;
  /** Signed in: the button that opens the author fields to enter another name. */
  enterName: string;
  /** Entering another name: the button that returns to the signer's own name. */
  signAs: (name: string) => string;
  /** Beside a typed author: whose request carried it. */
  enteredBy: (name: string) => string;
  /** Beside a typed author nobody vouched for. */
  unverified: string;
  by: string;
  authorIdPlaceholder: string;
  authorNamePlaceholder: string;
  authorNeeded: string;
  notePlaceholder: string;
  kinds: Record<MarkKind, string>;
  kindTitle: string;
  mark: string;
  marking: string;
  kindNeedsQuote: string;
  /** What each reaction button says to a screen reader and in its tooltip. */
  reactions: Record<Reaction, string>;
  /** Beside a block: how many notes its thread holds. */
  thread: (count: number) => string;
  /** In a block's thread: the button that points the note box at that block. */
  reply: string;
  marks: (count: number) => string;
  refreshMarks: string;
  unsigned: string;
  review: (count: number) => string;
  deliver: (count: number) => string;
  delivering: string;
  /** Empty hides the toggle. */
  submitToggle: string;
  delivered: (outcome: DeliverOutcome) => string;
  held: (outcome: DeliverOutcome) => string;
  redeliver: string;
  nothingToDeliver: string;
}
