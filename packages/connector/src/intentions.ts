/**
 * An intention as its own connector record: what people want carried out together, written as a
 * structural tension chart in the shared contract `@medicine-wheel/ontology-core/stc-contract`
 * (jgwill/medicine-wheel#199), so COAIA and the wheel read the same chart (jgwill/Miadi#1280).
 *
 * The record keeps the chart's records as COAIA writes them (entities and relations), checked with
 * `checkChartStore` before anything is kept, and read back with the contract's readers. The connector
 * adds only what the chart does not hold: the label, the steward, the state, and the one parent.
 *
 * Settled by Guillaume on 2026-12-13 (Episode 548, terminal-draft-and-mission-261212.md): an intention
 * has at most one live Mission. A declined Mission is ended, stays in the intention's history, and frees
 * it for a new Mission; one sent back for revision is the same Mission, still live. Provisional: the
 * states open and fulfilled, the steward being the person who records it, one parent per intention with
 * no cycle. Telescoping charts (stage 2) and the readiness evaluator (stage 3) are not here.
 *
 * The steward and the Mission are the contract's own since @medicine-wheel/ontology-core 0.32.0 (stc
 * contract version 2): the chart names its steward (`StewardRecord`), and when an intention is read its
 * Missions are put on its chart as `MissionRecord`s, the live one on `mission` and the ended ones on
 * `missionHistory`, then read back with the contract's readers. The ledger stays where Missions are decided.
 */
import {
  ENTITY_TYPES,
  RELATION_TYPES,
  actionStepName,
  chartEntityName,
  checkChartStore,
  currentRealityName,
  desiredOutcomeName,
  getChartEntity,
  getCurrentReality,
  getDesiredOutcome,
  getFlatActionSteps,
  isComplete,
  liveMissionOf as liveMissionOnChart,
  missionHistoryOf,
  stewardsOf,
  storeFromRecords,
  type MissionEnding,
  type MissionRecord,
  type StcRecord,
  type StewardRecord,
} from "@medicine-wheel/ontology-core/stc-contract";

import type { ConnectorRecord } from "./records.js";
import { submittedWithWriteTier } from "./mission-result.js";

export const INTENTION_STATES = ["open", "fulfilled"] as const;
export type IntentionState = (typeof INTENTION_STATES)[number];

/** What a Mission request may name: the one intention it carries out. */
export const INTENTION_ID = /^intention:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The kinds that are a Mission for an intention. */
export const MISSION_KINDS = ["run_request", "work_proposal"] as const;

export const PROVISIONAL = [
  "open and fulfilled are the only states",
  "the steward is the person who recorded the intention, and only the steward revises it",
  "an intention has at most one parent, and no intention is its own ancestor",
  "the steward marks an intention fulfilled by hand; a parent derived fulfilled from its children comes with telescoping charts (stage 2)",
] as const;

export interface IntentionContent {
  label: string;
  desired_outcome: string;
  current_reality: string;
  action_steps: string[];
  /**
   * The numbers (1 = first) of the action steps that are done, ascending. A done step is a completed
   * step on the chart (`completionStatus` true), so it reads back as done through the contract.
   * Versions written before connector 0.1.58 have none.
   */
  completed_steps?: number[];
  /** The parent intention's record id. */
  parent: string | null;
  state: IntentionState;
}

export interface IntentionBody extends IntentionContent {
  steward: { person_id: string; name: string };
  /** The chart's id in the contract: its records are named from it. */
  chart_id: string;
  /** The chart, as entity and relation records of the stc contract. */
  chart: StcRecord[];
  provisional: readonly string[];
  /** Why this version was written, when a revision gave a reason. */
  revision_reason?: string;
}

/** The intention's steward as the contract names a chart's steward. */
export const stewardRecordOf = (s: IntentionBody["steward"]): StewardRecord => ({ personId: s.person_id, name: s.name });

/** The chart id an intention's record id gives. Stable across revisions. */
export const chartIdOf = (intentionId: string) => `intention_${intentionId.slice("intention:".length).replace(/-/g, "")}`;

/**
 * Write the intention as chart records. A parent becomes the chart's `parentChart`, one level below it,
 * the contract's own way of nesting charts; a fulfilled intention is a chart whose `completionStatus` is true.
 */
