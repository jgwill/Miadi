/**
 * @miadi/pde-core — a prompt decomposition as a person reads it.
 *
 * The shapes follow what miaco writes in `pde-<uuid>.json` (jgwill/mia-code, `src/decompose.ts`
 * and, from jgwill/mia-code#99, `src/settle.ts`). Every field a later miaco version added is
 * optional, so a record from any version reads.
 */
import { DIRECTION_VOCABULARIES } from "@medicine-wheel/ontology-core";

export type Direction = "east" | "south" | "west" | "north";
export type Urgency = "immediate" | "session" | "persistent";

export interface PrimaryIntent {
  action: string;
  target: string;
  urgency: Urgency | string;
  confidence: number;
}

export interface SecondaryIntent {
  action: string;
  target: string;
  implicit: boolean;
  dependency: string | null;
  confidence: number;
}

export interface DirectionItem {
  text: string;
  confidence: number;
  implicit: boolean;
}

export interface ActionItem {
  text: string;
  direction: Direction;
  dependency: string | null;
  completed?: boolean;
  /** Paths, commits or the request's words that show it done (the settle pass). */
  evidence?: string[];
}

export interface AmbiguityFlag {
  text: string;
  suggestion: string;
  /** Set by the settle pass when only the author can answer. */
  owner?: "author";
  /** The one plain question for the author. */
  question?: string;
}

export interface DecompositionResult {
  primary: PrimaryIntent;
  secondary: SecondaryIntent[];
  context: { files_needed: string[]; tools_required: string[]; assumptions: string[] };
  outputs: { artifacts: string[]; updates: string[]; communications: string[] };
  directions: Record<Direction, DirectionItem[]>;
  actionStack: ActionItem[];
  ambiguities: AmbiguityFlag[];
}

export type SettleStatus = "settled" | "author" | "open";

export interface SettledItem {
  ref: string;
  section: "ambiguity" | "action";
  text: string;
  status: SettleStatus;
  answer?: string;
  question?: string;
  evidence: string[];
}

/** `settlement` in `pde-<uuid>.json`: every settle run, accumulated by item text. */
export interface PdeSettlementRecord {
  runs: string[];
  settled_at: string;
  counts: Record<SettleStatus, number>;
  items: SettledItem[];
}

export interface StoredDecomposition {
  id: string;
  timestamp?: string;
  engine?: string;
  model?: string;
  prompt?: string;
  result: DecompositionResult;
  parent_pde_id?: string;
  child_kind?: string;
  folder_name?: string;
  settlement?: PdeSettlementRecord;
  /** What `miaco memory apply` wrote (jgwill/mia-code#95). Read through, not typed here. */
  memory?: unknown;
}

// ── directions ───────────────────────────────────────────────────────────────

/** The order a reading opens in and moves through: sunwise, from the east. */
export const PDE_DIRECTION_ORDER: readonly Direction[] = ["east", "south", "west", "north"];

export interface DirectionReading {
  direction: Direction;
  /** The direction's meaning in the vocabulary the record was sorted by. */
  name: string;
  /** The question the decomposer sorts items by. */
  question: string;
  /** The `@medicine-wheel/ontology-core` vocabulary the name comes from. */
  vocabulary: string;
}

/**
 * miaco's questions for each direction, as its decomposition prompt asks them
 * (jgwill/mia-code `src/decompose.ts`, `DIRECTION_META`). The names come from the wheel.
 */
const DECOMPOSITION_QUESTIONS: Record<Direction, string> = {
  east: "What is being asked?",
  south: "What needs to be learned?",
  west: "What needs reflection?",
  north: "What executes the cycle?",
};

/**
 * The `decomposition` vocabulary of `@medicine-wheel/ontology-core`: the one every miaco,
 * IAIP and `@medicine-wheel/prompt-decomposition` record so far was sorted by. Other
 * vocabularies place west and north the other way round (jgwill/medicine-wheel#113); a
 * record is read in the vocabulary it was written in. See rispecs/pde/04 §Directions.
 */
export const decompositionVocabulary: Readonly<Record<Direction, DirectionReading>> = Object.freeze(
  Object.fromEntries(
    PDE_DIRECTION_ORDER.map((d) => [
      d,
      { direction: d, name: DIRECTION_VOCABULARIES.decomposition.meanings[d], question: DECOMPOSITION_QUESTIONS[d], vocabulary: DIRECTION_VOCABULARIES.decomposition.id },
    ]),
  ) as Record<Direction, DirectionReading>,
);

/** The next direction sunwise (`step` 1) or against it (`step` -1). */
export function sunwise(direction: Direction, step = 1): Direction {
  const i = PDE_DIRECTION_ORDER.indexOf(direction);
  const n = PDE_DIRECTION_ORDER.length;
  return PDE_DIRECTION_ORDER[(((i + step) % n) + n) % n] as Direction;
}

