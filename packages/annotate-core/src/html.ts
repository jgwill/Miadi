/**
 * The annotator as an HTML string — for a server that renders pages from
 * templates, and for the vanilla DOM mount, which re-renders from it.
 *
 * The markup is the React annotator's markup: same elements, same `annotate-*`
 * classes, same `data-annotate-*` hooks. `@miadi/annotate-ui` holds a parity
 * test that renders both and compares them. Styling lives in the stylesheet
 * (`@miadi/annotate-core/styles.css`); the only inline style is the theme, as
 * CSS custom properties on the root.
 */

import {
  canMark,
  canReact,
  kindNeedsQuote,
  markCount,
  previewQuote,
  readerId,
  resolveLabels,
  resolveTheme,
  themeVars,
  threadsOf,
  typedReady,
} from "./model.js";
import { attributionNote } from "./author.js";
import { MARK_KINDS, REACTIONS } from "./types.js";
import type {
  AnnotatorLabels,
  AnnotatorState,
  AnnotatorTheme,
  ComposerPlacement,
  MarkAuthor,
  Reaction,
  StoredMark,
} from "./types.js";

export interface AnnotatorHtmlInput {
  state: AnnotatorState;
  /** The signed-in person, when the host knows one: the author fields give way to a line naming them. */
  signedAs?: MarkAuthor | null;
  labels?: Partial<AnnotatorLabels>;
  theme?: Partial<AnnotatorTheme>;
  /** Render the deliver bar. True when the transport can deliver. */
  canDeliver?: boolean;
  /** Host markup appended in the footer slot, trusted as given (the host escapes its own values). */
  footerHtml?: string;
  className?: string;
  /** Leave out the title, load button and block count: the host draws its own. */
  hideHead?: boolean;
  /**
   * Where the note box sits. "bottom" (default): under the blocks. "inline": under
   * the picked block, so the part, its thread and the note being written stay
   * together, and nothing is drawn under the blocks but the review and deliver.
   */
  composer?: ComposerPlacement;
}

/** One mark as a line: author, how they were known, the note, and the words it is on. */
function markLine(m: StoredMark, L: AnnotatorLabels, className: string, showQuote: boolean): string {
  let row = el(
    "span",
    { class: `annotate-mark-author${m.author_name ? "" : " is-unsigned"}` },
    escapeHtml(m.author_name ?? L.unsigned),
  );
  const note = attributionNote(m, L);
  if (note) row += el("span", { class: "annotate-mark-by" }, escapeHtml(` (${note})`));
  row += escapeHtml(` · ${m.text}`);
  if (m.quote && showQuote) {
    row += el("span", { class: "annotate-mark-quote" }, escapeHtml(` — “${previewQuote(m.quote)}”`));
  }
  return el("div", { class: className }, row);
}

const REACTION_ORDER: readonly Reaction[] = ["up", "down"];

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type AttrValue = string | number | boolean | null | undefined;

function attrs(list: Record<string, AttrValue>): string {
  let out = "";
  for (const [name, value] of Object.entries(list)) {
    if (value === undefined || value === null || value === false) continue;
    out += value === true ? ` ${name}` : ` ${name}="${escapeHtml(value)}"`;
  }
  return out;
}

function el(tag: string, list: Record<string, AttrValue>, inner = ""): string {
  return `<${tag}${attrs(list)}>${inner}</${tag}>`;
}

/** The theme as a style attribute value, serialized the way React serializes custom properties. */
export function styleAttribute(style: Record<string, string>): string {
  return Object.entries(style)
    .map(([name, value]) => `${name}:${String(value).trim()}`)
    .join(";");
}

const button = (action: string, className: string, label: string, disabled = false) =>
  el("button", { type: "button", class: className, "data-annotate-action": action, disabled }, escapeHtml(label));

