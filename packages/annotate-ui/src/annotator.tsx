"use client";

/**
 * The React host of @miadi/annotate-core. Core owns the vocabulary, the
 * annotator's behaviour and its markup; this file owns only what React is
 * for — state, events, and a ReactNode where a host wants its own footer. A
 * page without a framework renders the same annotator through
 * `renderAnnotatorHtml` / `mountAnnotator`; the parity test in this package
 * holds the two markups together.
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import {
  EMPTY_AUTHOR,
  MARK_KINDS,
  attributionNote,
  canMark,
  initialState,
  kindNeedsQuote,
  markCount,
  markRequest,
  previewQuote,
  reduce,
  resolveLabels,
  resolveTheme,
  themeVars,
  typedReady,
  type AnnotateTransport,
  type AnnotatorLabels,
  type AnnotatorState,
  type AnnotatorTheme,
  type DeliverOutcome,
  type MarkAuthor,
  type MarkKind,
  type QuoteSelector,
} from "@miadi/annotate-core";
import { authorMemory, autoGrow, captureSelection, type LoadOptions } from "@miadi/annotate-core/dom";

export interface AnnotatorHandle {
  /** Ask the transport for the document. Resolves true when a document was applied. */
  load(options?: LoadOptions): Promise<boolean>;
  refreshMarks(): Promise<void>;
  /** Show a status line, or clear it with null. */
  notify(text: string | null): void;
  state(): AnnotatorState;
}

export interface AnnotatorProps {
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
  /** Host content for the footer slot, rendered after the annotator's own content. */
  renderFooter?(state: AnnotatorState): ReactNode;
  className?: string;
  initialState?: Partial<AnnotatorState>;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export const Annotator = forwardRef(function Annotator(props: AnnotatorProps, ref: Ref<AnnotatorHandle>) {
  const { transport, signedAs = null, authorKey, graceMs, onDelivered, renderFooter, className } = props;
  const L = resolveLabels(props.labels);
  const theme = resolveTheme(props.theme);
  const memory = useMemo(() => (authorKey ? authorMemory(browserStorage(), authorKey) : null), [authorKey]);

  const [state, dispatch] = useReducer(reduce, undefined, () =>
    initialState({ typed: memory?.load() ?? EMPTY_AUTHOR, ...(props.initialState ?? {}) }),
  );
  // Async work reads the latest state, never the render it started in.
  const latest = useRef(state);
  latest.current = state;

  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const capture = useRef<ReturnType<typeof captureSelection> | null>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const c = captureSelection(rootRef.current, { graceMs, within: "[data-annotate-blocks]" });
    capture.current = c;
    return () => c.destroy();
  }, [graceMs]);

  useIsoLayoutEffect(() => {
    if (noteRef.current) autoGrow(noteRef.current);
  }, [state.note, state.doc]);

  const refreshMarks = useCallback(async () => {
    try {
      dispatch({ type: "marks", marks: await transport.marks() });
    } catch {
      // the review stands on its own; the list is a reading aid
    }
  }, [transport]);

  const load = useCallback(
    async (opts: LoadOptions = {}) => {
      const before = latest.current.doc?.text;
      dispatch({ type: "load:start" });
      try {
        const doc = await transport.load();
        if (opts.onlyIfChanged && before !== undefined && doc.text === before) {
          dispatch({ type: "load:unchanged" });
          return false;
        }
        dispatch({ type: "load:done", doc, notice: opts.notice ?? null });
        void refreshMarks();
        return true;
      } catch (cause) {
        dispatch({ type: "load:error", message: messageOf(cause) });
        return false;
      }
    },
    [transport, refreshMarks],
  );

  const mark = useCallback(async () => {
    const s = latest.current;
    if (!canMark(s)) return;
    const request = markRequest(s, { signedAs });
    dispatch({ type: "mark:start" });
    try {
      dispatch({ type: "mark:done", outcome: await transport.mark(request) });
      void refreshMarks();
    } catch (cause) {
      dispatch({ type: "mark:error", message: messageOf(cause) });
    }
  }, [transport, signedAs, refreshMarks]);

  const deliver = useCallback(async () => {
    const s = latest.current;
    if (!transport.deliver || markCount(s) === 0 || s.delivering) return;
    dispatch({ type: "deliver:start" });
    try {
      const outcome = await transport.deliver({ submit: s.submit });
      dispatch({ type: "deliver:done", outcome });
      if (outcome.delivered) onDelivered?.(outcome);
    } catch (cause) {
      dispatch({ type: "deliver:error", message: messageOf(cause) });
    }
  }, [transport, onDelivered]);

