/**
 * Ground for /docs/attention.
 *
 * Transcribed from the four owners of the loop — the contract
 * (`packages/episodic-memory-schema/src/attention.ts`), the verbs
 * (`packages/passages/js/lib/attention.js`), the projection
 * (`packages/inquiry-weave/src/attention-node.ts`) and the render path
 * (`app/chronicle/lib/attention.ts`). Re-transcribe and re-stamp when any of
 * the four changes.
 */

export const TRANSCRIBED_ON = "2026-08-16"

export const STATUS: { label: string; value: string }[] = [
  { label: "Store", value: "attention.json at an episode folder's root" },
  { label: "Contract", value: "@miadi/episodic-memory-schema 0.8.0" },
  { label: "Verbs", value: "passages attention add · answer · list · sync" },
  { label: "Schema", value: "chronicle.attention.v1" },
]

export interface Field {
  name: string
  required: boolean
  is: string
}

export const FIELDS: Field[] = [
  { name: "id", required: true, is: "Stable per-episode identity, e.g. d1-consent-render." },
  { name: "question", required: true, is: "One line: what is asked of the human." },
  { name: "unlocks", required: false, is: "What answering it releases — why this one is worth a minute." },
  { name: "asked", required: false, is: "ISO date the question was raised. The board sorts newest-asked first." },
  { name: "state", required: true, is: '"open" or "answered". Anything else reads as open.' },
  { name: "answer", required: false, is: "The human's word, once given." },
  { name: "answered_at", required: false, is: "When it was given." },
  { name: "depth", required: false, is: "Where the full record lives — paths, owner/repo#n refs, chart ids." },
]

export interface Owner {
  owner: string
  owns: string
  file: string
}

/** Four owners, one contract — no surface re-declares the shape. */
export const OWNERS: Owner[] = [
  {
    owner: "@miadi/episodic-memory-schema",
    owns: "The contract. Types, tolerant parseAttentionStore, canonical serialize — a pure module with no fs and no fetch, so browser bundles and CJS CLIs both consume it.",
    file: "packages/episodic-memory-schema/src/attention.ts",
  },
  {
    owner: "passages",
    owns: "The transaction and its receipt. File-first atomic write, refuse-over-malformed, project to the wheel, verify, and a truthful .mw-attention.json.",
    file: "packages/passages/js/lib/attention.js",
  },
  {
    owner: "@miadi/inquiry-weave",
    owns: "The projection. Per-item wheel nodes (attention:<episode>/<id>, south), preflight GET, PATCH-full-metadata on update, fail-open, and a verify leg that proves the wheel SERVES the state.",
    file: "packages/inquiry-weave/src/attention-node.ts",
  },
  {
    owner: "app/chronicle",
    owns: "The render path. The fs shell that reads a vessel's store, walks the chronicle for open items, and reads the receipt so the badge can be honest.",
    file: "app/chronicle/lib/attention.ts",
  },
]

export interface Badge {
  badge: string
  means: string
  tone: "ok" | "warn"
}

export const BADGES: Badge[] = [
  {
    badge: "registered",
    means: "The receipt says registered AND verified, and the store is not newer than the sync. The two surfaces agree; no badge is drawn.",
    tone: "ok",
  },
  {
    badge: "pending",
    means: "The wheel leg has not completed, or the store was written more than two seconds after the last sync — the projection may be stale, and the honest word is the weaker one until a sync proves otherwise.",
    tone: "warn",
  },
  {
    badge: "unregistered",
    means: "No receipt at all, or no entry for this item. The wheel has never heard of it.",
    tone: "warn",
  },
]

export interface Verb {
  verb: string
  args: string
  does: string
}

export const VERBS: Verb[] = [
  {
    verb: "add",
    args: "--episode <ref> --question <text> [--unlocks <text>] [--id <id>] [--depth <ref>]…",
    does: "Raise an item (state: open) and project it to the wheel.",
  },
  {
    verb: "answer",
    args: "--episode <ref> --id <id> --answer <text>",
    does: "Answer an item and project the new state.",
  },
  {
    verb: "list",
    args: "[--episode <ref>] [--open]",
    does: "Read items — every episode when no --episode is given.",
  },
  {
    verb: "sync",
    args: "(--episode <ref> | --all)",
    does: "Re-project file state onto the wheel; redeem what is pending.",
  },
]

export const EXIT_CODES: { code: string; means: string }[] = [
  { code: "0", means: "done + verified" },
  { code: "3", means: "file written, wheel leg pending" },
  { code: "2", means: "usage" },
  { code: "1", means: "error" },
]

export const ATTENTION_ISSUE_REFS: [string, string][] = [
  ["jgwill/Miadi#615", "the attention loop"],
]
