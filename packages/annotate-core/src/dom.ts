/**
 * The annotator for a page without a framework, and the browser helpers the
 * React host shares: the iOS-safe selection capture, the growing note box and
 * the per-browser author memory. The host hands over a root element and a
 * transport; this module owns the interaction and re-renders the same HTML a
 * server sends.
 *
 * Browser-only. It holds no token and knows no URL: every request goes through
 * the transport the host supplied.
 */

import { renderAnnotatorHtml } from "./html.js";
import {
  DEFAULT_GRACE_MS,
  EMPTY_AUTHOR,
  canMark,
  canReact,
  initialState,
  markCount,
  markRequest,
  reactionRequest,
  reduce,
  resolveLabels,
  typedReady,
} from "./model.js";
import { selectorAround } from "./quote.js";
import type {
  AnnotateTransport,
  AnnotatorAction,
  AnnotatorLabels,
  ComposerPlacement,
  AnnotatorState,
  AnnotatorTheme,
  DeliverOutcome,
  MarkAuthor,
  MarkKind,
  QuoteSelector,
  Reaction,
} from "./types.js";

// ------------------------------------------------------------ selection --

export interface SelectionCapture {
  /** The last selection made inside the container, if it is still fresh; clears it. */
  take(): QuoteSelector | null;
  destroy(): void;
}

export interface CaptureOptions {
  /** How long a selection the phone cleared can still be used. Default 1500 ms. */
  graceMs?: number;
  /** Only selections inside an element matching this selector count. */
  within?: string;
  /** Characters of context kept either side of the quote. Default 32. */
  context?: number;
}

const elementOf = (node: Node | null): Element | null =>
  !node ? null : node.nodeType === 1 ? (node as Element) : node.parentElement;

/**
 * The reader's selection is the quote. It cannot be read at tap time on a
 * phone: iOS clears a selection as soon as anything outside it is touched, so
 * `getSelection()` is already empty when the button's click handler runs. The
 * selection is therefore captured while it is made (`selectionchange`), only
 * when it lies inside `container`, and kept for `graceMs` after it collapses,
 * so the tap that collapsed it can still use it. The button should also cancel
 * `pointerdown`, so a desktop selection survives the press.
 *
 * The prefix and suffix come from the text of the `<pre>` that holds the
 * selection, so a phrase that appears twice still names the place selected.
 */
export function captureSelection(container: Element, options: CaptureOptions = {}): SelectionCapture {
  const graceMs = options.graceMs ?? DEFAULT_GRACE_MS;
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  let last: { selector: QuoteSelector; clearedAt: number | null } | null = null;

  function selectorFor(sel: Selection, raw: string, exact: string): QuoteSelector {
    if (sel.rangeCount === 0) return { exact };
    const range = sel.getRangeAt(0);
    const pre = elementOf(range.startContainer)?.closest("pre");
    if (!pre || !pre.contains(range.endContainer)) return { exact };
    const lead = doc.createRange();
    lead.setStart(pre, 0);
    lead.setEnd(range.startContainer, range.startOffset);
    const start = lead.toString().length + (raw.length - raw.trimStart().length);
    const text = pre.textContent ?? "";
    if (text.slice(start, start + exact.length) !== exact) return { exact };
    return selectorAround(text, start, start + exact.length, options.context);
  }

  function onSelectionChange() {
    const sel = win?.getSelection() ?? null;
    const raw = sel?.toString() ?? "";
    const exact = raw.trim();
    const anchor = elementOf(sel?.anchorNode ?? null);
    const inside = Boolean(
      anchor && container.contains(anchor) && (!options.within || anchor.closest(options.within)),
    );
    if (sel && exact && inside) {
      last = { selector: selectorFor(sel, raw, exact), clearedAt: null };
    } else if (last && last.clearedAt === null) {
      last = { ...last, clearedAt: Date.now() };
    }
  }

  doc.addEventListener("selectionchange", onSelectionChange);
  return {
    take() {
      const held = last;
      last = null;
      if (!held) return null;
      return held.clearedAt === null || Date.now() - held.clearedAt < graceMs ? held.selector : null;
    },
    destroy() {
      doc.removeEventListener("selectionchange", onSelectionChange);
    },
  };
}

// --------------------------------------------------------------- helpers --

/**
 * Grow a textarea with its content, up to `maxVh` of the viewport, then scroll
 * inside it, so a note written on a phone never scrolls out of sight.
 */
