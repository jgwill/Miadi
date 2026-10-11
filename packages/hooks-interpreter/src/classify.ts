// Classification provenance — the honesty surface extended from TIME to MEANING.
//
// 0.1.0 reported doubt on two dimensions: when an event happened (`at_source`,
// `at_inferred`) and how far the array order could be trusted (`ordering`). It
// reported NO doubt about what an event MEANT. So the package flagged
// uncertainty on the dimensions it had thought of and bought unearned confidence
// on the one it had not — MINO.md §9's shape exactly, a check upgrading a claim
// it does not earn.
//
// `corrections` is where that cost real money, because a human reads "N human
// redirections" as a verdict on himself. An inflated count is worse than no
// count.
//
// WHAT WAS MEASURED (2026-08-15, whole of /a/src/_sessiondata, 4,193 dirs):
//
//   claude  `_claude_CorrectiveFeedback.jsonl`   219 sessions ·   700 records
//           700 of 700 carry `rejected_tool_name`, `rejected_tool_use_id`,
//           `rejected_tool_input` and `user_feedback_message`. Every record is a
//           tool call a human actually rejected, with the words he typed. This
//           ledger discriminates, and its count is worth something.
//
//   hermes  `_hermes_corrective_feedback.jsonl`  491 sessions ·   705 records
//           **0 of 705** carry any rejected tool.
//           **691 of 705 (98%)** are a verbatim duplicate of a record in that
//           same session's `_hermes_user_prompt_submit.jsonl`.
//           **291 of 705** carry `extra.is_first_turn: true`.
//           Every record says `hook_event_name: "pre_llm_call"` — which
//           hooks-core maps to `prompt.submit`. The hermes producer copies
//           EVERY user turn into a ledger whose NAME says "corrective_feedback".
//
// So on session 20260815_183136_0830ca2e a one-line greeting — "we are two with
// the same limit then ;)" — was simultaneously reported as the mission AND as
// `corrections 1`, with `rejected_tool: ?`. It is `is_first_turn: true`. There
// was nothing yet to redirect.
//
// WHERE THE CLASSIFICATION ACTUALLY COMES FROM. Not hooks-core. hooks-core's
// NATIVE_EVENT_MAP.hermes maps `pre_llm_call` → `prompt.submit`; `events.ts:35`
// is only the canonical NAME `feedback.corrective` sitting in an enum, with no
// logic attached. The decision that this record is a correction is made HERE, by
// this package, in read.ts `SYNTHETIC_LEDGER_STEMS` — the documented rule that
// for a synthetic ledger the filename wins over the record. That rule is still
// right (only the filename knows the hermes ledger's intent) and it is also not
// evidence: a producer's choice of filename is a label, not a measurement.
//
// The fix therefore belongs here, not upstream — though hermes writing every
// turn into a ledger named `corrective_feedback` remains a producer defect worth
// reporting, and this module is what makes it visible rather than what hides it.

import type { InterpreterEvent } from "./types";

/**
 * How much a `feedback.corrective` classification is worth, strongest first.
 *
 *   rejected-tool-recorded  the record names the tool the human rejected and
 *                           carries his feedback text. This is a measurement.
 *   distinct-feedback-field a dedicated correction-only field carried the text,
 *                           but no rejected tool. Weaker, still record-borne.
 *   ledger-filename-only    NOTHING in the record says correction. The only
 *                           claim is the name of the file it was written into.
 */
export type CorrectionConfidence =
  | "rejected-tool-recorded"
  | "distinct-feedback-field"
  | "ledger-filename-only";

const CONFIDENCE_RANK: Record<CorrectionConfidence, number> = {
  "rejected-tool-recorded": 3,
  "distinct-feedback-field": 2,
  "ledger-filename-only": 1
};

