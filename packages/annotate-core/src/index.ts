/**
 * Annotate a document by block or by exact words, signed, and hand the review
 * on — without a framework. The vocabulary, the annotator's behaviour as plain
 * functions, quote and author resolution, and an HTML-string renderer.
 * `@miadi/annotate-core/dom` mounts it on a page with no framework;
 * `@miadi/annotate-core/http` is a transport over host-named routes;
 * `@miadi/annotate-ui` is the React host over the same core.
 *
 * Nothing here holds a token or knows a URL of its own.
 *
 * Ref: jgwill/Miadi#683.
 */

export * from "./types.js";
export * from "./model.js";
export * from "./author.js";
export * from "./quote.js";
export { escapeHtml, renderAnnotatorHtml, styleAttribute, type AnnotatorHtmlInput } from "./html.js";
