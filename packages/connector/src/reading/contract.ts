/** Bounded reading contract. Product state lives in the connector ledger; providers stay injected. */
import { z } from "zod";
import { createHash } from "node:crypto";

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const readingScope = z.object({
  source_intent: z.string().regex(/^source_intent:[\da-f-]{36}$/i),
  revision_of: z.string().regex(/^reading:[a-f\d]{32}$/).optional(),
  kind: z.enum(["research-inquiry", "ui-screenwalk"]).default("research-inquiry"),
  language: z.string().min(2).max(40),
  rights: z.string().min(1).max(1000),
  providers: z.array(z.string().min(1).max(100)).min(1).max(20),
  max_cost_usd: z.number().finite().min(0).max(100).default(0),
  budget_approval_ref: z.string().min(1).optional(),
  allow_media_access: z.boolean().default(false),
  allow_external_processing: z.boolean().default(false),
  max_field_words: z.number().int().min(20).max(500).default(55),
  max_fields: z.number().int().min(1).max(12).default(6),
}).strict();
export type ReadingScope = z.infer<typeof readingScope>;

export const sourcePart = z.object({
  video_id: z.string().regex(/^[\w-]{11}$/),
  kind: z.enum(["captions", "verbatim_transcript"]),
  channel: z.enum(["video", "commentary"]),
  text: z.string().min(1).max(800000),
  normalized_text: z.string().max(800000).optional(),
  language: z.string().min(2),
  locator: z.string().min(1),
  provider: z.string().min(1),
  caption_kind: z.enum(["manual", "automatic", "supplied", "local_stt"]),
  fetched_at: z.string().datetime(),
  rights: z.string().min(1),
  timestamp_granularity: z.enum(["word", "segment", "turn", "none"]),
  alignment_status: z.enum(["unknown", "verified"]),
  speaker_status: z.enum(["unknown", "verified"]),
  segments: z.array(z.object({ start_ms: z.number().int().min(0), end_ms: z.number().int().min(0), text: z.string(), speaker: z.string().optional() }).strict()).max(50000),
}).strict();
export type SourcePart = z.infer<typeof sourcePart>;
export interface Provider { id: string; available: boolean; external: boolean; media: boolean; max_cost_usd: number; method: string }
export const evidence = z.object({
  category: z.enum(["transcript_supported", "visually_evidenced", "inference", "open_question"]),
  claim: z.string().min(1),
  at_ms: z.number().int().min(0).optional(),
  visual_receipt: z.string().min(1).optional(),
}).strict();
export const baseReview = z.object({ markdown: z.string().min(1).max(400000), claims: z.array(evidence).min(1), model: z.string().min(1) }).strict();
export const survey = z.object({
  fields: z.array(z.object({ name: z.string().min(1), body: z.string().min(1), at_ms: z.number().int().min(0), question: z.string().min(1), limitation: z.string().min(1), source_ids: z.array(z.string()).min(1) }).strict()).min(1),
  sources: z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), title: z.string().trim().min(1), url: z.string().url(), excerpt: z.string().min(20).max(1000).refine(s => s.trim().length >= 20, "A verifiable excerpt needs meaningful text"), claim: z.string().trim().min(1) }).strict()).min(1),
  model: z.string().min(1),
}).strict();
export const reflection = z.object({
  dialogue: z.array(z.object({ voice: z.enum(["Ava", "Mia"]), text: z.string().min(1) }).strict()).min(2),
  synthesis: z.string().min(40),
  methods: z.array(z.object({ question: z.string().min(1), method: z.string().min(1), evidence: z.string().min(1), contradiction: z.string().min(1) }).strict()).min(1),
  hypothesis: z.string().min(1), model: z.string().min(1),
}).strict();
export const suppliedDialogue = z.object({ text: z.string().min(1).max(200000), author: z.string().min(1), tool: z.string().min(1), supplied_at: z.string().datetime() }).strict();
export type BaseReview = z.infer<typeof baseReview>;
export type Survey = z.infer<typeof survey>;
export type Reflection = z.infer<typeof reflection>;

export class ReadingBlocked extends Error {
  constructor(readonly status: string, readonly next_action: string) { super(status); }
}
export function block(status: string, next: string): never { throw new ReadingBlocked(status, next); }

/** Recognise only real YouTube hosts and exact ids; never use URL-derived text as code. */
export function canonicalVideo(input: string): string {
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input);
    if (u.protocol !== "https:") throw new Error();
    const id = u.hostname === "youtu.be" ? u.pathname.slice(1) : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(u.hostname) ? u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)$/)?.[1] : undefined;
    if (id && /^[\w-]{11}$/.test(id)) return id;
  } catch { /* fail closed */ }
  return block("blocked_permission", "Supply an exact YouTube video id or supported HTTPS URL.");
}
