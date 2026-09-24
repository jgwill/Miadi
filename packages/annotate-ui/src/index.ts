/**
 * The React host of @miadi/annotate-core. Import the stylesheet once:
 * `@miadi/annotate-ui/styles.css` (a copy of core's).
 *
 * Ref: jgwill/Miadi#683.
 */

export { Annotator, type AnnotatorHandle, type AnnotatorProps } from "./annotator.js";
export type {
  AnnotateBlock,
  AnnotateDocument,
  AnnotateTransport,
  AnnotatorLabels,
  AnnotatorState,
  AnnotatorTheme,
  DeliverOutcome,
  MarkAuthor,
  MarkKind,
  MarkOutcome,
  MarkRequest,
  QuoteSelector,
  StoredMark,
} from "@miadi/annotate-core";
