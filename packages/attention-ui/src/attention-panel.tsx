"use client";

import { useId, useMemo, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";

export interface AttentionContextView {
  ref: string;
  exists: boolean;
  excerpt?: string;
  error?: string;
}

/** Structural on purpose: any attention-compatible backend can supply it. */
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

export interface AttentionPanelProps<
  T extends AttentionDecisionItem = AttentionDecisionItem,
> {
  items: readonly T[];
  onAnswer?: (item: T, answer: string) => Promise<AttentionSubmitResult | void>;
  onAnswered?: (item: T, result: AttentionSubmitResult | void) => void;
  parseError?: string;
  className?: string;
  labels?: AttentionPanelLabels;
  theme?: Partial<AttentionPanelTheme>;
  answerMaxLength?: number;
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
  /** Explicit host-granted capability. The package never infers network trust. */
  interaction?: AttentionInteraction;
  /** @deprecated Prefer interaction="read-only" when the host cannot answer. */
  disabled?: boolean;
}

const DEFAULT_THEME: AttentionPanelTheme = {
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

type AttentionPanelStyle = CSSProperties & {
  "--attention-accent": string;
};

function safeDomToken(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "-");
}

/** Stable per-item key: an id is unique inside an episode, not across one. */
function itemKey(item: AttentionDecisionItem): string {
  return `${item.episode ?? "episode"}:${item.id}`;
}

export function AttentionPanel<T extends AttentionDecisionItem>({
  items,
  renderEpisodeRef,
  initialOpenId,
  onAnswer,
  onAnswered,
  parseError,
  className,
  labels,
  theme: themeInput,
  answerMaxLength = 10_000,
  interaction = "answer",
  disabled = false,
}: AttentionPanelProps<T>) {
  const theme = { ...DEFAULT_THEME, ...themeInput };
  const instanceId = safeDomToken(useId());
  // A deep link opens its item on the first render, server-side included, so
  // the reader lands on the question instead of on the list holding it.
  const linkedItem = initialOpenId
    ? items.find((item) => item.id === initialOpenId)
    : undefined;
  const [activeKey, setActiveKey] = useState<string | null>(
    linkedItem ? itemKey(linkedItem) : null,
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    Record<string, AttentionSubmitResult>
  >({});
  const openItems = useMemo(
    () => items.filter((item) => item.state === "open"),
    [items],
  );
  const answeredItems = useMemo(
    () => items.filter((item) => item.state === "answered"),
    [items],
  );
  type AttentionView = "open" | "history" | "summary";
  const [selectedView, setSelectedView] = useState<AttentionView>(() =>
    linkedItem?.state === "answered"
      ? "history"
      : openItems.length > 0
        ? "open"
        : "summary",
  );
  const view: AttentionView =
    selectedView === "history" && answeredItems.length === 0
      ? openItems.length > 0
        ? "open"
        : "summary"
      : selectedView === "open" && openItems.length === 0
        ? "summary"
        : selectedView === "summary" && openItems.length > 0
          ? "open"
          : selectedView;
  const visibleItems =
    view === "history" ? answeredItems : view === "open" ? openItems : [];
  const canAnswer = interaction === "answer" && typeof onAnswer === "function";
  const urgent = openItems.length > 0 || Boolean(parseError);
  const panelStyle: AttentionPanelStyle = {
    "--attention-accent": theme.accent,
    border: `1px solid ${urgent ? `${theme.accent}55` : theme.border}`,
    borderLeft: urgent
      ? `4px solid ${theme.accent}`
      : `1px solid ${theme.border}`,
    borderRadius: 10,
    background: urgent ? `${theme.accent}0d` : `${theme.card}80`,
    padding: view === "summary" && !parseError ? "8px 12px" : "12px 16px",
  };

  if (items.length === 0 && !parseError) return null;

  const keyOf = (item: T) => itemKey(item);
  const answerInputId = (key: string) =>
    `${instanceId}-answer-${safeDomToken(key)}`;
  const submit = async (event: FormEvent, item: T) => {
    event.preventDefault();
    const key = keyOf(item);
    const answer = (drafts[key] ?? "").trim();
    if (!canAnswer || !onAnswer) {
      setFeedback((current) => ({
        ...current,
        [key]: {
          tone: "warn",
          message:
            labels?.readOnly ??
            "View only — this host has not granted answer access.",
        },
      }));
      return;
    }
    if (!answer) {
      setFeedback((current) => ({
        ...current,
        [key]: {
          tone: "warn",
          message:
            labels?.emptyAnswer ?? "Write an answer before recording it.",
        },
      }));
      requestAnimationFrame(() =>
        document.getElementById(answerInputId(key))?.focus(),
      );
      return;
    }
    setSubmitting(key);
    setFeedback((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    try {
      const result = await onAnswer(item, answer);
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
      aria-label={
        urgent
          ? (labels?.title ?? "Needs attention")
          : (labels?.completeTitle ?? "Attention complete")
      }
      style={panelStyle}
    >
      <div
        className="attention-panel-header"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <h2
          className="attention-panel-heading"
          style={{
            fontSize: 14,
            fontWeight: 800,
            color: urgent ? theme.text : theme.textDim,
            margin: 0,
          }}
        >
          {urgent
            ? (labels?.title ?? "Needs attention")
            : (labels?.completeTitle ?? "Attention complete")}
          <span
            className="attention-panel-heading-meta"
            style={{
              fontFamily: theme.mono,
              fontSize: 11,
              fontWeight: 400,
              color: theme.muted,
              marginLeft: 8,
            }}
          >
            {parseError
              ? "attention.json could not be read"
              : openItems.length > 0
                ? `${openItems.length} open · ${labels?.openSuffix ?? "choose one to review and answer"}`
                : `${answeredItems.length} ${labels?.completeSuffix ?? "decisions recorded"}`}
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
            style={{
              fontFamily: theme.mono,
              fontSize: 10.5,
              color: theme.textDim,
              background: "transparent",
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              padding: "5px 8px",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {view === "history"
              ? (labels?.hideDecisions ?? "Hide Decisions")
              : (labels?.viewDecisions ?? "View Decisions")}
          </button>
        ) : null}
      </div>
      {parseError ? (
        <div
          role="alert"
          className="attention-panel-parse-error"
          style={{
            fontFamily: theme.mono,
            fontSize: 11.5,
            color: theme.accent,
            marginBottom: 8,
          }}
        >
          attention.json exists but could not be read: {parseError}
        </div>
      ) : null}
      {openItems.length > 0 && answeredItems.length > 0 ? (
        <div
          className="attention-panel-tabs"
          role="group"
          aria-label="Attention views"
          style={{
            display: "flex",
            gap: 6,
            marginTop: 10,
            borderBottom: `1px solid ${theme.border}`,
            paddingBottom: 8,
          }}
        >
          {(["open", "history"] as const).map((tab) => {
            const selected = view === tab;
            const label =
              tab === "open"
                ? (labels?.openTab ?? "Open")
                : (labels?.historyTab ?? "History");
            const count =
              tab === "open" ? openItems.length : answeredItems.length;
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
                style={{
                  fontFamily: theme.mono,
                  fontSize: 11,
                  fontWeight: selected ? 700 : 400,
                  color: selected ? theme.text : theme.muted,
                  background: selected ? `${theme.accent}18` : "transparent",
                  border: `1px solid ${selected ? `${theme.accent}66` : theme.border}`,
                  borderRadius: 999,
                  padding: "5px 10px",
                  cursor: "pointer",
                }}
              >
                {label} {count}
              </button>
            );
          })}
        </div>
      ) : null}
      {visibleItems.length > 0 ? (
        <div id={`${instanceId}-items`}>
          <ul
            className="attention-panel-items"
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: 9,
            }}
          >
            {visibleItems.map((item, index) => {
              const key = keyOf(item);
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
              return (
                <li
                  key={key}
                  className="attention-panel-item"
                  data-attention-id={item.id}
                  data-attention-state={item.state}
                  style={{
                    opacity: open ? 1 : 0.62,
                    borderTop: `1px solid ${theme.border}`,
                    paddingTop: 9,
                  }}
                >
                  <div
                    className="attention-panel-item-row"
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "flex-start",
                    }}
                  >
                    <button
                      type="button"
                      className="attention-panel-summary"
                      aria-expanded={active}
                      aria-controls={dialogueId}
                      onClick={() => setActiveKey(active ? null : key)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: 0,
                        border: 0,
                        background: "transparent",
                        color: "inherit",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "baseline",
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          id={questionId}
                          className="attention-panel-question"
                          style={{
                            fontSize: 13.5,
                            fontWeight: 650,
                            color: theme.text,
                          }}
                        >
                          {item.question}
                        </span>
                        {item.episode && !renderEpisodeRef ? (
                          <span
                            className="attention-panel-meta"
                            translate="no"
                            style={{
                              fontFamily: theme.mono,
                              fontSize: 10.5,
                              color: theme.muted,
                            }}
                          >
                            {item.episode}
                          </span>
                        ) : null}
                        {item.asked ? (
                          <time
                            className="attention-panel-meta"
                            dateTime={item.asked}
                            style={{
                              fontFamily: theme.mono,
                              fontSize: 10.5,
                              color: theme.muted,
                            }}
                          >
                            {item.asked}
                          </time>
                        ) : null}
                        {!open ? (
                          <span
                            style={{
                              fontFamily: theme.mono,
                              fontSize: 10.5,
                              color: theme.muted,
                            }}
                          >
                            answered
                            {item.answered_at ? ` ${item.answered_at}` : ""}
                          </span>
                        ) : null}
                        {item.registration &&
                        item.registration !== "registered" ? (
                          <span
                            className="attention-panel-registration"
                            style={{
                              fontFamily: theme.mono,
                              fontSize: 10,
                              color: theme.accent,
                              border: `1px solid ${theme.accent}66`,
                              padding: "0 5px",
                              borderRadius: 4,
                            }}
                          >
                            wheel: {item.registration}
                          </span>
                        ) : null}
                      </div>
                      {open && item.unlocks ? (
                        <div
                          style={{
                            fontSize: 12,
                            color: theme.muted,
                            marginTop: 2,
                          }}
                        >
                          unlocks: {item.unlocks}
                        </div>
                      ) : null}
                      {!open && item.answer ? (
                        <div
                          style={{
                            fontSize: 12,
                            color: theme.muted,
                            marginTop: 2,
                          }}
                        >
                          answer: {item.answer}
                        </div>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className="attention-panel-toggle"
                      aria-expanded={active}
                      aria-controls={dialogueId}
                      aria-label={`${active ? (labels?.close ?? "Close") : open ? (canAnswer ? (labels?.review ?? "Review & Answer") : (labels?.reviewReadOnly ?? "Review")) : (labels?.viewDecision ?? "View Decision")}: ${item.question}`}
                      onClick={() => setActiveKey(active ? null : key)}
                      style={{
                        fontFamily: theme.mono,
                        fontSize: 10.5,
                        color: open ? theme.accent : theme.muted,
                        background: theme.card,
                        border: `1px solid ${open ? `${theme.accent}66` : theme.border}`,
                        borderRadius: 6,
                        padding: "5px 8px",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {active
                        ? (labels?.close ?? "Close")
                        : open
                          ? canAnswer
                            ? (labels?.review ?? "Review & Answer")
                            : (labels?.reviewReadOnly ?? "Review")
                          : (labels?.viewDecision ?? "View Decision")}
                    </button>
                  </div>

                  {renderEpisodeRef ? (
                    <div
                      className="attention-panel-item-ref"
                      style={{
                        fontFamily: theme.mono,
                        fontSize: 10.5,
                        color: theme.muted,
                        marginTop: 3,
                      }}
                    >
                      {renderEpisodeRef(item)}
                    </div>
                  ) : null}

                  {active ? (
                    <div
                      id={dialogueId}
                      role="region"
                      aria-labelledby={questionId}
                      aria-busy={submitting === key}
                      className="attention-panel-dialogue"
                      style={{
                        marginTop: 10,
                        padding: 12,
                        borderRadius: 8,
                        background: theme.card,
                        border: `1px solid ${theme.border}`,
                      }}
                    >
                      <div
                        className="attention-panel-identity"
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          gap: 7,
                          flexWrap: "wrap",
                          marginBottom: 10,
                          fontFamily: theme.mono,
                          fontSize: 10.5,
                          color: theme.muted,
                        }}
                      >
                        <span>{labels?.identity ?? "Attention ID"}</span>
                        <code translate="no" style={{ color: theme.textDim }}>
                          {item.id}
                        </code>
                      </div>
                      {item.context?.length ? (
                        <div
                          className="attention-panel-context"
                          style={{
                            display: "grid",
                            gap: 8,
                            marginBottom: open ? 12 : 0,
                          }}
                        >
                          <div
                            style={{
                              fontFamily: theme.mono,
                              fontSize: 10.5,
                              color: theme.muted,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            {labels?.context ?? "Cited context"}
                          </div>
                          {item.context.map((context) => (
                            <details
                              key={context.ref}
                              open={item.context?.length === 1}
                            >
                              <summary
                                style={{
                                  fontFamily: theme.mono,
                                  fontSize: 11,
                                  color: context.exists
                                    ? theme.text
                                    : theme.accent,
                                  cursor: "pointer",
                                }}
                              >
                                {context.ref}
                                {context.error ? ` — ${context.error}` : ""}
                              </summary>
                              {context.excerpt ? (
                                <pre
                                  style={{
                                    whiteSpace: "pre-wrap",
                                    overflowWrap: "anywhere",
                                    maxHeight: 320,
                                    overflow: "auto",
                                    margin: "8px 0 0",
                                    padding: 10,
                                    background: theme.background,
                                    borderRadius: 6,
                                    fontFamily: theme.mono,
                                    fontSize: 11,
                                    lineHeight: 1.45,
                                    color: theme.textDim,
                                  }}
                                >
                                  {context.excerpt}
                                </pre>
                              ) : null}
                            </details>
                          ))}
                        </div>
                      ) : (
                        <div
                          className="attention-panel-no-context"
                          style={{
                            marginBottom: open ? 12 : 0,
                            fontSize: 12,
                            color: theme.muted,
                          }}
                        >
                          {labels?.noContext ??
                            "No cited context was attached. Use the question and its unlocks statement as the decision boundary."}
                        </div>
                      )}

                      {open && canAnswer ? (
                        <form
                          className="attention-panel-form"
                          onSubmit={(event) => void submit(event, item)}
                        >
                          <label
                            htmlFor={inputId}
                            style={{
                              display: "block",
                              fontSize: 12,
                              fontWeight: 700,
                              color: theme.text,
                              marginBottom: 5,
                            }}
                          >
                            {labels?.answer ??
                              "Your answer — this becomes part of the record"}
                          </label>
                          <textarea
                            id={inputId}
                            name={`attention-answer-${item.id}`}
                            autoComplete="off"
                            aria-describedby={`${invariantId} ${counterId}${itemFeedback?.message ? ` ${feedbackId}` : ""}`}
                            value={draft}
                            onChange={(event) => {
                              const value = event.target.value;
                              setDrafts((current) => ({
                                ...current,
                                [key]: value,
                              }));
                              if (
                                value.trim() &&
                                feedback[key]?.tone === "warn"
                              ) {
                                setFeedback((current) => {
                                  const next = { ...current };
                                  delete next[key];
                                  return next;
                                });
                              }
                            }}
                            maxLength={answerMaxLength}
                            rows={4}
                            disabled={disabled || submitting === key}
                            placeholder={
                              labels?.placeholder ??
                              "Give the word that releases this held decision…"
                            }
                            style={{
                              width: "100%",
                              resize: "vertical",
                              boxSizing: "border-box",
                              borderRadius: 7,
                              border: `1px solid ${theme.border}`,
                              background: theme.background,
                              color: theme.text,
                              padding: "9px 10px",
                              fontFamily: "inherit",
                              fontSize: 13,
                              lineHeight: 1.45,
                            }}
                          />
                          <div
                            className="attention-panel-form-actions"
                            style={{
                              display: "flex",
                              gap: 8,
                              alignItems: "center",
                              justifyContent: "space-between",
                              marginTop: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              id={invariantId}
                              style={{
                                fontFamily: theme.mono,
                                fontSize: 10.5,
                                color: theme.muted,
                              }}
                            >
                              {labels?.invariant ??
                                "Saved to this episode first · wheel sync verified when reachable · no silent overwrite"}
                            </span>
                            <span
                              id={counterId}
                              className="attention-panel-counter"
                              style={{
                                fontFamily: theme.mono,
                                fontSize: 10.5,
                                color: theme.muted,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {draft.length} / {answerMaxLength}
                            </span>
                            <button
                              type="submit"
                              className="attention-panel-submit"
                              disabled={disabled || submitting === key}
                              style={{
                                borderRadius: 6,
                                border: `1px solid ${theme.accent}`,
                                background: `${theme.accent}20`,
                                color: theme.text,
                                padding: "7px 11px",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: submitting === key ? "wait" : "pointer",
                              }}
                            >
                              {submitting === key
                                ? (labels?.submitting ?? "Recording…")
                                : (labels?.confirm ?? "Record Answer")}
                            </button>
                          </div>
                        </form>
                      ) : open ? (
                        <div
                          className="attention-panel-read-only"
                          role="note"
                          style={{
                            borderTop: `1px solid ${theme.border}`,
                            marginTop: 12,
                            paddingTop: 10,
                            fontSize: 12,
                            lineHeight: 1.5,
                            color: theme.textDim,
                          }}
                        >
                          {labels?.readOnly ??
                            "View only — answering is available from an authorized host."}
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
                      style={{
                        marginTop: 7,
                        fontSize: 12,
                        color:
                          itemFeedback.tone === "warn"
                            ? theme.accent
                            : theme.success,
                      }}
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