export function chartRecords(
  intentionId: string,
  c: IntentionContent,
  at: string,
  parentLevel: number | null,
  createdAt: string = at,
  steward?: StewardRecord,
): StcRecord[] {
  const id = chartIdOf(intentionId);
  const chart = chartEntityName(id);
  const outcome = desiredOutcomeName(id);
  const reality = currentRealityName(id);
  const done = new Set(c.completed_steps ?? []);
  const steps = c.action_steps.map((text, i) => ({ name: actionStepName(id, i + 1), text, done: done.has(i + 1) }));
  return [
    {
      type: "entity",
      name: chart,
      entityType: ENTITY_TYPES.chart,
      observations: [c.label],
      metadata: {
        chartId: id,
        level: parentLevel === null ? 0 : parentLevel + 1,
        ...(c.parent ? { parentChart: chartIdOf(c.parent) } : {}),
        completionStatus: c.state === "fulfilled",
        createdAt,
        updatedAt: at,
        source: { system: "miadi-connector", record: intentionId },
        ...(steward ? { steward } : {}),
      },
    },
    { type: "entity", name: outcome, entityType: ENTITY_TYPES.desiredOutcome, observations: [c.desired_outcome], metadata: { chartId: id, createdAt, updatedAt: at } },
    { type: "entity", name: reality, entityType: ENTITY_TYPES.currentReality, observations: [c.current_reality], metadata: { chartId: id, createdAt, updatedAt: at } },
    ...steps.map((s) => ({
      type: "entity",
      name: s.name,
      entityType: ENTITY_TYPES.actionStep,
      observations: [s.text],
      metadata: { chartId: id, completionStatus: s.done, createdAt, updatedAt: at },
    })),
    { type: "relation", from: chart, to: outcome, relationType: RELATION_TYPES.contains },
    { type: "relation", from: chart, to: reality, relationType: RELATION_TYPES.contains },
    { type: "relation", from: reality, to: outcome, relationType: RELATION_TYPES.createsTensionWith },
    ...steps.flatMap((s) => [
      { type: "relation", from: chart, to: s.name, relationType: RELATION_TYPES.contains },
      { type: "relation", from: s.name, to: outcome, relationType: RELATION_TYPES.advancesToward },
    ]),
  ];
}

/** The contract's check of a chart: empty when it conforms. */
export function chartProblems(chart: StcRecord[]): string[] {
  const check = checkChartStore(storeFromRecords(chart));
  if (check.conforms && check.charts === 1) return [];
  return check.problems.length ? check.problems : [`expected one conforming chart, found ${check.charts} (${check.skipped} records skipped)`];
}

/** Read an intention's chart back through the contract's readers, never through the connector's own fields. */
export function readChart(body: IntentionBody) {
  const store = storeFromRecords(body.chart);
  const id = body.chart_id;
  const chart = getChartEntity(store, id);
  return {
    label: chart?.observations?.[0] ?? null,
    desired_outcome: getDesiredOutcome(store, id)?.observations?.[0] ?? null,
    current_reality: getCurrentReality(store, id)?.observations?.[0] ?? null,
    action_steps: getFlatActionSteps(store, id).map((s) => ({ name: s.name, text: s.observations?.[0] ?? "", done: isComplete(s) })),
    parent_chart: (chart?.metadata?.parentChart as string | undefined) ?? null,
    level: (chart?.metadata?.level as number | undefined) ?? 0,
    fulfilled: isComplete(chart),
  };
}

export const isIntention = (r: ConnectorRecord | undefined): r is ConnectorRecord & { body: IntentionBody } =>
  Boolean(r && r.kind === "intention" && !r.supersedes);

/** The parent chain from an intention upward, nearest first. Stops at a missing record. */
export function ancestorsOf(id: string, intentions: Map<string, ConnectorRecord & { body: IntentionBody }>): string[] {
  const chain: string[] = [];
  let at = intentions.get(id)?.body.parent ?? null;
  while (at && !chain.includes(at)) {
    chain.push(at);
    at = intentions.get(at)?.body.parent ?? null;
  }
  return chain;
}

/**
 * Why `parent` cannot be the parent of `id`, or null when it can: it must be another intention that
 * exists, and `id` must not be among its ancestors (the chain would close).
 */
