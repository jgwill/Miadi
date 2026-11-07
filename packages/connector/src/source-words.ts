/**
 * What the person who recorded a video wrote about it: its title, its description and the boundaries of its review.
 * An approved create sends these to generation as evidence (jgwill/Miadi#963). They come from the source's own fields,
 * or from the form a source is registered in today: `TITLE:`, `DESCRIPTION` and `Review boundaries:` lines in its intention.
 */
import type { ConnectorRecord } from "./records.js";

export interface SourceWords {
  title?: string;
  description?: string;
  boundaries?: string;
}

const LIMITS = { title: 200, description: 8000, boundaries: 3000 };

const clean = (value: unknown, limit: number): string | undefined => {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? text.slice(0, limit) : undefined;
};

/** Null when the source holds none of the three, so a plain source is sent as a bare URL, as before. */
export function sourceWordsOf(source: ConnectorRecord | undefined): SourceWords | null {
  if (!source) return null;
  const body = source.body as Record<string, unknown>;
  const text = source.intention ?? "";
  const boundariesAt = text.search(/^(?:review )?boundaries:/im);
  const beforeBoundaries = boundariesAt >= 0 ? text.slice(0, boundariesAt) : text;
  const words: SourceWords = {
    title: clean(body.title, LIMITS.title) ?? clean(/^TITLE:\s*(.+)$/m.exec(text)?.[1], LIMITS.title),
    description: clean(body.description, LIMITS.description) ?? clean(/^DESCRIPTION:?[ \t]*\n([\s\S]*)$/m.exec(beforeBoundaries)?.[1], LIMITS.description),
    boundaries: clean(body.boundaries, LIMITS.boundaries) ?? (boundariesAt >= 0 ? clean(text.slice(boundariesAt).replace(/^(?:review )?boundaries:/i, ""), LIMITS.boundaries) : undefined),
  };
  const kept = Object.fromEntries(Object.entries(words).filter(([, v]) => v !== undefined)) as SourceWords;
  return Object.keys(kept).length ? kept : null;
}
