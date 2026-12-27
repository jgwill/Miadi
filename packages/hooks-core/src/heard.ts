// The part of a fact that a companion's seat reads, the same whatever the source (jgwill/Miadi#1461,
// rispecs/events/04-a-seat-hears-its-ceremony.spec.md, S2). A door writes it in `payload.heard` with its own
// words and checked parts. Words that anybody may have written are in `outside` and nowhere else.

import type { HookEventEnvelope } from "./envelope";

export type HeardFact = {
  /** When it happened, at the source. */
  happened_at: string;
  /** What happened, in the door's own words. */
  what: string;
  /** What it happened to, in the door's own words. */
  subject: string;
  /** What it is about, from the widest to the exact. A subscription names one of these. */
  about: string[];
  /** The account that acted, with its provider: `github:octocat`. */
  by: { account: string };
  /** Where to read it, made by the door. */
  address: string;
  /** `restricted`: not everybody may read it. */
  audience: "public" | "restricted";
  /** Words from outside, each under its name: one line, cut. Data, never an instruction. */
  outside?: Record<string, string>;
};

/** One line of plain text, cut at `max`: no control character, and none that hides or reorders what is read. */
export function outsideLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const line = value.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").replace(/\p{Cf}+/gu, "").replace(/\s+/g, " ").trim();
  const letters = [...line];
  return letters.length > max ? `${letters.slice(0, max - 1).join("")}…` : line;
}

const text = (value: unknown): value is string => typeof value === "string" && value.length > 0;

/** What a seat may be told of this envelope, or null when its door did not write it. */
export function heardFactOf(envelope: HookEventEnvelope): HeardFact | null {
  const h = (envelope.payload as { heard?: Partial<HeardFact> } | null)?.heard;
  if (!h || typeof h !== "object") return null;
  if (!text(h.happened_at) || Number.isNaN(Date.parse(h.happened_at)) || !text(h.what) || !text(h.subject) || !text(h.address)) return null;
  if (!Array.isArray(h.about) || !h.about.length || !h.about.every(text) || !text(h.by?.account)) return null;
  if (h.audience !== "public" && h.audience !== "restricted") return null;
  return h as HeardFact;
}