export function parentRefusal(id: string, parent: string, intentions: Map<string, ConnectorRecord & { body: IntentionBody }>): string | null {
  if (parent === id) return `${id} cannot be its own parent.`;
  if (!intentions.has(parent)) return `${parent} is not an intention this connector holds.`;
  const chain = [parent, ...ancestorsOf(parent, intentions)];
  if (chain.includes(id)) return `${parent} descends from ${id} (${[...chain.slice(0, chain.indexOf(id) + 1)].reverse().join(" → ")} → ${parent}), so it cannot be its parent: intentions form no cycle.`;
  return null;
}

/** The fields of an intention that differ between two versions. */
export function changedFields(before: IntentionContent, after: IntentionContent): string[] {
  const keys: (keyof IntentionContent)[] = ["label", "desired_outcome", "current_reality", "action_steps", "completed_steps", "parent", "state"];
  const value = (c: IntentionContent, k: keyof IntentionContent) => (k === "completed_steps" ? (c.completed_steps ?? []) : c[k]);
  return keys.filter((k) => JSON.stringify(value(before, k)) !== JSON.stringify(value(after, k)));
}

export const contentOf = (b: IntentionBody): IntentionContent => ({
  label: b.label,
  desired_outcome: b.desired_outcome,
  current_reality: b.current_reality,
  action_steps: b.action_steps,
  completed_steps: b.completed_steps ?? [],
  parent: b.parent,
  state: b.state,
});

/**
 * The done steps of a revised list when the steward does not name them: a step stays done when its text
 * is unchanged, wherever it now stands. A step whose words changed is a new step and starts not done.
 */
export function carriedCompletedSteps(before: IntentionContent, nextSteps: string[]): number[] {
  const doneTexts = new Set((before.completed_steps ?? []).map((n) => before.action_steps[n - 1]).filter((t): t is string => typeof t === "string"));
  return nextSteps.flatMap((text, i) => (doneTexts.has(text) ? [i + 1] : []));
}

/** Why a list of done step numbers cannot stand against the steps, or null when it can. */
export function completedStepsRefusal(steps: number[], count: number): string | null {
  const outside = steps.filter((n) => n < 1 || n > count);
  if (outside.length) return `Step ${outside.join(", ")} is not one of this intention's ${count} action steps (1 = first).`;
  return null;
}

/** Every version of an intention, oldest first, from the raw ledger: who wrote it, when, and what changed. */
export function revisionsOf(id: string, raw: ConnectorRecord[]) {
  const versions = raw.filter((r) => r.kind === "intention" && (r.id === id || r.supersedes === id));
  return versions.map((r, i) => {
    const body = r.body as unknown as IntentionBody;
    const previous = i > 0 ? (versions[i - 1].body as unknown as IntentionBody) : null;
    return {
      version: i + 1,
      record: r.id,
      at: r.created_at,
      by: { person_id: r.actor.person_id, name: r.actor.name },
      changed: previous ? changedFields(contentOf(previous), contentOf(body)) : ["recorded"],
      ...(typeof body.revision_reason === "string" && i > 0 ? { reason: body.revision_reason } : {}),
    };
  });
}

/** The endings of a final report that close a Mission, as mission_status reads them. */
const CLOSING_ENDINGS = new Set(["exit", "complete_then_exit"]);

/**
 * How a Mission ended, or undefined while it is live. Declined is final and ends that Mission; sent back for
 * revision is not an ending, it returns the same Mission to draft. A Mission closes with its final report: an
 * approved session ending that names it, submitted at the write tier (Guillaume, 2026-12-13).
 */
