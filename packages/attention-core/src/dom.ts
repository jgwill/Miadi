/**
 * The panel for a page without a framework. The host hands over a root
 * element, the items and an `onAnswer` callback; this module owns the
 * interaction — disclosure, drafts kept per item, validation, the submit
 * lifecycle and its announcement — and re-renders the same HTML a server
 * sends, so a server-rendered panel is taken over in place without a jump.
 *
 * Browser-only. It never fetches, holds a token, or knows a URL.
 */

import { renderAttentionPanelHtml, type AttentionPanelHtmlInput } from "./html.js";
import {
  DEFAULT_ANSWER_MAX_LENGTH,
  initialPanelState,
  resolveLabels,
  validateAnswer,
} from "./model.js";
import type {
  AttentionDecisionItem,
  AttentionPanelState,
  AttentionSubmitResult,
  AttentionView,
} from "./types.js";

export interface AttentionMountOptions<T extends AttentionDecisionItem>
  extends Omit<AttentionPanelHtmlInput<T>, "state"> {
  onAnswer?: (item: T, answer: string) => Promise<AttentionSubmitResult | void>;
  onAnswered?: (item: T, result: AttentionSubmitResult | void) => void;
}

export interface AttentionPanelController<T extends AttentionDecisionItem> {
  /** Replace items (after a host refresh); drafts and feedback survive. */
  update(items: readonly T[], options?: Partial<AttentionMountOptions<T>>): void;
  state(): AttentionPanelState;
  destroy(): void;
}

let mounted = 0;

export function mountAttentionPanel<T extends AttentionDecisionItem>(
  root: HTMLElement,
  initial: AttentionMountOptions<T>,
): AttentionPanelController<T> {
  let options: AttentionMountOptions<T> = {
    ...initial,
    instanceId: initial.instanceId ?? `attention-${++mounted}`,
    // Without a handler there is nothing to record into: the host said so.
    interaction: initial.onAnswer ? (initial.interaction ?? "answer") : "read-only",
  };
  let state: AttentionPanelState = initialPanelState(options.items, options.initialOpenId);

  const itemByKey = (key: string) =>
    options.items.find((item) => `${item.episode ?? "episode"}:${item.id}` === key);

  function render(focus?: { key: string; target: "toggle" | "draft" }) {
    root.innerHTML = renderAttentionPanelHtml({ ...options, state });
    if (!focus) return;
    // Compared, not interpolated into a selector: keys carry episode slugs,
    // and CSS.escape is missing from older Android WebViews.
    const row = Array.from(
      root.querySelectorAll<HTMLElement>("[data-attention-key]"),
    ).find((candidate) => candidate.dataset.attentionKey === focus.key);
    const target =
      focus.target === "draft"
        ? row?.querySelector<HTMLElement>("textarea")
        : row?.querySelector<HTMLElement>(".attention-panel-toggle");
    target?.focus();
  }

  function keyOf(el: Element): string | null {
    return el.closest<HTMLElement>("[data-attention-key]")?.dataset.attentionKey ?? null;
  }

  function onClick(event: Event) {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>(
      "[data-attention-action]",
    );
    if (!trigger || !root.contains(trigger)) return;
    const action = trigger.dataset.attentionAction;
    if (action === "toggle") {
      const key = keyOf(trigger);
      if (!key) return;
      state = { ...state, activeKey: state.activeKey === key ? null : key };
      render({ key, target: "toggle" });
    } else if (action === "tab") {
      const view = trigger.dataset.attentionTab as AttentionView | undefined;
      if (!view) return;
      state = { ...state, activeKey: null, selectedView: view };
      render();
    } else if (action === "history") {
      const showing = root.querySelector("section")?.getAttribute("data-attention-view");
      state = {
        ...state,
        activeKey: null,
        selectedView: showing === "history" ? "summary" : "history",
      };
      render();
    }
  }

  // Typing never re-renders: the caret stays where the person left it.
  function onInput(event: Event) {
    const field = event.target as HTMLTextAreaElement | null;
    const key = field?.dataset?.attentionDraft;
    if (!field || !key) return;
    state = { ...state, drafts: { ...state.drafts, [key]: field.value } };
    const row = field.closest<HTMLElement>("[data-attention-key]");
    const counter = row?.querySelector(".attention-panel-counter");
    if (counter) {
      counter.textContent = `${field.value.length} / ${options.answerMaxLength ?? DEFAULT_ANSWER_MAX_LENGTH}`;
    }
    if (field.value.trim() && state.feedback[key]?.tone === "warn") {
      const feedback = { ...state.feedback };
      delete feedback[key];
      state = { ...state, feedback };
      row?.querySelector(".attention-panel-feedback")?.remove();
    }
  }

  async function onSubmit(event: Event) {
    const form = (event.target as Element | null)?.closest<HTMLFormElement>(
      "form[data-attention-form]",
    );
    if (!form || !root.contains(form)) return;
    event.preventDefault();
    const key = form.dataset.attentionForm ?? "";
    const item = itemByKey(key);
    if (!item || !options.onAnswer || state.submitting) return;

    const checked = validateAnswer(
      state.drafts[key] ?? "",
      resolveLabels(options.labels),
      options.answerMaxLength,
    );
    if (!checked.ok) {
      state = { ...state, feedback: { ...state.feedback, [key]: { tone: "warn", message: checked.message } } };
      render({ key, target: "draft" });
      return;
    }

    const cleared = { ...state.feedback };
    delete cleared[key];
    state = { ...state, submitting: key, feedback: cleared };
    render();
    try {
      const result = await options.onAnswer(item, checked.answer);
      state = {
        ...state,
        submitting: null,
        activeKey: null,
        drafts: { ...state.drafts, [key]: "" },
        feedback: { ...state.feedback, [key]: result ?? { tone: "ok", message: "Answer recorded." } },
      };
      render();
      options.onAnswered?.(item, result);
    } catch (cause) {
      state = {
        ...state,
        submitting: null,
        feedback: {
          ...state.feedback,
          [key]: { tone: "warn", message: cause instanceof Error ? cause.message : String(cause) },
        },
      };
      render({ key, target: "draft" });
    }
  }

  root.addEventListener("click", onClick);
  root.addEventListener("input", onInput);
  root.addEventListener("submit", onSubmit);
  render();

  return {
    update(items, next = {}) {
      options = { ...options, ...next, items };
      render();
    },
    state: () => state,
    destroy() {
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
      root.removeEventListener("submit", onSubmit);
    },
  };
}
