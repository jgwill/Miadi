/**
 * The report a drafted mission gets against the mission standard (jgwill/Miadi#939).
 *
 * It lists aspects to revise, each with why, the question to settle and who can
 * settle it. It carries no overall verdict: in Episode 564's test a reviewer said
 * `revise` on ten missions of ten, so a verdict says nothing. It advises and
 * blocks nothing, a person decides whatever it says, and a failure here never
 * refuses a request.
 *
 * What leaves the host: the mission's text and its delivery field, with ids,
 * paths, hashes, URLs and repository names removed, to Jev when the connector
 * holds a key. The tests that set the bars read text in the same form. Reports
 * are kept beside the ledger, one line per record and version, so a person's
 * decision on a version can be read against the aspects open on it.
 */
import { join } from "node:path";

import { jevConfigOf, type JevConfig } from "./providers.js";
import { jevAdapter, type JevAdapter } from "./model-preflight.js";
import { MODEL_ASPECT, standardSource, type MissionStandard, type SettledBy, type StandardAspect, type StandardSource } from "./mission-standard.js";
import { JEV_WITHIN_CLAUDE } from "./claude-models.js";
import type { ConnectorRecord } from "./records.js";
import { versionOf } from "./revisions.js";
import { Ledger } from "./store.js";

/** Two rounds of report and revision, then the open aspects go on the card (D4). */
export const MAX_ROUNDS = 2;
const RUNNING_WINDOW_MS = 48 * 3600 * 1000;
const JEV_TIMEOUT_MS = 8000;
const ISSUE_REF = /^[\w.-]+\/[\w.-]+#\d+$/;
const EPISODE_REF = /^miadi-chronicle:/;

export interface Finding {
  aspect: string;
  name: string;
  /** "code", or "jev 0.17" with the number that raised it. */
  checked_by: string;
  /** The words in the mission this is about. Jev picks the sentence for a finding it raised. */
  span?: string;
  /** A fact the check found, such as the mission running on the same issue. */
  note?: string;
  why: string;
  ask: string;
  /** What the drafting agent does with the answer. Not shown to the person deciding. */
  fix?: string;
  settled_by: SettledBy;
}

/** What a requester may read of another person's mission: as list_records shows it. A session names a seat, and it stays out (jgwill/Miadi#922 R2). */
export interface RunningMission {
  id: string;
  intention?: string;
  primary_issue?: string;
  approved_at?: string;
}

export interface DraftReview {
  /** The ledger's key: one report per record and version. */
  id: string;
  record_id: string;
  version: number;
  at: string;
  standard: { name: string; version: number; source: MissionStandard["source"]; note?: string };
  needs_revision: Finding[];
  /** What this report did not judge. A short list of findings is not a clean bill. */
  not_checked: { aspect: string; name: string; reason: string; in_part?: string }[];
  running_missions: RunningMission[];
  preferences: string[];
  round: number;
  jev: { state: "ran" | "unconfigured" | "unavailable"; model?: string; uncalibrated?: true; paid_input_tokens?: number; message?: string };
  next_action: string;
}

/** Ids, paths, hashes, URLs and repository names out of what goes to Jev. */
export function redactForJev(text: string): string {
  return String(text ?? "")
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/\b(run_request|work_proposal|review_operation_request|session_steer_request|research_artifact|inquiry|observation|source_intent|session):[0-9a-f-]{6,}/gi, "[id]")
    .replace(/\bmiadi-[a-z]+:\/*[\w./:-]+/gi, "[id]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]")
    .replace(/\b[0-9a-f]{12,64}\b/gi, "[hash]")
    .replace(/\b[\w.-]+\/[\w.-]+#\d+\b/g, "[issue]")
    .replace(/#\d+\b/g, "[issue]")
    .replace(/(?:^|(?<=[\s`"'(]))(?:\/|~\/|\.\/)[\w@.+-]+(?:\/[\w@.+-]*)*/g, "[path]")
    .replace(/\b(?!and\/or\b)[\w.-]+\/[\w.-]+(?:\/[\w./-]*)?/g, "[path]")
    .replace(/%\d+\b/g, "[pane]");
}

