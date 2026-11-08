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

export const TRANSCRIBED_ON = "2026-08-31";

export const STATUS: { label: string; value: string }[] = [
  { label: "Store", value: "attention.json at an episode folder's root" },
  { label: "Contract", value: "@miadi/episodic-memory-schema 0.8.0" },
  { label: "Verbs", value: "passages attention add · answer · list · sync" },
  { label: "Schema", value: "chronicle.attention.v1" },
  { label: "Human UI", value: "@miadi/attention-ui 0.1.2" },
  { label: "Agent UI", value: "inquiry-weave-mcp · list · get · answer" },
];

export interface Field {
  name: string;
  required: boolean;
  is: string;
}

export const FIELDS: Field[] = [
  {
    name: "id",
    required: true,
    is: "Stable per-episode identity, e.g. d1-consent-render.",
  },
  {
    name: "question",
    required: true,
    is: "One line: what is asked of the human.",
  },
  {
    name: "unlocks",
    required: false,
    is: "What answering it releases — why this one is worth a minute.",
  },
  {
    name: "asked",
    required: false,
    is: "ISO date the question was raised. The board sorts newest-asked first.",
  },
  {
    name: "state",
    required: true,
    is: '"open" or "answered". Anything else reads as open.',
  },
  { name: "answer", required: false, is: "The human's word, once given." },
  { name: "answered_at", required: false, is: "When it was given." },
  {
    name: "depth",
    required: false,
    is: "Where the full record lives — paths, owner/repo#n refs, chart ids.",
  },
];

export interface Owner {
  owner: string;
  owns: string;
  file: string;
}

/** Five owners, one contract — transport, interaction, and persistence stay separate. */
export const OWNERS: Owner[] = [
  {
    owner: "@miadi/episodic-memory-schema",
    owns: "The contract. Types, tolerant parseAttentionStore, canonical serialize — a pure module with no fs and no fetch, so browser bundles and CJS CLIs both consume it.",
    file: "packages/episodic-memory-schema/src/attention.ts",
  },
  {
    owner: "passages",
    owns: "The creation and operator CLI. add/list/sync remain its verbs; answer delegates to inquiry-weave's shared transaction instead of implementing a second mutation path.",
    file: "packages/passages/js/lib/attention.js",
  },
  {
    owner: "@miadi/inquiry-weave",
    owns: "The reusable read/answer service and wheel projection. Resolve identity, preview safe episode-local context, lock + atomically answer, verify the projection, and write the truthful receipt once for API, MCP, and CLI.",
    file: "packages/inquiry-weave/src/attention.ts · attention-node.ts",
  },
  {
    owner: "@miadi/attention-ui",
    owns: "The transport-free React interaction and responsive stylesheet. It separates open work from answered history, makes completed attention a compact disclosure, and renders explicit answer or read-only interaction. No URL, token, root, or wheel address is embedded, so other hosts can reuse it.",
    file: "packages/attention-ui/src/attention-panel.tsx · attention-panel.css",
  },
  {
    owner: "app/chronicle",
    owns: "The Miadi host adapters: Chronicle root, public read/answer transport gated to writers and the Address Episode Attention permission, capability discovery, palette, credential carrier, router refresh, aggregate board, and episode placement.",
    file: "app/api/chronicle/attention/route.ts · app/chronicle",
  },
];

export interface Badge {
  badge: string;
  means: string;
  tone: "ok" | "warn";
}

export const BADGES: Badge[] = [
  {
    badge: "registered",
    means:
      "The receipt says registered AND verified, and the store is not newer than the sync. The two surfaces agree; no badge is drawn.",
    tone: "ok",
  },
  {
    badge: "pending",
    means:
      "The wheel leg has not completed, or the store was written more than two seconds after the last sync — the projection may be stale, and the honest word is the weaker one until a sync proves otherwise.",
    tone: "warn",
  },
  {
    badge: "unregistered",
    means:
      "No receipt at all, or no entry for this item. The wheel has never heard of it.",
    tone: "warn",
  },
];

export interface Verb {
  verb: string;
  args: string;
  does: string;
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
];

export const EXIT_CODES: { code: string; means: string }[] = [
  { code: "0", means: "done + verified" },
  { code: "3", means: "file written, wheel leg pending" },
  { code: "2", means: "usage" },
  { code: "1", means: "error" },
];

export const ATTENTION_ISSUE_REFS: [string, string][] = [
  ["jgwill/Miadi#615", "the attention loop"],
  ["jgwill/Miadi#631", "the attention conversation"],
  ["jgwill/Miadi#635", "quiet history and public witnessing"],
];