export function missionEnd(m: ConnectorRecord, folded: ConnectorRecord[]): { ended: MissionEnding; by: string; at?: string; note?: string } | undefined {
  const decidedAt = (r: ConnectorRecord) => (r.completion_receipt as { decided_at?: string } | undefined)?.decided_at;
  // Done outside its request: the person who decided it closed the Mission, and nothing ran (jgwill/Miadi#1344).
  const doneElsewhere = m.approval_state === "declined" && (m.completion_receipt as { decision?: string } | undefined)?.decision === "done_elsewhere";
  if (doneElsewhere) {
    const where = (m.completion_receipt as { instructions?: string } | undefined)?.instructions?.trim();
    return { ended: "closed", by: m.id, ...(decidedAt(m) ? { at: decidedAt(m) } : {}), ...(where ? { note: `Done outside this request: ${where}` } : {}) };
  }
  if (m.approval_state === "declined") return { ended: "declined", by: m.id, ...(decidedAt(m) ? { at: decidedAt(m) } : {}) };
  const report = folded.find(
    (r) =>
      r.kind === "session_completion_proposal" &&
      r.approval_state === "approved" &&
      (r.body as Record<string, unknown>).mission === m.id &&
      CLOSING_ENDINGS.has(String((r.body as Record<string, unknown>).ending ?? "")) &&
      submittedWithWriteTier(r),
  );
  return report ? { ended: "closed", by: report.id, at: decidedAt(report) ?? report.created_at } : undefined;
}

/** The session a Mission was delivered to, as the factory runner's receipt names it. */
export type MissionSession = (missionId: string) => { sessionId: string; tmux?: string } | undefined;

/**
 * A Mission as the contract's MissionRecord: the record that asked for it, who asked, the run it came
 * from (a run request is its own run), the session doing it, and how it ended.
 */
export function missionRecordOf(m: ConnectorRecord, folded: ConnectorRecord[], sessionOf?: MissionSession): MissionRecord {
  const end = missionEnd(m, folded);
  const reported = end?.ended === "closed" ? (folded.find((r) => r.id === end.by)?.body as Record<string, unknown> | undefined)?.session_id : undefined;
  const session = sessionOf?.(m.id) ?? (typeof reported === "string" && reported ? { sessionId: reported } : undefined);
  return {
    missionId: m.id,
    startedAt: m.created_at,
    startedBy: m.actor.person_id,
    ...(m.kind === "run_request" ? { run: m.id } : {}),
    ...(session ? { session } : {}),
    ...(end ? { ending: end.ended, endedBy: end.by, ...(end.at ? { endedAt: end.at } : {}), ...(end.note ? { endNote: end.note } : {}) } : {}),
  };
}

/**
 * An intention's chart with its steward and Missions on the chart entity, as the contract holds them: the
 * live Mission on `mission`, the ended ones oldest first on `missionHistory`. Built when the intention is
 * read; the stored chart is not changed.
 */
export function chartWithMissions(body: IntentionBody, missions: MissionRecord[]): StcRecord[] {
  const name = chartEntityName(body.chart_id);
  const ended = missions.filter((m) => m.ending).sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const live = missions.find((m) => !m.ending);
  return body.chart.map((r) => {
    if (r.name !== name) return r;
    const metadata = (r.metadata ?? {}) as Record<string, unknown>;
    return {
      ...r,
      metadata: {
        ...metadata,
        steward: metadata.steward ?? stewardRecordOf(body.steward),
        ...(live ? { mission: live } : {}),
        ...(ended.length ? { missionHistory: ended } : {}),
      },
    };
  });
}

/** The steward and Missions of an intention's chart, read through the contract's readers. */
export function readStewardship(chart: StcRecord[], chartId: string) {
  const entity = getChartEntity(storeFromRecords(chart), chartId);
  return { steward: stewardsOf(entity).steward ?? null, mission: liveMissionOnChart(entity) ?? null, mission_history: missionHistoryOf(entity) };
}

/** Every Mission that named an intention, newest first: the live one and those that ended stay its history. */
export function missionsOf(id: string, folded: ConnectorRecord[]): ConnectorRecord[] {
  return folded
    .filter((r) => (MISSION_KINDS as readonly string[]).includes(r.kind) && !r.supersedes && r.body.intention_id === id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** The one live Mission of an intention, if any. An intention has at most one live Mission. */
export function liveMissionOf(id: string, folded: ConnectorRecord[]): ConnectorRecord | undefined {
  return missionsOf(id, folded).find((m) => !missionEnd(m, folded));
}

/** The Mission an intention resolves to: its live one, else the latest that ended. */
export function missionOf(id: string, folded: ConnectorRecord[]): ConnectorRecord | undefined {
  return liveMissionOf(id, folded) ?? missionsOf(id, folded)[0];
}