/** A delivery code can vouch for, with no model: an address, an issue, a uuid or a path of more than one folder. "Or" means a choice, which code cannot judge. */
export function namesExactPlace(delivery: string): boolean {
  if (/\bor\b/i.test(delivery)) return false;
  return (
    /\bmiadi-[a-z]+:/.test(delivery) ||
    /(^|\s)[\w.-]+\/[\w.-]+#\d+\b/.test(delivery) ||
    /#\d+\b/.test(delivery) ||
    /\bepisode\s+\d+/i.test(delivery) ||
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i.test(delivery) ||
    /(^|\s)(\/|~\/|\.\/)[\w@.+-]+/.test(delivery) ||
    /[\w@.+-]+\/[\w@.+-]+\/[\w@.+-]/.test(delivery)
  );
}

const issuesOf = (r: Pick<ConnectorRecord, "refs" | "body">): string[] => {
  const primary = (r.body as { primary_issue?: string }).primary_issue;
  return [...new Set([...(primary ? [primary] : []), ...(r.refs ?? []).filter((x) => ISSUE_REF.test(x))])];
};

/** Runs and proposals a person approved in the last 48 hours that have not finished. */
export function runningMissions(records: ConnectorRecord[], selfId: string, now = Date.now()): (RunningMission & { issues: string[] })[] {
  const out: (RunningMission & { issues: string[] })[] = [];
  for (const r of records) {
    if (r.id === selfId || (r.kind !== "run_request" && r.kind !== "work_proposal")) continue;
    if (r.approval_state !== "approved" || r.state === "completed" || r.state === "blocked") continue;
    // A mission carrying a private reading is read only by its owner and operators, and a report is read by others.
    if ((r.body as { reading?: unknown }).reading) continue;
    const decidedAt = (r.completion_receipt as { decided_at?: string } | undefined)?.decided_at;
    if (!decidedAt || now - Date.parse(decidedAt) > RUNNING_WINDOW_MS) continue;
    const body = r.body as { primary_issue?: string; title?: string };
    out.push({
      id: r.id,
      ...(r.intention || body.title ? { intention: (r.intention ?? body.title)!.slice(0, 240) } : {}),
      ...(body.primary_issue ? { primary_issue: body.primary_issue } : {}),
      approved_at: decidedAt,
      issues: issuesOf(r),
    });
  }
  return out;
}

const finding = (a: StandardAspect, checked_by: string, span?: string): Finding => ({
  aspect: a.code,
  name: a.name,
  checked_by,
  ...(span ? { span: span.slice(0, 300) } : {}),
  why: a.why,
  ask: a.ask,
  ...(a.fix ? { fix: a.fix } : {}),
  settled_by: a.settled_by,
});

/** The mission cut into sentences to choose among: Jev picks, it does not write (Episode 564, read gate F3). */
export function sentencesOf(text: string, limit = 40): string[] {
  return text
    .split(/\n+|(?<=[.!?;])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20)
    .slice(0, limit);
}

/** Words that set a model or a floor for one: a model's name, a reasoning or review tier, the strongest model (jgwill/Miadi#1028). */
const FLOOR_WORDS = /\b(opus|fable|sonnet|haiku)\b|\b(?:high|higher|highest|strong|stronger|strongest|top)[- ](?:reasoning|judg(?:e)?ment|capability|model|tier)\b|\b(?:model|review|reasoning)[- ](?:floor|tier)\b|\bmost capable\b/i;

const PLAIN_FLOOR = /\b(opus|fable|sonnet|haiku|floor|tier)\b|\bmost capable\b/i;