export function autoGrow(el: HTMLTextAreaElement, maxVh = 45): void {
  const win = el.ownerDocument.defaultView;
  if (!win) return;
  el.style.height = "auto";
  const max = Math.round(win.innerHeight * (maxVh / 100));
  // +2: the box is border-box, and scrollHeight does not count the 1px border.
  const needed = el.scrollHeight + 2;
  el.style.height = `${Math.min(needed, max)}px`;
  el.style.overflowY = needed > max ? "auto" : "hidden";
}

export interface AuthorMemory {
  load(): MarkAuthor;
  save(author: MarkAuthor): void;
}

/** The typed author, remembered per browser. Storage that is blocked or unreadable starts empty. */
export function authorMemory(storage: Storage | null, key: string): AuthorMemory {
  return {
    load() {
      try {
        const raw = storage?.getItem(key);
        if (raw) {
          const a = JSON.parse(raw) as Partial<MarkAuthor>;
          if (typeof a.id === "string" && typeof a.name === "string") return { id: a.id, name: a.name };
        }
      } catch {
        // blocked or corrupt storage: start empty
      }
      return EMPTY_AUTHOR;
    },
    save(author) {
      try {
        storage?.setItem(key, JSON.stringify(author));
      } catch {
        // a per-browser convenience only
      }
    },
  };
}

