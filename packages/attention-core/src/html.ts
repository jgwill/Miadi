/**
 * The panel as an HTML string — for a server that renders pages from
 * templates, and for the vanilla DOM mount, which re-renders from it.
 *
 * The markup is the React panel's markup: same elements, same `attention-*`
 * classes, same `data-attention-*` hooks and ARIA wiring, same inline styles
 * from `attentionStyles`. `@miadi/attention-ui` holds a parity test that
 * renders both and compares them.
 */

import {
  DEFAULT_ANSWER_MAX_LENGTH,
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
} from "./model.js";
import { attentionStyles as s, styleAttribute, type StyleObject } from "./styles.js";
import type {
  AttentionDecisionItem,
  AttentionEpisodeLink,
  AttentionInteraction,
  AttentionPanelLabels,
  AttentionPanelState,
  AttentionPanelTheme,
} from "./types.js";

export interface AttentionPanelHtmlInput<T extends AttentionDecisionItem> {
  items: readonly T[];
  /** Live state; omitted on a first render, which derives it from the items. */
  state?: Partial<AttentionPanelState>;
  initialOpenId?: string;
  parseError?: string;
  className?: string;
  labels?: AttentionPanelLabels;
  theme?: Partial<AttentionPanelTheme>;
  answerMaxLength?: number;
  /** "answer" renders the form; the host that mounts it supplies the handler. */
  interaction?: AttentionInteraction;
  disabled?: boolean;
  /** Prefix for element ids — unique per panel on one page. */
  instanceId?: string;
  /** A global inbox's links into each item's room; the package escapes them. */
  episodeLinks?: (item: T) => readonly AttentionEpisodeLink[];
}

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

function el(
  tag: string,
  list: Record<string, AttrValue | StyleObject>,
  inner = "",
): string {
  const { style, ...rest } = list;
  const styleText =
    style && typeof style === "object" ? styleAttribute(style) : (style as AttrValue);
  return `<${tag}${attrs({ ...(rest as Record<string, AttrValue>), style: styleText })}>${inner}</${tag}>`;
}