/**
 * Why a record classified as corrective is doubted.
 *
 * The first two are CONTRADICTIONS — the record cannot be a redirection and also
 * be the thing it would be redirecting. The third is a WEAKNESS: a human's
 * redirection is legitimately also a prompt, so a duplicate lowers confidence
 * without disqualifying anything.
 */
export type CorrectionDispute =
  | "first-turn-of-session"
  | "is-the-mission"
  | "duplicate-of-prompt";

const CONTRADICTIONS: readonly CorrectionDispute[] = [
  "first-turn-of-session",
  "is-the-mission"
] as const;

export type CorrectionVerdict = {
  /** the InterpreterEvent.seq this verdict belongs to. */
  seq: number;
  confidence: CorrectionConfidence;
  /** the payload fields that carried the classification, by name. */
  evidence: string[];
  disputed_by: CorrectionDispute[];
  /** false when a contradiction beat filename-only evidence. */
  counted: boolean;
  /** one sentence a human reads without knowing the enums. */
  reason: string;
};

export type CorrectionClassification = {
  verdicts: CorrectionVerdict[];
  counted: number;
  disputed: number;
  by_confidence: Record<CorrectionConfidence, number>;
  /**
   * The WEAKEST confidence among the counted set — what the headline number is
   * really worth. A count is only as good as its worst member.
   */
  floor: CorrectionConfidence | null;
  note: string;
};

/** Confidence in a derived field that is not a capture. Used by the report. */
export type DerivationConfidence = "measured" | "derived" | "heuristic";

export type Derivation = {
  field: string;
  basis: string;
  confidence: DerivationConfidence;
};