function safeStorage(win: Window | null): Storage | null {
  try {
    return win?.localStorage ?? null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ mount --

export interface AnnotatorMountOptions {
  transport: AnnotateTransport;
  /** The signed-in person, when the host knows one. */
  signedAs?: MarkAuthor | null;
  labels?: Partial<AnnotatorLabels>;
  theme?: Partial<AnnotatorTheme>;
  /** Where the typed author is remembered (localStorage key). Omit to remember nothing. */
  authorKey?: string;
  /** Selection grace window in milliseconds. Default 1500. */
  graceMs?: number;
  /** Called after a delivery the host reported as done. */
  onDelivered?(outcome: DeliverOutcome): void;
  /** Host markup for the footer slot, rendered after the annotator's own content. */
  footerHtml?(state: AnnotatorState): string;
  className?: string;
  initialState?: Partial<AnnotatorState>;
  /** Leave out the title, load button and block count: the host draws its own. */
  hideHead?: boolean;
  /** Where the note box sits: under the blocks (default), or under the picked block. */
  composer?: ComposerPlacement;
}

/** Selections count only inside a block's own text, never in the thread beside it. */
export const SELECTION_SCOPE = "[data-annotate-block]";

export interface LoadOptions {
  /** Leave the current document in place when the host answers with the same text. */
  onlyIfChanged?: boolean;
  /** A status line to show with the new document. */
  notice?: string | null;
}

export interface AnnotatorController {
  /** Ask the transport for the document. Resolves true when a document was applied. */
  load(options?: LoadOptions): Promise<boolean>;
  refreshMarks(): Promise<void>;
  /** Show a status line, or clear it with null. */
  notify(text: string | null): void;
  state(): AnnotatorState;
  update(options: Partial<AnnotatorMountOptions>): void;
  destroy(): void;
}

/**
 * Mount the annotator on `root`. Typing never re-renders, so the caret stays
 * where the person left it; picking a block patches the blocks in place, so a
 * text selection being made in them survives.
 */
export function mountAnnotator(root: HTMLElement, initial: AnnotatorMountOptions): AnnotatorController {
  let options = initial;
  const win = root.ownerDocument.defaultView;
  const memory = options.authorKey ? authorMemory(safeStorage(win), options.authorKey) : null;
  let state = initialState({ typed: memory?.load() ?? EMPTY_AUTHOR, ...(options.initialState ?? {}) });
  let capture = captureSelection(root, { graceMs: options.graceMs, within: SELECTION_SCOPE });

  const dispatch = (action: AnnotatorAction) => {
    state = reduce(state, action);
  };

  function render() {
    const active = root.ownerDocument.activeElement as HTMLElement | null;
    const focusKey =
      active && root.contains(active)
        ? active.dataset.annotateAction
          ? `[data-annotate-action="${active.dataset.annotateAction}"]`
          : active.dataset.annotateField
            ? `[data-annotate-field="${active.dataset.annotateField}"]`
            : active.dataset.annotateBlock
              ? `[data-annotate-block="${active.dataset.annotateBlock}"]`
              : null
        : null;
    const scroll = root.querySelector<HTMLElement>("[data-annotate-blocks]")?.scrollTop ?? 0;
    root.innerHTML = renderAnnotatorHtml({
      state,
      signedAs: options.signedAs ?? null,
      labels: options.labels,
      theme: options.theme,
      canDeliver: typeof options.transport.deliver === "function",
      footerHtml: options.footerHtml?.(state),
      className: options.className,
      hideHead: options.hideHead,
      composer: options.composer,
    });
    const blocks = root.querySelector<HTMLElement>("[data-annotate-blocks]");
    if (blocks) blocks.scrollTop = scroll;
    const note = root.querySelector<HTMLTextAreaElement>('[data-annotate-field="note"]');
    if (note) autoGrow(note);
    if (focusKey) root.querySelector<HTMLElement>(focusKey)?.focus();
  }

  /**
   * Patch what a block pick changes, without replacing the blocks. Inline, the
   * note box moves to the picked block, so the annotator renders again.
   */
  function patchSelection() {
    if (options.composer === "inline") {
      render();
      return;
    }
    const L = resolveLabels(options.labels);
    root.querySelectorAll<HTMLElement>("[data-annotate-block]").forEach((b) => {
      const on = Number(b.dataset.annotateBlock) === state.selected;
      b.classList.toggle("is-selected", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const target = root.querySelector(".annotate-target");
    if (target && !state.quote) {
      target.textContent = state.selected !== null ? L.block(state.selected) : L.pick;
    }
    patchMarkButton();
    root.querySelector(".annotate-composer > .annotate-error")?.remove();
  }

  function patchMarkButton() {
    const button = root.querySelector<HTMLButtonElement>('[data-annotate-action="mark"]');
    if (button) button.disabled = !canMark(state);
  }

  async function refreshMarks() {
    try {
      dispatch({ type: "marks", marks: await options.transport.marks() });
      render();
    } catch {
      // the review stands on its own; the list is a reading aid
    }
  }

  async function load(opts: LoadOptions = {}): Promise<boolean> {
    const before = state.doc?.text;
    dispatch({ type: "load:start" });
    render();
    try {
      const doc = await options.transport.load();
      if (opts.onlyIfChanged && before !== undefined && doc.text === before) {
        dispatch({ type: "load:unchanged" });
        render();
        return false;
      }
      dispatch({ type: "load:done", doc, notice: opts.notice ?? null });
      render();
      void refreshMarks();
      return true;
    } catch (cause) {
      dispatch({ type: "load:error", message: cause instanceof Error ? cause.message : String(cause) });
      render();
      return false;
    }
  }

  async function mark() {
    if (!canMark(state)) return;
    const request = markRequest(state, { signedAs: options.signedAs ?? null });
    dispatch({ type: "mark:start" });
    render();
    try {
      dispatch({ type: "mark:done", outcome: await options.transport.mark(request) });
      render();
      void refreshMarks();
    } catch (cause) {
      dispatch({ type: "mark:error", message: cause instanceof Error ? cause.message : String(cause) });
      render();
    }
  }

  async function react(block: number, reaction: Reaction) {
    if (!canReact(state)) return;
    const request = reactionRequest(state, block, reaction, { signedAs: options.signedAs ?? null });
    dispatch({ type: "react:start" });
    render();
    try {
      dispatch({ type: "react:done", outcome: await options.transport.mark(request) });
      render();
      void refreshMarks();
    } catch (cause) {
      dispatch({ type: "react:error", message: cause instanceof Error ? cause.message : String(cause) });
      render();
    }
  }

  async function deliver() {
    const send = options.transport.deliver;
    if (!send || markCount(state) === 0 || state.delivering) return;
    dispatch({ type: "deliver:start" });
    render();
    try {
      const outcome = await send.call(options.transport, { submit: state.submit });
      dispatch({ type: "deliver:done", outcome });
      render();
      if (outcome.delivered) options.onDelivered?.(outcome);
    } catch (cause) {
      dispatch({ type: "deliver:error", message: cause instanceof Error ? cause.message : String(cause) });
      render();
    }
  }

  function useSelection() {
    const quote = capture.take();
    if (quote) dispatch({ type: "quote", quote });
    else dispatch({ type: "quote:missing", message: resolveLabels(options.labels).selectionMissing });
    render();
  }

  function selectBlock(el: HTMLElement) {
    const index = Number(el.dataset.annotateBlock);
    if (!Number.isInteger(index)) return;
    dispatch({ type: "select", index });
    patchSelection();
  }

  function onClick(event: Event) {
    const target = event.target as Element | null;
    const trigger = target?.closest<HTMLElement>("[data-annotate-action]");
    if (trigger && root.contains(trigger)) {
      if ((trigger as HTMLButtonElement).disabled) return;
      switch (trigger.dataset.annotateAction) {
        case "load":
          void load();
          return;
        case "use-selection":
          useSelection();
          return;
        case "clear-quote":
          dispatch({ type: "quote:clear" });
          render();
          return;
        case "enter-name":
          dispatch({ type: "entering", on: true });
          render();
          return;
        case "sign-as":
          dispatch({ type: "entering", on: false });
          render();
          return;
        case "mark":
          void mark();
          return;
        case "reply": {
          const index = Number(trigger.dataset.annotateReplyBlock);
          if (!Number.isInteger(index)) return;
          dispatch({ type: "select", index });
          patchSelection();
          root.querySelector<HTMLTextAreaElement>('[data-annotate-field="note"]')?.focus();
          return;
        }
        case "react": {
          const block = Number(trigger.dataset.annotateReactBlock);
          const reaction = trigger.dataset.annotateReaction;
          if (Number.isInteger(block) && (reaction === "up" || reaction === "down")) void react(block, reaction);
          return;
        }
        case "refresh-marks":
          void refreshMarks();
          return;
        case "deliver":
          void deliver();
          return;
      }
    }
    const block = target?.closest<HTMLElement>("[data-annotate-block]");
    if (block && root.contains(block)) selectBlock(block);
  }

  // The "use selected words" press must not collapse a desktop selection first.
  function onPointerDown(event: Event) {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-annotate-action="use-selection"]');
    if (trigger && root.contains(trigger)) event.preventDefault();
  }

  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    if (!target || !root.contains(target)) return;
    if (target.dataset.annotateBlock !== undefined && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      selectBlock(target);
    } else if (target.dataset.annotateField === "note" && (event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void mark();
    }
  }

  function onInput(event: Event) {
    const field = event.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!field || !root.contains(field)) return;
    const name = field.dataset.annotateField;
    if (name === "note") {
      dispatch({ type: "note", text: field.value });
      autoGrow(field as HTMLTextAreaElement);
      patchMarkButton();
    } else if (name === "author-id" || name === "author-name") {
      const author = name === "author-id" ? { ...state.typed, id: field.value } : { ...state.typed, name: field.value };
      dispatch({ type: "typed", author });
      memory?.save(author);
      // Entering another name while signed in: the mark waits for both fields,
      // and the row's hint names the signer, so there is no "needed" hint to manage.
      patchMarkButton();
      if (options.signedAs) return;
      // Show or drop the "needed" hint without replacing the field being typed in.
      const row = field.closest(".annotate-author");
      const hint = row?.querySelector(".annotate-hint");
      if (typedReady(state)) hint?.remove();
      else if (row && !hint) {
        const span = root.ownerDocument.createElement("span");
        span.className = "annotate-hint";
        span.textContent = resolveLabels(options.labels).authorNeeded;
        row.appendChild(span);
      }
    }
  }

  function onChange(event: Event) {
    const field = event.target as HTMLInputElement | HTMLSelectElement | null;
    if (!field || !root.contains(field)) return;
    if (field.dataset.annotateField === "kind") {
      dispatch({ type: "kind", kind: field.value as MarkKind });
      render();
    } else if (field.dataset.annotateField === "submit") {
      dispatch({ type: "submit", on: (field as HTMLInputElement).checked });
    }
  }

  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("keydown", onKeyDown);
  root.addEventListener("input", onInput);
  root.addEventListener("change", onChange);
  render();

  return {
    load,
    refreshMarks,
    notify(text) {
      dispatch({ type: "notice", text });
      render();
    },
    state: () => state,
    update(next) {
      const graceChanged = next.graceMs !== undefined && next.graceMs !== options.graceMs;
      options = { ...options, ...next };
      if (graceChanged) {
        capture.destroy();
        capture = captureSelection(root, { graceMs: options.graceMs, within: SELECTION_SCOPE });
      }
      render();
    },
    destroy() {
      capture.destroy();
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("input", onInput);
      root.removeEventListener("change", onChange);
    },
  };
}