export function renderAttentionPanelHtml<T extends AttentionDecisionItem>(
  input: AttentionPanelHtmlInput<T>,
): string {
  const { items, parseError } = input;
  if (items.length === 0 && !parseError) return "";

  const theme = resolveTheme(input.theme);
  const labels = resolveLabels(input.labels);
  const maxLength = input.answerMaxLength ?? DEFAULT_ANSWER_MAX_LENGTH;
  const id = safeDomToken(input.instanceId ?? "attention");
  const state: AttentionPanelState = {
    ...initialPanelState(items, input.initialOpenId),
    ...input.state,
  };
  const { open: openItems, answered: answeredItems } = partitionItems(items);
  const view = resolveView(state.selectedView, openItems.length, answeredItems.length);
  const visible = view === "history" ? answeredItems : view === "open" ? openItems : [];
  const canAnswer = canAnswerWith(input.interaction ?? "answer", true);
  const disabled = Boolean(input.disabled);
  const urgent = openItems.length > 0 || Boolean(parseError);
  const itemsId = `${id}-items`;

  const historyToggle =
    !urgent && answeredItems.length > 0
      ? el(
          "button",
          {
            type: "button",
            class: "attention-panel-history-toggle",
            "aria-expanded": String(view === "history"),
            "aria-controls": itemsId,
            "data-attention-action": "history",
            style: s.historyToggle(theme),
          },
          escapeHtml(view === "history" ? labels.hideDecisions : labels.viewDecisions),
        )
      : "";

  const header = el(
    "div",
    { class: "attention-panel-header", style: s.header() },
    el(
      "h2",
      { class: "attention-panel-heading", style: s.heading(theme, urgent) },
      escapeHtml(headingText(urgent, labels)) +
        el(
          "span",
          { class: "attention-panel-heading-meta", style: s.headingMeta(theme) },
          escapeHtml(
            headingMeta({
              parseError,
              openCount: openItems.length,
              answeredCount: answeredItems.length,
              labels,
            }),
          ),
        ),
    ) + historyToggle,
  );

  const parse = parseError
    ? el(
        "div",
        { role: "alert", class: "attention-panel-parse-error", style: s.parseError(theme) },
        `attention.json exists but could not be read: ${escapeHtml(parseError)}`,
      )
    : "";

  const tabs =
    openItems.length > 0 && answeredItems.length > 0
      ? el(
          "div",
          {
            class: "attention-panel-tabs",
            role: "group",
            "aria-label": "Attention views",
            style: s.tabs(theme),
          },
          (["open", "history"] as const)
            .map((tab) => {
              const selected = view === tab;
              const label = tab === "open" ? labels.openTab : labels.historyTab;
              const count = tab === "open" ? openItems.length : answeredItems.length;
              return el(
                "button",
                {
                  id: `${id}-${tab}-tab`,
                  type: "button",
                  "aria-pressed": String(selected),
                  "aria-controls": itemsId,
                  class: "attention-panel-tab",
                  "data-attention-action": "tab",
                  "data-attention-tab": tab,
                  style: s.tab(theme, selected),
                },
                `${escapeHtml(label)} ${count}`,
              );
            })
            .join(""),
        )
      : "";

  const list =
    visible.length > 0
      ? el(
          "div",
          { id: itemsId },
          el(
            "ul",
            { class: "attention-panel-items", style: s.items() },
            visible.map((item, index) => renderItem(item, index)).join(""),
          ),
        )
      : el("div", { id: itemsId, hidden: true });

  function renderItem(item: T, index: number): string {
    const key = itemKey(item);
    const open = item.state === "open";
    const active = state.activeKey === key;
    const feedback = state.feedback[key];
    const draft = state.drafts[key] ?? "";
    const submitting = state.submitting === key;
    const dialogueId = `${id}-dialogue-${index}`;
    const questionId = `${id}-question-${index}`;
    const inputId = `${id}-answer-${safeDomToken(key)}`;
    const invariantId = `${id}-invariant-${index}`;
    const counterId = `${id}-counter-${index}`;
    const feedbackId = `${id}-feedback-${index}`;
    const links = input.episodeLinks ? input.episodeLinks(item) : null;
    const label = toggleLabel({ active, open, canAnswer, labels });

    const head = el(
      "div",
      { style: s.summaryHead() },
      el("span", { id: questionId, class: "attention-panel-question", style: s.question(theme, open) }, escapeHtml(item.question)) +
        (item.episode && !links
          ? el("span", { class: "attention-panel-meta", translate: "no", style: s.meta(theme) }, escapeHtml(item.episode))
          : "") +
        (item.asked
          ? el("time", { class: "attention-panel-meta", datetime: item.asked, style: s.meta(theme) }, escapeHtml(item.asked))
          : "") +
        (!open
          ? el("span", { style: s.meta(theme) }, `answered${item.answered_at ? ` ${escapeHtml(item.answered_at)}` : ""}`)
          : "") +
        (item.registration && item.registration !== "registered"
          ? el("span", { class: "attention-panel-registration", style: s.registration(theme) }, `wheel: ${escapeHtml(item.registration)}`)
          : ""),
    );

    const summary = el(
      "button",
      {
        type: "button",
        class: "attention-panel-summary",
        "aria-expanded": String(active),
        "aria-controls": dialogueId,
        "data-attention-action": "toggle",
        style: s.summary(),
      },
      head +
        (open && item.unlocks ? el("div", { style: s.line(theme) }, `unlocks: ${escapeHtml(item.unlocks)}`) : "") +
        (!open && item.answer ? el("div", { style: s.line(theme) }, `answer: ${escapeHtml(item.answer)}`) : ""),
    );

    const toggle = el(
      "button",
      {
        type: "button",
        class: "attention-panel-toggle",
        "aria-expanded": String(active),
        "aria-controls": dialogueId,
        "aria-label": `${label}: ${item.question}`,
        "data-attention-action": "toggle",
        style: s.toggle(theme, open),
      },
      escapeHtml(label),
    );

    const ref =
      links && links.length > 0
        ? el(
            "div",
            { class: "attention-panel-item-ref", style: s.itemRef(theme) },
            links.map((link) => el("a", { href: link.href }, escapeHtml(link.label))).join(""),
          )
        : "";

    let dialogue = "";
    if (active) {
      const identity = el(
        "div",
        { class: "attention-panel-identity", style: s.identity(theme) },
        el("span", {}, escapeHtml(labels.identity)) +
          el("code", { translate: "no", style: s.identityCode(theme) }, escapeHtml(item.id)),
      );
      const context = item.context?.length
        ? el(
            "div",
            { class: "attention-panel-context", style: s.context(open) },
            el("div", { style: s.contextLabel(theme) }, escapeHtml(labels.context)) +
              item.context
                .map((c) =>
                  el(
                    "details",
                    { open: item.context?.length === 1 },
                    el(
                      "summary",
                      { style: s.contextSummary(theme, c.exists) },
                      escapeHtml(c.ref) + (c.error ? ` — ${escapeHtml(c.error)}` : ""),
                    ) + (c.excerpt ? el("pre", { style: s.contextExcerpt(theme) }, escapeHtml(c.excerpt)) : ""),
                  ),
                )
                .join(""),
          )
        : el("div", { class: "attention-panel-no-context", style: s.noContext(theme, open) }, escapeHtml(labels.noContext));

      let action = "";
      if (open && canAnswer) {
        const describedBy = `${invariantId} ${counterId}${feedback?.message ? ` ${feedbackId}` : ""}`;
        action = el(
          "form",
          { class: "attention-panel-form", "data-attention-form": key },
          el("label", { for: inputId, style: s.answerLabel(theme) }, escapeHtml(labels.answer)) +
            el(
              "textarea",
              {
                id: inputId,
                name: `attention-answer-${item.id}`,
                autocomplete: "off",
                "aria-describedby": describedBy,
                maxlength: maxLength,
                rows: 4,
                disabled: disabled || submitting,
                placeholder: labels.placeholder,
                "data-attention-draft": key,
                style: s.textarea(theme),
              },
              escapeHtml(draft),
            ) +
            el(
              "div",
              { class: "attention-panel-form-actions", style: s.formActions() },
              el("span", { id: invariantId, style: s.invariant(theme) }, escapeHtml(labels.invariant)) +
                el(
                  "span",
                  { id: counterId, class: "attention-panel-counter", style: s.counter(theme) },
                  `${draft.length} / ${maxLength}`,
                ) +
                el(
                  "button",
                  {
                    type: "submit",
                    class: "attention-panel-submit",
                    disabled: disabled || submitting,
                    style: s.submit(theme, submitting),
                  },
                  escapeHtml(submitting ? labels.submitting : labels.confirm),
                ),
            ),
        );
      } else if (open) {
        action = el(
          "div",
          { class: "attention-panel-read-only", role: "note", style: s.readOnly(theme) },
          escapeHtml(labels.readOnly),
        );
      }

      dialogue = el(
        "div",
        {
          id: dialogueId,
          role: "region",
          "aria-labelledby": questionId,
          "aria-busy": String(submitting),
          class: "attention-panel-dialogue",
          style: s.dialogue(theme),
        },
        identity + context + action,
      );
    }

    const note = feedback?.message
      ? el(
          "div",
          {
            id: feedbackId,
            role: feedback.tone === "warn" ? "alert" : "status",
            "aria-live": "polite",
            class: "attention-panel-feedback",
            style: s.feedback(theme, feedback.tone),
          },
          escapeHtml(feedback.message),
        )
      : "";

    return el(
      "li",
      {
        class: "attention-panel-item",
        "data-attention-id": item.id,
        "data-attention-key": key,
        "data-attention-state": item.state,
        style: s.item(theme),
      },
      el("div", { class: "attention-panel-item-row", style: s.itemRow() }, summary + toggle) +
        ref +
        dialogue +
        note,
    );
  }

  return el(
    "section",
    {
      class: input.className ?? "attention-panel",
      "data-attention-count": items.length,
      "data-attention-open": openItems.length,
      "data-attention-view": view,
      "aria-label": headingText(urgent, labels),
      style: s.panel(theme, { urgent, compact: view === "summary" && !parseError }),
    },
    header + parse + tabs + list,
  );
}