/** The S7 finding for a mission whose model Jev chooses: a missing task_type, and a floor in the words with no model_floor. */
export function modelFinding(record: ConnectorRecord, text: string, aspect: StandardAspect): Finding | null {
  const b = record.body as Record<string, unknown>;
  if (b.model_routing !== JEV_WITHIN_CLAUDE || (typeof b.model === "string" && b.model)) return null;
  const notes: string[] = [];
  if (typeof b.task_type !== "string") notes.push("No task_type: the model is chosen as for an implementation task at normal criticality, which the fit notes give to Sonnet.");
  // The sentence that sets the floor most plainly (a model's name, a floor, a tier) is the one shown.
  const sentences = typeof b.model_floor === "string" ? [] : sentencesOf(text, 200).filter((s) => FLOOR_WORDS.test(s));
  const said = typeof b.model_floor === "string" ? null : (sentences.find((s) => PLAIN_FLOOR.test(s)) ?? sentences[0] ?? text.match(FLOOR_WORDS)?.[0] ?? null);
  if (said) notes.push("The mission's words set a model or a floor, and no model_floor carries it to the choice: Jev never reads the words.");
  if (!notes.length) return null;
  return { ...finding(aspect, "code", said ?? undefined), note: notes.join(" ") };
}

const missionText = (r: ConnectorRecord): string => {
  const b = r.body as { task?: string; desired_outcome?: string; title?: string };
  return b.task ?? [b.title, b.desired_outcome].filter(Boolean).join("\n\n");
};

function nextAction(r: ConnectorRecord, version: number, needs: Finding[]): string {
  const ours = needs.filter((f) => f.settled_by !== "person");
  if (version > MAX_ROUNDS) return `This mission has had ${MAX_ROUNDS} rounds of review. Call show_decisions: what is still open goes on the person's card. Revise again only if the person asks.`;
  if (ours.length) return `For each ask: answer it from your conversation with the person, or put it to them, and do what its fix says. Then call revise_pending_request with request_id ${r.id} and expected_version ${version}, and show_decisions. If the person wants it as it stands, call show_decisions: what is open goes on their card.`;
  if (needs.length) return "Call show_decisions: only the person can answer what is open, and it goes on their card.";
  return "Nothing was flagged on the aspects checked. That is not a verdict: not_checked lists what this report did not judge. Call show_decisions.";
}

export interface ReviewInput {
  record: ConnectorRecord;
  records: ConnectorRecord[];
  standard: MissionStandard;
  adapter?: JevAdapter;
  now?: number;
}