/** The note box: what the mark is on, who signs it, the note, its kind and the mark button. */
function composerHtml(s: AnnotatorState, L: AnnotatorLabels, input: AnnotatorHtmlInput): string {
  const inline = input.composer === "inline";
  // Inline, the box is under its block: naming the block again only takes room.
  let target = inline && !s.quote ? "" : el(
    "span",
    { class: "annotate-target" },
    escapeHtml(s.quote ? L.quote : s.selected !== null ? L.block(s.selected) : L.pick),
  );
  if (s.quote) target += el("span", { class: "annotate-quote", title: s.quote.exact }, escapeHtml(`“${s.quote.exact}”`));
  target += button("use-selection", "annotate-btn annotate-btn-small", L.useSelection);
  if (s.quote) target += button("clear-quote", "annotate-btn annotate-btn-small", L.clearQuote);
  let composer = el("div", { class: "annotate-row" }, target);

  if (input.signedAs && !s.entering) {
    composer += el(
      "div",
      { class: "annotate-signed" },
      escapeHtml(`${L.signedAs} `) +
        el("span", {}, escapeHtml(input.signedAs.name)) +
        button("enter-name", "annotate-btn annotate-btn-small", L.enterName),
    );
  } else {
    let author = el("span", { class: "annotate-by" }, escapeHtml(L.by));
    author += `<input${attrs({
      class: "annotate-input annotate-author-id",
      "data-annotate-field": "author-id",
      value: s.typed.id,
      placeholder: L.authorIdPlaceholder,
      "aria-label": L.authorIdPlaceholder,
      spellcheck: "false",
      autocomplete: "off",
    })}>`;
    author += `<input${attrs({
      class: "annotate-input annotate-author-name",
      "data-annotate-field": "author-name",
      value: s.typed.name,
      placeholder: L.authorNamePlaceholder,
      "aria-label": L.authorNamePlaceholder,
      autocomplete: "off",
    })}>`;
    if (input.signedAs) {
      author += el("span", { class: "annotate-hint" }, escapeHtml(L.enteredBy(input.signedAs.name)));
      author += button("sign-as", "annotate-btn annotate-btn-small", L.signAs(input.signedAs.name));
    } else if (!typedReady(s)) {
      author += el("span", { class: "annotate-hint" }, escapeHtml(L.authorNeeded));
    }
    composer += el("div", { class: "annotate-row annotate-author" }, author);
  }

  composer += el(
    "textarea",
    {
      class: "annotate-note",
      "data-annotate-field": "note",
      rows: 2,
      placeholder: L.notePlaceholder,
      "aria-label": L.notePlaceholder,
    },
    escapeHtml(s.note),
  );

  const options = MARK_KINDS.map((k) =>
    el("option", { value: k, selected: s.kind === k }, escapeHtml(L.kinds[k])),
  ).join("");
  let row = el(
    "select",
    { class: "annotate-btn annotate-kind", "data-annotate-field": "kind", title: L.kindTitle, "aria-label": L.kindTitle },
    options,
  );
  row += button("mark", "annotate-btn annotate-btn-primary annotate-btn-mark", s.marking ? L.marking : L.mark, !canMark(s));
  if (kindNeedsQuote(s)) row += el("span", { class: "annotate-hint" }, escapeHtml(L.kindNeedsQuote));
  composer += el("div", { class: "annotate-row" }, row);
  if (s.errors.mark) composer += el("div", { class: "annotate-error", role: "alert" }, escapeHtml(s.errors.mark));
  return el("div", { class: "annotate-composer", "data-annotate-composer": "" }, composer);
}

