"use client";

/**
 * The React host of @miadi/attention-core. Core owns the vocabulary, the
 * panel's behaviour and its visual specification; this file owns only what
 * React is for — state, events, and a ReactNode where a host wants to render
 * its own navigation. A vanilla page renders the same panel through
 * `renderAttentionPanelHtml` / `mountAttentionPanel`; the parity test in this
 * package holds the two markups together.
 */

import { useId, useMemo, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";
import {
  DEFAULT_ANSWER_MAX_LENGTH,
  attentionStyles as s,
  canAnswerWith,
  headingMeta,
  headingText,
  initialPanelState,
  itemKey,
  partitionItems,
  resolveLabels,
  resolveTheme,
  resolveView,
  safeDomToken,
  toggleLabel,
  validateAnswer,
  type AttentionDecisionItem,
  type AttentionInteraction,
  type AttentionPanelLabels,
  type AttentionPanelTheme,
  type AttentionSubmitResult,
  type AttentionView,
  type StyleObject,
} from "@miadi/attention-core";

export type {
  AttentionContextView,
  AttentionDecisionItem,
  AttentionInteraction,
  AttentionPanelLabels,
  AttentionPanelTheme,
  AttentionSubmitResult,
} from "@miadi/attention-core";

export interface AttentionPanelProps<
  T extends AttentionDecisionItem = AttentionDecisionItem,
> {
  items: readonly T[];
  /**
   * Host-rendered reference to the item's episode, for a global inbox where
   * every row belongs to a different room. The row's own summary is a
   * disclosure button and cannot carry a link, so the node is rendered beside
   * it and replaces the plain `episode` slug. The package still learns no URL:
   * the host returns whatever navigation it owns.
   */
  renderEpisodeRef?: (item: T) => ReactNode;
  /**
   * Open one item on mount, by its durable attention id. A global inbox links
   * a row straight to the question in its room; without this the reader lands
   * on a list and has to find it a second time. History opens with it when the
   * item is already answered.
   */
  initialOpenId?: string;
  onAnswer?: (item: T, answer: string) => Promise<AttentionSubmitResult | void>;
  onAnswered?: (item: T, result: AttentionSubmitResult | void) => void;
  parseError?: string;
  className?: string;
  labels?: AttentionPanelLabels;
  theme?: Partial<AttentionPanelTheme>;
  answerMaxLength?: number;
  /** Explicit host-granted capability. The package never infers network trust. */
  interaction?: AttentionInteraction;
  /** @deprecated Prefer interaction="read-only" when the host cannot answer. */
  disabled?: boolean;
}

/** Core's style objects are plain records; React types them as CSSProperties. */
const css = (style: StyleObject) => style as CSSProperties;

export function AttentionPanel<T extends AttentionDecisionItem>({
  items,
  renderEpisodeRef,
  initialOpenId,
  onAnswer,
  onAnswered,
  parseError,
  className,
  labels: labelsInput,
  theme: themeInput,
  answerMaxLength = DEFAULT_ANSWER_MAX_LENGTH,
  interaction = "answer",
  disabled = false,
}: AttentionPanelProps<T>) {
  const theme = resolveTheme(themeInput);
  const labels = resolveLabels(labelsInput);
  const instanceId = safeDomToken(useId());
  // A deep link opens its item on the first render, server-side included.
  const [first] = useState(() => initialPanelState(items, initialOpenId));
  const [activeKey, setActiveKey] = useState<string | null>(first.activeKey);
  const [selectedView, setSelectedView] = useState<AttentionView>(first.selectedView);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, AttentionSubmitResult>>({});
  const { open: openItems, answered: answeredItems } = useMemo(
    () => partitionItems(items),
    [items],
  );
  const view = resolveView(selectedView, openItems.length, answeredItems.length);
  const visibleItems =
    view === "history" ? answeredItems : view === "open" ? openItems : [];
  const canAnswer = canAnswerWith(interaction, typeof onAnswer === "function");
  const urgent = openItems.length > 0 || Boolean(parseError);

  if (items.length === 0 && !parseError) return null;

  const answerInputId = (key: string) => `${instanceId}-answer-${safeDomToken(key)}`;
  const submit = async (event: FormEvent, item: T) => {
    event.preventDefault();
    const key = itemKey(item);
    if (!canAnswer || !onAnswer) {
      setFeedback((current) => ({
        ...current,
        [key]: { tone: "warn", message: labels.readOnly },
      }));
      return;
    }
    const checked = validateAnswer(drafts[key] ?? "", labels, answerMaxLength);
    if (!checked.ok) {
      setFeedback((current) => ({
        ...current,
        [key]: { tone: "warn", message: checked.message },
      }));
      requestAnimationFrame(() => document.getElementById(answerInputId(key))?.focus());
      return;
    }
    setSubmitting(key);
    setFeedback((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    try {
      const result = await onAnswer(item, checked.answer);
      setDrafts((current) => ({ ...current, [key]: "" }));
      setFeedback((current) => ({
        ...current,
        [key]: result ?? { tone: "ok", message: "Answer recorded." },
      }));
      setActiveKey(null);
      onAnswered?.(item, result);
    } catch (cause) {
      setFeedback((current) => ({
        ...current,
        [key]: {
          tone: "warn",
          message: cause instanceof Error ? cause.message : String(cause),
        },
      }));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <section
      className={className ?? "attention-panel"}
      data-attention-count={items.length}
      data-attention-open={openItems.length}
      data-attention-view={view}
      aria-label={headingText(urgent, labels)}
      style={css(s.panel(theme, { urgent, compact: view === "summary" && !parseError }))}
    >
      <div className="attention-panel-header" style={css(s.header())}>
        <h2 className="attention-panel-heading" style={css(s.heading(theme, urgent))}>
          {headingText(urgent, labels)}
          <span className="attention-panel-heading-meta" style={css(s.headingMeta(theme))}>
            {headingMeta({
              parseError,
              openCount: openItems.length,
              answeredCount: answeredItems.length,
              labels,
            })}
          </span>
        </h2>
        {!urgent && answeredItems.length > 0 ? (
          <button
            type="button"
            className="attention-panel-history-toggle"
            aria-expanded={view === "history"}
            aria-controls={`${instanceId}-items`}
            onClick={() => {
              setActiveKey(null);
              setSelectedView(view === "history" ? "summary" : "history");
            }}
            style={css(s.historyToggle(theme))}
          >
            {view === "history" ? labels.hideDecisions : labels.viewDecisions}
          </button>
        ) : null}
      </div>
      {parseError ? (
        <div role="alert" className="attention-panel-parse-error" style={css(s.parseError(theme))}>
          attention.json exists but could not be read: {parseError}
        </div>
      ) : null}
      {openItems.length > 0 && answeredItems.length > 0 ? (
        <div
          className="attention-panel-tabs"
          role="group"
          aria-label="Attention views"
          style={css(s.tabs(theme))}
        >
          {(["open", "history"] as const).map((tab) => {
            const selected = view === tab;
            const label = tab === "open" ? labels.openTab : labels.historyTab;
            const count = tab === "open" ? openItems.length : answeredItems.length;
            return (
              <button
                key={tab}
                id={`${instanceId}-${tab}-tab`}
                type="button"
                aria-pressed={selected}
                aria-controls={`${instanceId}-items`}
                className="attention-panel-tab"
                onClick={() => {
                  setActiveKey(null);
                  setSelectedView(tab);
                }}
                style={css(s.tab(theme, selected))}
              >
                {`${label} ${count}`}
              </button>
            );
          })}
        </div>
      ) : null}
      {visibleItems.length > 0 ? (
        <div id={`${instanceId}-items`}>
          <ul className="attention-panel-items" style={css(s.items())}>
            {visibleItems.map((item, index) => {
              const key = itemKey(item);
              const open = item.state === "open";
              const active = activeKey === key;
              const itemFeedback = feedback[key];
              const dialogueId = `${instanceId}-dialogue-${index}`;
              const questionId = `${instanceId}-question-${index}`;
              const inputId = answerInputId(key);
              const invariantId = `${instanceId}-invariant-${index}`;
              const counterId = `${instanceId}-counter-${index}`;
              const feedbackId = `${instanceId}-feedback-${index}`;
              const draft = drafts[key] ?? "";
              const isSubmitting = submitting === key;
              const label = toggleLabel({ active, open, canAnswer, labels });
              return (
                <li
                  key={key}
                  className="attention-panel-item"
                  data-attention-id={item.id}
                  data-attention-key={key}
                  data-attention-state={item.state}
                  style={css(s.item(theme))}
                >
                  <div className="attention-panel-item-row" style={css(s.itemRow())}>
                    <button
                      type="button"
                      className="attention-panel-summary"
                      aria-expanded={active}
                      aria-controls={dialogueId}
                      onClick={() => setActiveKey(active ? null : key)}
                      style={css(s.summary())}
                    >
                      <div style={css(s.summaryHead())}>
                        <span id={questionId} className="attention-panel-question" style={css(s.question(theme, open))}>
                          {item.question}
                        </span>
                        {item.episode && !renderEpisodeRef ? (
                          <span className="attention-panel-meta" translate="no" style={css(s.meta(theme))}>
                            {item.episode}
                          </span>
                        ) : null}
                        {item.asked ? (
                          <time className="attention-panel-meta" dateTime={item.asked} style={css(s.meta(theme))}>
                            {item.asked}
                          </time>
                        ) : null}
                        {!open ? (
                          <span style={css(s.meta(theme))}>
                            {`answered${item.answered_at ? ` ${item.answered_at}` : ""}`}
                          </span>
                        ) : null}
                        {item.registration && item.registration !== "registered" ? (
                          <span className="attention-panel-registration" style={css(s.registration(theme))}>
                            {`wheel: ${item.registration}`}
                          </span>
                        ) : null}
                      </div>
                      {open && item.unlocks ? (
                        <div style={css(s.line(theme))}>{`unlocks: ${item.unlocks}`}</div>
                      ) : null}
                      {!open && item.answer ? (
                        <div style={css(s.line(theme))}>{`answer: ${item.answer}`}</div>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className="attention-panel-toggle"
                      aria-expanded={active}
                      aria-controls={dialogueId}
                      aria-label={`${label}: ${item.question}`}
                      onClick={() => setActiveKey(active ? null : key)}
                      style={css(s.toggle(theme, open))}
                    >
                      {label}
                    </button>
                  </div>

                  {renderEpisodeRef ? (
                    <div className="attention-panel-item-ref" style={css(s.itemRef(theme))}>
                      {renderEpisodeRef(item)}
                    </div>
                  ) : null}

                  {active ? (
                    <div
                      id={dialogueId}
                      role="region"
                      aria-labelledby={questionId}
                      aria-busy={isSubmitting}
                      className="attention-panel-dialogue"
                      style={css(s.dialogue(theme))}
                    >
                      <div className="attention-panel-identity" style={css(s.identity(theme))}>
                        <span>{labels.identity}</span>
                        <code translate="no" style={css(s.identityCode(theme))}>
                          {item.id}
                        </code>
                      </div>
                      {item.context?.length ? (
                        <div className="attention-panel-context" style={css(s.context(open))}>
                          <div style={css(s.contextLabel(theme))}>{labels.context}</div>
                          {item.context.map((context) => (
                            <details key={context.ref} open={item.context?.length === 1}>
                              <summary style={css(s.contextSummary(theme, context.exists))}>
                                {`${context.ref}${context.error ? ` — ${context.error}` : ""}`}
                              </summary>
                              {context.excerpt ? (
                                <pre style={css(s.contextExcerpt(theme))}>{context.excerpt}</pre>
                              ) : null}
                            </details>
                          ))}
                        </div>
                      ) : (
                        <div className="attention-panel-no-context" style={css(s.noContext(theme, open))}>
                          {labels.noContext}
                        </div>
                      )}

                      {open && canAnswer ? (
                        <form className="attention-panel-form" onSubmit={(event) => void submit(event, item)}>
                          <label htmlFor={inputId} style={css(s.answerLabel(theme))}>
                            {labels.answer}
                          </label>
                          <textarea
                            id={inputId}
                            name={`attention-answer-${item.id}`}
                            autoComplete="off"
                            aria-describedby={`${invariantId} ${counterId}${itemFeedback?.message ? ` ${feedbackId}` : ""}`}
                            value={draft}
                            onChange={(event) => {
                              const value = event.target.value;
                              setDrafts((current) => ({ ...current, [key]: value }));
                              if (value.trim() && feedback[key]?.tone === "warn") {
                                setFeedback((current) => {
                                  const next = { ...current };
                                  delete next[key];
                                  return next;
                                });
                              }
                            }}
                            maxLength={answerMaxLength}
                            rows={4}
                            disabled={disabled || isSubmitting}
                            placeholder={labels.placeholder}
                            style={css(s.textarea(theme))}
                          />
                          <div className="attention-panel-form-actions" style={css(s.formActions())}>
                            <span id={invariantId} style={css(s.invariant(theme))}>
                              {labels.invariant}
                            </span>
                            <span id={counterId} className="attention-panel-counter" style={css(s.counter(theme))}>
                              {`${draft.length} / ${answerMaxLength}`}
                            </span>
                            <button
                              type="submit"
                              className="attention-panel-submit"
                              disabled={disabled || isSubmitting}
                              style={css(s.submit(theme, isSubmitting))}
                            >
                              {isSubmitting ? labels.submitting : labels.confirm}
                            </button>
                          </div>
                        </form>
                      ) : open ? (
                        <div className="attention-panel-read-only" role="note" style={css(s.readOnly(theme))}>
                          {labels.readOnly}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {itemFeedback?.message ? (
                    <div
                      id={feedbackId}
                      role={itemFeedback.tone === "warn" ? "alert" : "status"}
                      aria-live="polite"
                      className="attention-panel-feedback"
                      style={css(s.feedback(theme, itemFeedback.tone))}
                    >
                      {itemFeedback.message}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div id={`${instanceId}-items`} hidden />
      )}
    </section>
  );
}