/** One report for one version of one mission. Jev's failure leaves the code's findings and names what went unchecked. */
export async function reviewDraft({ record, records, standard, adapter, now = Date.now() }: ReviewInput): Promise<DraftReview> {
  const version = versionOf(record);
  const body = record.body as { delivery?: string; person_words?: string };
  const delivery = typeof body.delivery === "string" ? body.delivery.trim() : "";
  const personWords = typeof body.person_words === "string" ? body.person_words.trim() : "";
  const text = missionText(record);
  // S7 is checked in code; the built-in words stand until the prompt store's standard has its own (jgwill/Miadi#1028).
  const aspects = standard.aspects.some((a) => a.code === MODEL_ASPECT.code) ? standard.aspects : [...standard.aspects, MODEL_ASPECT];
  const aspect = (code: string) => aspects.find((a) => a.code === code);
  const handledInCode = new Set(["S1", "S3", "S6", "S7"]);

  // What goes to Jev: the delivery on its own when code cannot vouch for it, the mission for everything else.
  const s1 = aspect("S1");
  const askDelivery = Boolean(s1?.jev && delivery && !namesExactPlace(delivery));
  const onTask = aspects.filter((a) => a.jev && !handledInCode.has(a.code) && !(a.code === "S5" && personWords));
  const asks: Promise<Record<string, unknown>>[] = [];
  const paid: number[] = [];
  let jev: DraftReview["jev"] = adapter ? { state: "ran", model: standard.jev_model, uncalibrated: true } : { state: "unconfigured" };
  const decide = async (state: Record<string, unknown>, list: StandardAspect[]) => {
    const questions = Object.fromEntries(list.map((a) => [a.jev!.id, { type: "noul" as const, instructions: a.jev!.instructions, criteria: a.jev!.criteria }]));
    const answer = await adapter!.decide({ state, model: standard.jev_model, questions });
    const tokens = Number(answer.billing?.paid_input_tokens_used);
    if (Number.isFinite(tokens)) paid.push(tokens);
    return answer.answers;
  };
  if (adapter) {
    if (askDelivery) asks.push(decide({ delivery: redactForJev(delivery) }, [s1!]));
    if (onTask.length) asks.push(decide({ task: redactForJev(text) }, onTask));
  }
  const settled = await Promise.allSettled(asks);
  const answers: Record<string, unknown> = Object.assign({}, ...settled.map((s) => (s.status === "fulfilled" ? s.value : {})));
  const failed = settled.find((s) => s.status === "rejected") as PromiseRejectedResult | undefined;
  if (failed) jev = { state: "unavailable", message: failed.reason instanceof Error ? failed.reason.message : String(failed.reason) };
  if (paid.length) jev.paid_input_tokens = paid.reduce((a, b) => a + b, 0);

  const scoreOf = (id: string): number | null => {
    const v = (answers[id] as { noul?: unknown } | undefined)?.noul;
    return typeof v === "number" && v >= 0 && v <= 1 ? v : null;
  };
  const needs: Finding[] = [];
  const notChecked: DraftReview["not_checked"] = [];
  const running = runningMissions(records, record.id, now);

  for (const a of aspects) {
    if (a.code === "S7") {
      const f = modelFinding(record, text, a);
      if (f) needs.push(f);
    } else if (a.code === "S1") {
      if (!delivery) needs.push(finding(a, "code"));
      else if (askDelivery) {
        const p = scoreOf(a.jev!.id);
        if (p === null) notChecked.push({ aspect: a.code, name: a.name, reason: "Jev did not answer, and code cannot vouch for this delivery." });
        else if (p < a.jev!.bar) needs.push(finding(a, `jev ${p.toFixed(2)}`, delivery));
      }
    } else if (a.code === "S3") {
      const mine = issuesOf(record);
      const shared = running.filter((m) => m.issues.some((i) => mine.includes(i)) && !text.includes(m.id.split(":")[1]?.slice(0, 8) ?? m.id));
      if (shared.length) needs.push({ ...finding(a, "code"), note: `Running on the same issue: ${shared.map((m) => `${m.id.replace(/^([a-z_]+:[0-9a-f]{8}).*$/, "$1")}${m.intention ? ` (${m.intention.slice(0, 90)})` : ""}`).join(", ")}.` });
    } else if (a.code === "S6") {
      const refs = record.refs ?? [];
      const issues = refs.filter((x) => ISSUE_REF.test(x));
      const declared = Boolean((record.body as { primary_issue?: string }).primary_issue);
      if ((!issues.length && !declared && !refs.some((x) => EPISODE_REF.test(x))) || (issues.length > 1 && !declared)) needs.push(finding(a, "code"));
    } else if (a.jev) {
      if (a.code === "S5" && personWords) continue;
      const p = scoreOf(a.jev.id);
      if (p === null) notChecked.push({ aspect: a.code, name: a.name, reason: adapter ? "Jev did not answer." : "The connector holds no Jev key." });
      else if (a.jev.fires === "above" ? p >= a.jev.bar : p < a.jev.bar) needs.push(finding(a, `jev ${p.toFixed(2)}`));
    } else if (!a.not_checked) {
      notChecked.push({ aspect: a.code, name: a.name, reason: "This version of the connector runs no check for it." });
    }
    if (a.not_checked) notChecked.push({ aspect: a.code, name: a.name, reason: a.not_checked, ...(a.checked_in_part ? { in_part: a.checked_in_part } : {}) });
  }

  // For a finding Jev raised on the mission, the sentence it is about. A failure leaves the finding without one.
  const raised = needs.flatMap((f) => {
    const a = aspect(f.aspect);
    return a?.jev && !handledInCode.has(a.code) ? [{ f, a }] : [];
  });
  const sentences = adapter && raised.length ? sentencesOf(text) : [];
  if (sentences.length > 1) {
    const criteria = Object.fromEntries(sentences.map((s, i) => [`s${i + 1}`, redactForJev(s).slice(0, 300)]));
    const questions = Object.fromEntries(raised.map(({ a }) => [`${a.jev!.id}_where`, { type: "choice" as const, instructions: `Which sentence of \`task\` is the clearest case of this: ${a.jev!.criteria.true}`, criteria }]));
    try {
      const answer = await adapter!.decide({ state: { task: redactForJev(text) }, model: standard.jev_model, questions });
      const tokens = Number(answer.billing?.paid_input_tokens_used);
      if (Number.isFinite(tokens)) jev.paid_input_tokens = (jev.paid_input_tokens ?? 0) + tokens;
      for (const { f, a } of raised) {
        const pick = (answer.answers[`${a.jev!.id}_where`] as { choice?: unknown } | undefined)?.choice;
        const index = typeof pick === "string" && /^s\d+$/.test(pick) ? Number(pick.slice(1)) - 1 : -1;
        if (sentences[index]) f.span = sentences[index].slice(0, 300);
      }
    } catch {
      /* the finding stands without its sentence */
    }
  }

  return {
    id: reportId(record.id, version),
    record_id: record.id,
    version,
    at: new Date(now).toISOString(),
    standard: { name: standard.name, version: standard.version, source: standard.source, ...(standard.note ? { note: standard.note } : {}) },
    needs_revision: needs,
    not_checked: notChecked,
    running_missions: running.map(({ issues: _issues, ...m }) => m),
    preferences: standard.preferences[record.actor.person_id] ?? [],
    round: Math.min(version, MAX_ROUNDS + 1),
    jev,
    next_action: nextAction(record, version, needs),
  };
}

