/**
 * Chronicle ATTENTION without a framework: the item vocabulary, the panel's
 * behaviour as plain functions, its visual specification, and an HTML-string
 * renderer. `@miadi/attention-core/dom` mounts it on a page with no framework;
 * `@miadi/attention-ui` is the React host over the same core.
 *
 * Nothing here fetches, holds a token, or knows a URL or a filesystem root.
 *
 * Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

export * from "./types.js";
export * from "./model.js";
export { attentionStyles, styleAttribute, type StyleObject } from "./styles.js";
export {
  escapeHtml,
  renderAttentionPanelHtml,
  type AttentionPanelHtmlInput,
} from "./html.js";