export function renderAnnotatorHtml(input: AnnotatorHtmlInput): string {
  const s = input.state;
  const L = resolveLabels(input.labels);
  const theme = resolveTheme(input.theme);
  const doc = s.doc;
  const inline = input.composer === "inline";
  const parts: string[] = [];

  // head
  if (!input.hideHead) {
    const loadLabel = s.loading ? L.loading : doc ? L.reload : L.load;
    let head = el("span", { class: "annotate-title" }, escapeHtml(L.title));
    head += button("load", "annotate-btn annotate-btn-accent", loadLabel, s.loading);
    if (doc) {
      head += el("span", { class: "annotate-meta" }, escapeHtml(`${L.blocks(doc.blocks.length)}${doc.note ? ` · ${doc.note}` : ""}`));
    }
    parts.push(el("div", { class: "annotate-head" }, head));
  }
  if (s.errors.load) parts.push(el("div", { class: "annotate-error", role: "alert" }, escapeHtml(s.errors.load)));
  if (s.notice) parts.push(el("div", { class: "annotate-notice", role: "status" }, escapeHtml(s.notice)));

  if (doc) {
    // blocks, each with its thread beside it
    const { byBlock, unplaced } = threadsOf(doc.blocks, s.marks, readerId(s, input.signedAs ?? null));
    const reactable = canReact(s);
    const blocks = doc.blocks
      .map((b) => {
        const kind =
          el("span", {}, escapeHtml(`#${b.index}`)) +
          el("span", {}, escapeHtml(b.kind)) +
          el("span", {}, escapeHtml(L.line(b.row + 1)));
        const block = el(
          "div",
          {
            class: `annotate-block${s.selected === b.index ? " is-selected" : ""}`,
            role: "button",
            tabindex: 0,
            "aria-pressed": String(s.selected === b.index),
            "data-annotate-block": b.index,
          },
          el("div", { class: "annotate-block-kind" }, kind) + el("pre", {}, escapeHtml(b.text)),
        );
        const thread = byBlock.get(b.index);
        let reactions = REACTION_ORDER.map((r) => {
          const n = thread?.reactions[r] ?? 0;
          const mine = thread?.mine[r] ?? false;
          return el(
            "button",
            {
              type: "button",
              class: "annotate-btn annotate-btn-small annotate-react",
              "data-annotate-action": "react",
              "data-annotate-reaction": r,
              "data-annotate-react-block": b.index,
              title: L.reactions[r],
              "aria-label": `${L.reactions[r]} (#${b.index})`,
              "aria-pressed": String(mine),
              disabled: !reactable || mine,
            },
            escapeHtml(n > 0 ? `${REACTIONS[r]} ${n}` : REACTIONS[r]),
          );
        }).join("");
        if (thread && thread.notes.length > 0) {
          reactions += el("span", { class: "annotate-thread-count" }, escapeHtml(L.thread(thread.notes.length)));
        }
        let aside = el("div", { class: "annotate-reactions" }, reactions);
        // Words marked inside the block are quoted; a mark on the whole block is not.
        for (const m of thread?.notes ?? []) aside += markLine(m, L, "annotate-thread-mark", m.quote.trim() !== b.text.trim());
        // Inline, the picked block holds the note box itself, so it needs no reply button.
        const writing = inline && s.selected === b.index;
        if (!writing) aside += el(
          "button",
          {
            type: "button",
            class: "annotate-btn annotate-btn-small annotate-reply",
            "data-annotate-action": "reply",
            "data-annotate-reply-block": b.index,
            "aria-label": `${L.reply} (#${b.index})`,
          },
          escapeHtml(L.reply),
        );
        return el(
          "div",
          { class: "annotate-part", "data-annotate-part": b.index },
          block +
            el("div", { class: "annotate-thread", "data-annotate-thread": b.index }, aside) +
            (writing ? composerHtml(s, L, input) : ""),
        );
      })
      .join("");
    parts.push(el("div", { class: "annotate-blocks", "data-annotate-blocks": "" }, blocks));

    if (!inline) parts.push(composerHtml(s, L, input));


    // marks, including other people's
    let marks = el(
      "div",
      { class: "annotate-row" },
      el("span", { class: "annotate-caption" }, escapeHtml(L.marks(s.marks.length))) +
        button("refresh-marks", "annotate-btn annotate-btn-small", L.refreshMarks),
    );
    // Marks no block holds; the others are in their block's thread.
    for (const m of unplaced) marks += markLine(m, L, "annotate-mark", true);
    parts.push(el("div", { class: "annotate-box", "data-annotate-marks": "" }, marks));

    // the review as it stands; inline, folded, since every mark is already beside its block
    if (s.review && s.review.count > 0) {
      parts.push(
        inline
          ? el(
              "details",
              { class: "annotate-box annotate-review-box" },
              el("summary", { class: "annotate-caption" }, escapeHtml(L.review(s.review.count))) +
                el("pre", { class: "annotate-review" }, escapeHtml(s.review.review)),
            )
          : el(
              "div",
              { class: "annotate-box" },
              el("div", { class: "annotate-caption" }, escapeHtml(L.review(s.review.count))) +
                el("pre", { class: "annotate-review" }, escapeHtml(s.review.review)),
            ),
      );
    }

    // deliver
    if (input.canDeliver) {
      const count = markCount(s);
      let bar = button(
        "deliver",
        "annotate-btn annotate-btn-primary",
        s.delivering ? L.delivering : L.deliver(count),
        count === 0 || s.delivering,
      );
      if (L.submitToggle) {
        bar += el(
          "label",
          { class: "annotate-check" },
          `<input${attrs({ type: "checkbox", "data-annotate-field": "submit", checked: s.submit })}>` +
            el("span", {}, escapeHtml(L.submitToggle)),
        );
      }
      parts.push(el("div", { class: "annotate-row annotate-deliver" }, bar));
      if (s.errors.deliver) parts.push(el("div", { class: "annotate-error", role: "alert" }, escapeHtml(s.errors.deliver)));
      if (s.delivered) {
        const o = s.delivered;
        let inner: string;
        if (o.delivered) inner = el("div", { class: "annotate-ok" }, escapeHtml(L.delivered(o)));
        else if (o.held) {
          let held = el("div", {}, escapeHtml(L.held(o)));
          if (o.redeliver) {
            held += el("div", {}, escapeHtml(L.redeliver)) + el("pre", { class: "annotate-redeliver" }, escapeHtml(o.redeliver));
          }
          inner = el("div", { class: "annotate-held" }, held);
        } else inner = el("div", { class: "annotate-quiet" }, escapeHtml(L.nothingToDeliver));
        parts.push(el("div", { class: "annotate-box annotate-delivered" }, inner));
      }
    }
  }

  if (input.footerHtml) parts.push(el("div", { class: "annotate-footer", "data-annotate-footer": "" }, input.footerHtml));

  return el(
    "div",
    {
      class: `annotate${input.className ? ` ${input.className}` : ""}`,
      "data-annotate-root": "",
      style: styleAttribute(themeVars(theme)),
    },
    parts.join(""),
  );
}