export type ClassificationReport = {
  corrections: CorrectionClassification;
  /** every projection field whose value is inferred rather than captured. */
  derived: Derivation[];
};

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function sub(payload: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const value = payload[key];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/**
 * The human's own words, per harness. Never invents text that is not there.
 * Lives here rather than in project.ts so classification and projection read the
 * same field in the same order — two spellings of "the prompt text" is how a
 * count and its justification drift apart.
 */
export function promptTextOf(payload: Record<string, unknown>): string | null {
  const direct = str(payload["prompt"]) ?? str(payload["user_prompt"]) ?? str(payload["message"]);
  if (direct) return direct;
  const extra = sub(payload, "extra");
  if (extra) {
    const value = str(extra["user_message"]);
    if (value) return value;
  }
  const context = sub(payload, "context");
  if (context) {
    const value = str(context["content"]);
    if (value) return value;
  }
  return null;
}

export function correctionTextOf(payload: Record<string, unknown>): string | null {
  return str(payload["user_feedback_message"]) ?? str(payload["feedback"]) ?? promptTextOf(payload);
}

export function rejectedToolOf(payload: Record<string, unknown>): string | null {
  const direct = str(payload["rejected_tool_name"]);
  if (direct) return direct;
  const extra = sub(payload, "extra");
  return extra ? str(extra["rejected_tool_name"]) : null;
}

/** Whitespace-collapsed, case-folded — so two ledgers' copies of one turn match. */
export function normalizeText(text: string | null): string {
  return (text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function isFirstTurn(payload: Record<string, unknown>): boolean {
  if (payload["is_first_turn"] === true) return true;
  const extra = sub(payload, "extra");
  return extra ? extra["is_first_turn"] === true : false;
}

function gradeOne(
  event: InterpreterEvent,
  promptTexts: Set<string>,
  missionText: string
): CorrectionVerdict {
  const payload = event.payload;
  const evidence: string[] = [];

  const rejected = rejectedToolOf(payload);
  if (rejected) evidence.push("rejected_tool_name");
  if (str(payload["rejected_tool_use_id"])) evidence.push("rejected_tool_use_id");
  if (str(payload["user_feedback_message"])) evidence.push("user_feedback_message");
  if (str(payload["feedback"])) evidence.push("feedback");
  if (str(payload["rejection_timestamp"])) evidence.push("rejection_timestamp");

  let confidence: CorrectionConfidence;
  if (rejected) {
    confidence = "rejected-tool-recorded";
  } else if (
    evidence.includes("user_feedback_message") ||
    evidence.includes("feedback") ||
    evidence.includes("rejected_tool_use_id")
  ) {
    confidence = "distinct-feedback-field";
  } else {
    confidence = "ledger-filename-only";
    evidence.push(
      event.mapping_source === "file_stem"
        ? "ledger filename only (mapping_source=file_stem)"
        : `native event name "${event.native_event ?? "?"}" only`
    );
  }

  const text = normalizeText(correctionTextOf(payload));
  const disputed: CorrectionDispute[] = [];
  if (isFirstTurn(payload)) disputed.push("first-turn-of-session");
  if (text.length > 0 && missionText.length > 0 && text === missionText) {
    disputed.push("is-the-mission");
  }
  if (text.length > 0 && promptTexts.has(text) && !disputed.includes("is-the-mission")) {
    disputed.push("duplicate-of-prompt");
  }

  const contradicted = disputed.some((d) => CONTRADICTIONS.includes(d));
  // A contradiction only wins against filename-only evidence. A record that
  // NAMES the tool the human rejected is a correction whatever else is true of
  // it — the measurement outranks the inference, never the other way round.
  const counted = !(contradicted && confidence === "ledger-filename-only");

  let reason: string;
  if (!counted) {
    reason = disputed.includes("is-the-mission")
      ? "Excluded: only the ledger's filename called this a correction, and the same text is this session's first prompt — a prompt is not a redirection of itself."
      : "Excluded: only the ledger's filename called this a correction, and the record says it is the session's first turn — there was nothing yet to redirect.";
  } else if (confidence === "rejected-tool-recorded") {
    reason = `Counted: the record names the rejected tool (${rejected}) and carries the human's words.`;
  } else if (confidence === "distinct-feedback-field") {
    reason = "Counted: a correction-only field carried the text, though no rejected tool was recorded.";
  } else {
    reason =
      disputed.length > 0
        ? "Counted but weak: only the ledger's filename claims this is a correction, and the same text also appears as a prompt."
        : "Counted but weak: only the ledger's filename claims this is a correction; nothing in the record does.";
  }

  return { seq: event.seq, confidence, evidence, disputed_by: disputed, counted, reason };
}

/**
 * Grade every `feedback.corrective` event against the prompts of the same
 * session.
 *
 * @param events       the whole session stream
 * @param promptTexts  the raw text of every captured prompt, in order; index 0
 *                     is the mission
 */
export function classifyCorrections(
  events: InterpreterEvent[],
  promptTexts: string[]
): CorrectionClassification {
  const normalizedPrompts = new Set(promptTexts.map((t) => normalizeText(t)).filter(Boolean));
  const mission = normalizeText(promptTexts[0] ?? null);

  const verdicts: CorrectionVerdict[] = [];
  for (const event of events) {
    if (event.canonical_event !== "feedback.corrective") continue;
    verdicts.push(gradeOne(event, normalizedPrompts, mission));
  }

  const byConfidence: Record<CorrectionConfidence, number> = {
    "rejected-tool-recorded": 0,
    "distinct-feedback-field": 0,
    "ledger-filename-only": 0
  };
  let counted = 0;
  let floor: CorrectionConfidence | null = null;
  for (const verdict of verdicts) {
    byConfidence[verdict.confidence] += 1;
    if (!verdict.counted) continue;
    counted += 1;
    if (floor === null || CONFIDENCE_RANK[verdict.confidence] < CONFIDENCE_RANK[floor]) {
      floor = verdict.confidence;
    }
  }
  const disputed = verdicts.length - counted;

  return {
    verdicts,
    counted,
    disputed,
    by_confidence: byConfidence,
    floor,
    note: buildNote(counted, disputed, byConfidence, floor)
  };
}

function buildNote(
  counted: number,
  disputed: number,
  byConfidence: Record<CorrectionConfidence, number>,
  floor: CorrectionConfidence | null
): string {
  if (counted === 0 && disputed === 0) {
    return "No record in this session was classified as a human correction.";
  }
  const parts: string[] = [];
  parts.push(
    `${counted} correction(s) counted${disputed > 0 ? `, ${disputed} excluded as contradictions` : ""}.`
  );
  const grades = (Object.entries(byConfidence) as [CorrectionConfidence, number][])
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k}×${n}`)
    .join(", ");
  if (grades) parts.push(`Evidence: ${grades}.`);
  if (floor === "ledger-filename-only") {
    parts.push(
      "The weakest counted item rests on a ledger FILENAME and nothing in the record — for hermes, measured host-wide, 0 of 705 such records name a rejected tool and 98% duplicate a prompt, so treat this as a CEILING on redirections, not a count of them."
    );
  } else if (floor === "distinct-feedback-field") {
    parts.push("The weakest counted item has correction text but no rejected tool.");
  } else if (floor === "rejected-tool-recorded") {
    parts.push("Every counted item names the tool the human rejected; this count is a measurement.");
  }
  if (disputed > 0) {
    parts.push(
      "Excluded records are kept in `corrections_disputed` with their reason — nothing was dropped silently."
    );
  }
  return parts.join(" ");
}

/**
 * Everything in the projection that is inferred rather than captured, named in
 * one place so a reader can see the whole confidence surface at once instead of
 * discovering it a field at a time.
 */
export function buildDerivations(input: {
  corrections: CorrectionClassification;
  plansProposed: number;
  creations: number;
  /** the session has a files-written index (kit 0.1.11). Since 0.5.0. */
  creationsFromIndex?: boolean;
  agentsInferred: boolean;
  ordering: string;
  missionFromUnorderedStream: boolean;
}): Derivation[] {
  const derived: Derivation[] = [
    {
      field: "corrections",
      basis:
        "graded per record; see classification.corrections.verdicts for the evidence behind each one",
      confidence:
        input.corrections.floor === "rejected-tool-recorded"
          ? "measured"
          : input.corrections.floor === null
            ? "measured"
            : "heuristic"
    },
    {
      field: "plans_proposed",
      basis:
        `${input.plansProposed} derived from tool.before on ExitPlanMode/exit_plan_mode/update_plan — no producer emits plan_or_pde.proposed`,
      confidence: "derived"
    },
    input.creationsFromIndex
      ? {
          field: "creations",
          basis:
            `${input.creations} path(s) from the session's files-written index, which lists each file any tool call created, changed or moved (Bash and MCP calls by scanning between the call's start and end), joined with write tools' inputs; a file another process wrote during a call is listed as that call's`,
          confidence: "derived"
        }
      : {
          field: "creations",
          basis:
            `${input.creations} path(s) from a completed tool.after whose tool is in this package's WRITE_TOOLS allowlist and whose input names a path; a write by a tool outside the list is not seen`,
          confidence: "heuristic"
        },
    {
      field: "state",
      basis: `deriveState over order-independent marks; event ordering is ${input.ordering}`,
      confidence: input.ordering === "producer-timestamps" ? "derived" : "heuristic"
    }
  ];
  if (input.missionFromUnorderedStream) {
    derived.push({
      field: "mission",
      basis:
        "the first prompt in read order, on a stream with no producer timestamps — 'first' is file-append order, not chronology",
      confidence: "heuristic"
    });
  } else {
    derived.push({
      field: "mission",
      basis: "the first prompt in a timestamped stream",
      confidence: "derived"
    });
  }
  if (input.agentsInferred) {
    derived.push({
      field: "agents",
      basis:
        "at least one file carries no _<agent>_ prefix; its agent is the directory's dominant prefix, else claude",
      confidence: "heuristic"
    });
  }
  return derived;
}