export const reportId = (recordId: string, version: number) => `${recordId}@${version}`;

export interface DraftReviewService {
  /** The stored report for this version, or a new one. Never throws. */
  review(record: ConnectorRecord, records: ConnectorRecord[]): Promise<DraftReview | { state: "unavailable"; message: string }>;
  /** The report already made for this version, with no call out. */
  stored(record: ConnectorRecord): DraftReview | undefined;
  standard(): Promise<MissionStandard>;
  jevConfigured: boolean;
}

export function draftReviewService(o: { stateDir: string; env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch; adapter?: JevAdapter; source?: StandardSource }): DraftReviewService {
  const env = o.env ?? process.env;
  const fetchImpl = o.fetchImpl ?? fetch;
  const reports = new Ledger<DraftReview>(join(o.stateDir, "draft-reviews.jsonl"));
  const source = o.source ?? standardSource(env, fetchImpl);
  const config: JevConfig | null = jevConfigOf(env);
  const adapter = o.adapter ?? (config ? jevAdapter(config, fetchImpl, JEV_TIMEOUT_MS) : undefined);
  const stored = (record: ConnectorRecord) => {
    const id = reportId(record.id, versionOf(record));
    return reports.all().find((r) => r.id === id);
  };
  return {
    stored,
    standard: () => source.get(),
    jevConfigured: Boolean(adapter),
    async review(record, records) {
      try {
        const prior = stored(record);
        if (prior) return prior;
        return reports.append(await reviewDraft({ record, records, standard: await source.get(), adapter }));
      } catch (error) {
        return { state: "unavailable", message: `The report could not be made (${error instanceof Error ? error.message : String(error)}). The request is recorded and awaits its decision as usual.` };
      }
    },
  };
}