// ── normalizing ──────────────────────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const unit = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 0;
  return n > 1 && n <= 100 ? n / 100 : Math.min(1, Math.max(0, n));
};
const isDirection = (v: unknown): v is Direction => typeof v === "string" && (PDE_DIRECTION_ORDER as readonly string[]).includes(v);

/**
 * A decomposition result from any miaco version, made whole: every list present, every
 * direction present, confidences between 0 and 1. Never throws.
 */
export function normalizeDecomposition(raw: unknown): DecompositionResult {
  const r = isRecord(raw) ? raw : {};
  const primary = isRecord(r.primary) ? r.primary : {};
  const context = isRecord(r.context) ? r.context : {};
  const outputs = isRecord(r.outputs) ? r.outputs : {};
  const directions = isRecord(r.directions) ? r.directions : {};
  return {
    primary: { action: text(primary.action, "—"), target: text(primary.target), urgency: text(primary.urgency, "session"), confidence: unit(primary.confidence) },
    secondary: (Array.isArray(r.secondary) ? r.secondary : []).filter(isRecord).map((s) => ({
      action: text(s.action),
      target: text(s.target),
      implicit: s.implicit === true,
      dependency: typeof s.dependency === "string" && s.dependency ? s.dependency : null,
      confidence: unit(s.confidence),
    })),
    context: { files_needed: strings(context.files_needed), tools_required: strings(context.tools_required), assumptions: strings(context.assumptions) },
    outputs: { artifacts: strings(outputs.artifacts), updates: strings(outputs.updates), communications: strings(outputs.communications) },
    directions: Object.fromEntries(
      PDE_DIRECTION_ORDER.map((d) => [
        d,
        (Array.isArray(directions[d]) ? (directions[d] as unknown[]) : []).map((item) =>
          typeof item === "string" ? { text: item, confidence: 0, implicit: false } : isRecord(item) ? { text: text(item.text), confidence: unit(item.confidence), implicit: item.implicit === true } : null,
        ).filter((x): x is DirectionItem => Boolean(x && x.text)),
      ]),
    ) as Record<Direction, DirectionItem[]>,
    actionStack: (Array.isArray(r.actionStack) ? r.actionStack : []).filter(isRecord).map((a) => ({
      text: text(a.text),
      direction: isDirection(a.direction) ? a.direction : "north",
      dependency: typeof a.dependency === "string" && a.dependency ? a.dependency : null,
      completed: a.completed === true,
      ...(strings(a.evidence).length ? { evidence: strings(a.evidence) } : {}),
    })),
    ambiguities: (Array.isArray(r.ambiguities) ? r.ambiguities : []).filter(isRecord).map((a) => ({
      text: text(a.text),
      suggestion: text(a.suggestion),
      ...(a.owner === "author" ? { owner: "author" as const } : {}),
      ...(typeof a.question === "string" && a.question ? { question: a.question } : {}),
    })),
  };
}

// ── the settlement, as a person reads it ────────────────────────────────────

export interface AuthorQuestion {
  /** The question to answer. */
  question: string;
  /** The flag it came from. */
  flag: string;
  suggestion: string;
}

export interface SettlementReading {
  /** Questions only the author can answer, first in the reading. */
  forAuthor: AuthorQuestion[];
  /** Flags no settle run has decided (every flag, when the record was never settled). */
  unsettled: AmbiguityFlag[];
  /** Items a settle run settled from evidence. */
  settled: SettledItem[];
  doneActions: ActionItem[];
  openActions: ActionItem[];
  /** Whether any settle run has read this record. */
  settledOnce: boolean;
  settledAt: string | null;
  runs: string[];
}

export function readSettlement(stored: Pick<StoredDecomposition, "result" | "settlement">): SettlementReading {
  const result = normalizeDecomposition(stored.result);
  const record = stored.settlement;
  return {
    forAuthor: result.ambiguities
      .filter((a) => a.owner === "author")
      .map((a) => ({ question: a.question ?? a.text, flag: a.text, suggestion: a.suggestion })),
    unsettled: result.ambiguities.filter((a) => a.owner !== "author"),
    settled: (record?.items ?? []).filter((i) => i.status === "settled"),
    doneActions: result.actionStack.filter((a) => a.completed),
    openActions: result.actionStack.filter((a) => !a.completed),
    settledOnce: Boolean(record && record.runs.length > 0),
    settledAt: record?.settled_at ?? null,
    runs: record?.runs ?? [],
  };
}

export interface ReadingCounts {
  forAuthor: number;
  unsettled: number;
  settled: number;
  actionsDone: number;
  actionsTotal: number;
}

/** The numbers a list shows for one decomposition. */
export function readingCounts(stored: Pick<StoredDecomposition, "result" | "settlement">): ReadingCounts {
  const r = readSettlement(stored);
  return {
    forAuthor: r.forAuthor.length,
    unsettled: r.unsettled.length,
    settled: r.settled.length,
    actionsDone: r.doneActions.length,
    actionsTotal: r.doneActions.length + r.openActions.length,
  };
}