  const useSelection = () => {
    const quote: QuoteSelector | null = capture.current?.take() ?? null;
    if (quote) dispatch({ type: "quote", quote });
    else dispatch({ type: "quote:missing", message: L.selectionMissing });
  };

  const setTyped = (author: MarkAuthor) => {
    dispatch({ type: "typed", author });
    memory?.save(author);
  };

  useImperativeHandle(
    ref,
    () => ({
      load,
      refreshMarks,
      notify: (text) => dispatch({ type: "notice", text }),
      state: () => latest.current,
    }),
    [load, refreshMarks],
  );

  const s = state;
  const doc = s.doc;
  const count = markCount(s);
  const footer = renderFooter?.(s);
  const onBlockKey = (index: number) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      dispatch({ type: "select", index });
    }
  };

  return (
    <div
      ref={rootRef}
      className={`annotate${className ? ` ${className}` : ""}`}
      data-annotate-root=""
      style={themeVars(theme) as CSSProperties}
    >
      <div className="annotate-head">
        <span className="annotate-title">{L.title}</span>
        <button
          type="button"
          className="annotate-btn annotate-btn-accent"
          data-annotate-action="load"
          disabled={s.loading}
          onClick={() => void load()}
        >
          {s.loading ? L.loading : doc ? L.reload : L.load}
        </button>
        {doc ? (
          <span className="annotate-meta">{`${L.blocks(doc.blocks.length)}${doc.note ? ` · ${doc.note}` : ""}`}</span>
        ) : null}
      </div>
      {s.errors.load ? (
        <div className="annotate-error" role="alert">
          {s.errors.load}
        </div>
      ) : null}
      {s.notice ? (
        <div className="annotate-notice" role="status">
          {s.notice}
        </div>
      ) : null}

      {doc ? (
        <>
          <div className="annotate-blocks" data-annotate-blocks="">
            {doc.blocks.map((b) => (
              <div
                key={b.index}
                className={`annotate-block${s.selected === b.index ? " is-selected" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={s.selected === b.index}
                data-annotate-block={b.index}
                onClick={() => dispatch({ type: "select", index: b.index })}
                onKeyDown={onBlockKey(b.index)}
              >
                <div className="annotate-block-kind">
                  <span>{`#${b.index}`}</span>
                  <span>{b.kind}</span>
                  <span>{L.line(b.row + 1)}</span>
                </div>
                <pre>{b.text}</pre>
              </div>
            ))}
          </div>

          <div className="annotate-composer">
            <div className="annotate-row">
              <span className="annotate-target">
                {s.quote ? L.quote : s.selected !== null ? L.block(s.selected) : L.pick}
              </span>
              {s.quote ? (
                <span className="annotate-quote" title={s.quote.exact}>
                  {`“${s.quote.exact}”`}
                </span>
              ) : null}
              <button
                type="button"
                className="annotate-btn annotate-btn-small"
                data-annotate-action="use-selection"
                onPointerDown={(event) => event.preventDefault()}
                onClick={useSelection}
              >
                {L.useSelection}
              </button>
              {s.quote ? (
                <button
                  type="button"
                  className="annotate-btn annotate-btn-small"
                  data-annotate-action="clear-quote"
                  onClick={() => dispatch({ type: "quote:clear" })}
                >
                  {L.clearQuote}
                </button>
              ) : null}
            </div>
            {signedAs && !s.entering ? (
              <div className="annotate-signed">
                {`${L.signedAs} `}
                <span>{signedAs.name}</span>
                <button
                  type="button"
                  className="annotate-btn annotate-btn-small"
                  data-annotate-action="enter-name"
                  onClick={() => dispatch({ type: "entering", on: true })}
                >
                  {L.enterName}
                </button>
              </div>
            ) : (
              <div className="annotate-row annotate-author">
                <span className="annotate-by">{L.by}</span>
                <input
                  className="annotate-input annotate-author-id"
                  data-annotate-field="author-id"
                  value={s.typed.id}
                  placeholder={L.authorIdPlaceholder}
                  aria-label={L.authorIdPlaceholder}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => setTyped({ ...latest.current.typed, id: event.target.value })}
                />
                <input
                  className="annotate-input annotate-author-name"
                  data-annotate-field="author-name"
                  value={s.typed.name}
                  placeholder={L.authorNamePlaceholder}
                  aria-label={L.authorNamePlaceholder}
                  autoComplete="off"
                  onChange={(event) => setTyped({ ...latest.current.typed, name: event.target.value })}
                />
                {signedAs ? (
                  <>
                    <span className="annotate-hint">{L.enteredBy(signedAs.name)}</span>
                    <button
                      type="button"
                      className="annotate-btn annotate-btn-small"
                      data-annotate-action="sign-as"
                      onClick={() => dispatch({ type: "entering", on: false })}
                    >
                      {L.signAs(signedAs.name)}
                    </button>
                  </>
                ) : !typedReady(s) ? (
                  <span className="annotate-hint">{L.authorNeeded}</span>
                ) : null}
              </div>
            )}
            <textarea
              ref={noteRef}
              className="annotate-note"
              data-annotate-field="note"
              rows={2}
              placeholder={L.notePlaceholder}
              aria-label={L.notePlaceholder}
              value={s.note}
              onChange={(event) => dispatch({ type: "note", text: event.target.value })}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  void mark();
                }
              }}
            />
            <div className="annotate-row">
              <select
                className="annotate-btn annotate-kind"
                data-annotate-field="kind"
                title={L.kindTitle}
                aria-label={L.kindTitle}
                value={s.kind}
                onChange={(event) => dispatch({ type: "kind", kind: event.target.value as MarkKind })}
              >
                {MARK_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {L.kinds[k]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="annotate-btn annotate-btn-primary annotate-btn-mark"
                data-annotate-action="mark"
                disabled={!canMark(s)}
                onClick={() => void mark()}
              >
                {s.marking ? L.marking : L.mark}
              </button>
              {kindNeedsQuote(s) ? <span className="annotate-hint">{L.kindNeedsQuote}</span> : null}
            </div>
            {s.errors.mark ? (
              <div className="annotate-error" role="alert">
                {s.errors.mark}
              </div>
            ) : null}
          </div>

          <div className="annotate-box" data-annotate-marks="">
            <div className="annotate-row">
              <span className="annotate-caption">{L.marks(s.marks.length)}</span>
              <button
                type="button"
                className="annotate-btn annotate-btn-small"
                data-annotate-action="refresh-marks"
                onClick={() => void refreshMarks()}
              >
                {L.refreshMarks}
              </button>
            </div>
            {s.marks.map((m) => {
              const note = attributionNote(m, L);
              return (
                <div key={m.id} className="annotate-mark">
                  <span className={`annotate-mark-author${m.author_name ? "" : " is-unsigned"}`}>
                    {m.author_name ?? L.unsigned}
                  </span>
                  {note ? <span className="annotate-mark-by">{` (${note})`}</span> : null}
                  {` · ${m.text}`}
                  {m.quote ? <span className="annotate-mark-quote">{` — “${previewQuote(m.quote)}”`}</span> : null}
                </div>
              );
            })}
          </div>

          {s.review && s.review.count > 0 ? (
            <div className="annotate-box">
              <div className="annotate-caption">{L.review(s.review.count)}</div>
              <pre className="annotate-review">{s.review.review}</pre>
            </div>
          ) : null}

          {transport.deliver ? (
            <>
              <div className="annotate-row annotate-deliver">
                <button
                  type="button"
                  className="annotate-btn annotate-btn-primary"
                  data-annotate-action="deliver"
                  disabled={count === 0 || s.delivering}
                  onClick={() => void deliver()}
                >
                  {s.delivering ? L.delivering : L.deliver(count)}
                </button>
                {L.submitToggle ? (
                  <label className="annotate-check">
                    <input
                      type="checkbox"
                      data-annotate-field="submit"
                      checked={s.submit}
                      onChange={(event) => dispatch({ type: "submit", on: event.target.checked })}
                    />
                    <span>{L.submitToggle}</span>
                  </label>
                ) : null}
              </div>
              {s.errors.deliver ? (
                <div className="annotate-error" role="alert">
                  {s.errors.deliver}
                </div>
              ) : null}
              {s.delivered ? (
                <div className="annotate-box annotate-delivered">
                  {s.delivered.delivered ? (
                    <div className="annotate-ok">{L.delivered(s.delivered)}</div>
                  ) : s.delivered.held ? (
                    <div className="annotate-held">
                      <div>{L.held(s.delivered)}</div>
                      {s.delivered.redeliver ? (
                        <>
                          <div>{L.redeliver}</div>
                          <pre className="annotate-redeliver">{s.delivered.redeliver}</pre>
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <div className="annotate-quiet">{L.nothingToDeliver}</div>
                  )}
                </div>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {footer !== undefined && footer !== null && footer !== false ? (
        <div className="annotate-footer" data-annotate-footer="">
          {footer}
        </div>
      ) : null}
    </div>
  );
});
