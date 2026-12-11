/**
 * Delivering a report on the inquiry shelf to the people who should read it (jgwill/Miadi#1237).
 *
 * The owner names an audience explicitly: talking circles and people, by id. The connector asks
 * Miadi's own share door (app/api/research/reports/{folder}/shares, jgwill/Miadi#1005) as that
 * owner, with their person token, so the app, the API and the connector apply one rule and keep one
 * record: the folder's .weave.yaml, committed and pushed in the shelf's repository. The door checks
 * the owner, the target (a circle that exists and that the owner sits in, a person who exists and is
 * active) and tells a person by email. Nothing is stored here.
 *
 * Which circles an episode's audience admits is not decided. An episode, a ceremony or a session
 * named as an audience is refused before anything changes, and the answer names what to give
 * instead: the circle (an episode's Root Circle, by its id) or the people.
 *
 * Each answer keeps its states apart: what was asked (audience), what each share did (deliveries,
 * with the shelf commit's state and the notice), what Miadi's door reads back after the change
 * (read_back), and that a participant's own read is the only verification of their access.
 */
import { join } from "node:path";
import { activeShares, readArtefactWeave, type ArtefactShare } from "@miadi/inquiry-weave";
import { MiadiError, type MiadiClient } from "./miadi.js";

/** How many circles and people one call may name. */
export const MAX_AUDIENCE = 20;

export type AudienceTarget = { circle: string } | { person_id: string };

export class AudienceRefusal extends Error {
  constructor(
    readonly code: "invalid_input" | "held" | "not_found" | "forbidden" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}

/** The audience an owner names: circle ids and person ids. */
export interface AudienceInput {
  circles?: string[];
  people?: string[];
}

const EPISODE = /^(?:miadi-chronicle:|chronicle:|episode[-_ :]?\d|ep[-_ ]?\d|\d+$)/i;
const NOT_AN_AUDIENCE = /^(?:miadi-ceremony:|ceremony:|session:|miadi-review:|miadi-screenwalk:|inquiry-artefact:|research_artifact:)/i;

const HELD_EPISODE =
  "Which circles an episode's audience admits is not decided yet (held on jgwill/Miadi#1237), so an episode is not taken as an audience. Name the circle instead, by its id (an episode's Root Circle is listed by list_circles and get_circle), or the people.";

function checkOne(raw: string, kind: "circle" | "person"): string {
  const value = raw.trim();
  if (!value) throw new AudienceRefusal("invalid_input", `An empty ${kind} id.`);
  if (EPISODE.test(value)) throw new AudienceRefusal("held", `${value}: ${HELD_EPISODE}`);
  if (NOT_AN_AUDIENCE.test(value)) {
    throw new AudienceRefusal("invalid_input", `${value} is not a reader. A seat in a ceremony, a session or a record grants no access to a report (jgwill/Miadi#1236); name the circle or the person.`);
  }
  if (value.length > 200 || /\s/.test(value)) throw new AudienceRefusal("invalid_input", `${value.slice(0, 80)} is not a ${kind} id.`);
  return value;
}

/** The targets an audience names, checked before anything changes. Refuses an episode as held. */
export function parseAudience(input: AudienceInput | undefined): AudienceTarget[] {
  const circles = (input?.circles ?? []).map((c) => checkOne(c.replace(/^\s*miadi-circle:(\/\/)?/, ""), "circle"));
  const people = (input?.people ?? []).map((p) => checkOne(p, "person"));
  const targets: AudienceTarget[] = [...new Set(circles)].map((circle) => ({ circle }));
  targets.push(...[...new Set(people)].map((person_id) => ({ person_id })));
  if (targets.length > MAX_AUDIENCE) throw new AudienceRefusal("invalid_input", `Name at most ${MAX_AUDIENCE} circles and people in one call.`);
  return targets;
}

/** One share as Miadi's door answered it. */
export interface Delivery {
  target: AudienceTarget & { name?: string };
  /** shared, already_shared (nothing changed), withdrawn, not_shared (nothing to withdraw), refused by the door, or failed. */
  status: "shared" | "already_shared" | "withdrawn" | "not_shared" | "refused" | "failed";
  /** The shelf commit: landed (committed and pushed), owed (written, not yet pushed), skipped (nothing changed). */
  persisted?: { state: string; observed?: string };
  /** How the people it reaches were told: an email to a person, the circle's page for a circle. */
  notice?: unknown;
  /** The episode served by this circle, resolved by the share door. */
  episode?: { path: string };
  error?: { code: string; message: string; http_status: number };
}

const pathOf = (artefact: string) => `/api/research/reports/${encodeURIComponent(artefact)}/shares`;
const sameTarget = (s: { circle?: string; person_id?: string }, t: AudienceTarget) => ("circle" in t ? s.circle === t.circle : s.person_id === t.person_id);

function refusalOf(error: unknown, artefact: string): AudienceRefusal {
  if (error instanceof MiadiError) {
    const body = (error.body ?? {}) as { error?: string; message?: string };
    if (error.status === 404) return new AudienceRefusal("not_found", `Miadi's share door does not find ${artefact} as yours to share: no such folder, or it is not readable by you.`);
    if (error.status === 403) return new AudienceRefusal("forbidden", body.message ?? "Only the folder's owner shares it.");
    if (error.status === 401) return new AudienceRefusal("forbidden", "Miadi did not recognise your sign-in for sharing.");
    return new AudienceRefusal("unavailable", `Miadi's share door answered ${error.status || "nothing"} (${body.message ?? body.error ?? "unreachable"}); nothing is known to have changed.`);
  }
  return new AudienceRefusal("unavailable", error instanceof Error ? error.message : String(error));
}

/** Whom a folder is shared with, through Miadi's door as its owner: the door's own owner check. */
export async function sharesOf(miadi: MiadiClient, token: string, artefact: string): Promise<ArtefactShare[]> {
  try {
    const b = await miadi.get<{ shares?: ArtefactShare[] }>(token, pathOf(artefact));
    return b?.shares ?? [];
  } catch (error) {
    throw refusalOf(error, artefact);
  }
}

/** Share with, or withdraw from, each target in turn through Miadi's door. One target's refusal does not stop the next. */
export async function deliver(miadi: MiadiClient, token: string, artefact: string, targets: AudienceTarget[], withdraw = false): Promise<Delivery[]> {
  const out: Delivery[] = [];
  for (const target of targets) {
    try {
      const r: any = withdraw
        ? await miadi.request(token, "DELETE", `${pathOf(artefact)}?${"circle" in target ? `circle_id=${encodeURIComponent(target.circle)}` : `person_id=${encodeURIComponent(target.person_id)}`}`)
        : await miadi.post(token, pathOf(artefact), "circle" in target ? { circle_id: target.circle } : { person_id: target.person_id });
      const name = r?.share?.name;
      out.push({
        target: { ...target, ...(name ? { name } : {}) },
        status: r?.status,
        persisted: { state: r?.shelf?.state ?? "unknown", ...(r?.shelf?.observed ? { observed: r.shelf.observed } : {}) },
        ...(r?.notice ? { notice: r.notice } : {}),
        ...(r?.episode?.path ? { episode: { path: r.episode.path } } : {}),
      });
    } catch (error) {
      const body = (error instanceof MiadiError ? error.body : undefined) as { status?: string; error?: string; message?: string; shelf?: { state?: string; observed?: string } } | undefined;
      if (withdraw && error instanceof MiadiError && error.status === 404 && body?.status === "not_shared") {
        out.push({ target, status: "not_shared", persisted: { state: body.shelf?.state ?? "skipped", ...(body.shelf?.observed ? { observed: body.shelf.observed } : {}) } });
        continue;
      }
      const status = error instanceof MiadiError ? error.status : 0;
      out.push({
        target,
        status: status >= 400 && status < 500 ? "refused" : "failed",
        error: { code: body?.error ?? (status ? "http_" + status : "unavailable"), message: body?.message ?? (error instanceof Error ? error.message : String(error)), http_status: status },
      });
    }
  }
  return out;
}

/** The report a delivery is about, as its weave says it was saved: the canonical reference and its bytes. */
export async function reportOf(inquiryRoot: string, artefact: string) {
  const weave = await readArtefactWeave(join(inquiryRoot, artefact)).catch(() => undefined);
  return {
    ref: `inquiry-artefact:${artefact}`,
    artefact,
    ...(weave?.issue ? { issue: weave.issue } : {}),
    ...(weave?.issue_url ? { issue_url: weave.issue_url } : {}),
    ...(weave?.source ? { file: weave.source.file, sha256: weave.source.sha256, bytes: weave.source.bytes } : {}),
  };
}

/**
 * What one delivery call comes to. `delivered` (or `withdrawn`): every target is as asked in what
 * Miadi's door reads back, committed and pushed. `partial`: some are not, or a commit is still owed.
 * `not_delivered`: none is. `saved_only`: no audience was named.
 * A participant's access is not verified here: the connector cannot read as them.
 */
export function outcome(targets: AudienceTarget[], deliveries: Delivery[], after: ArtefactShare[] | { error: string }, withdraw = false) {
  const active = Array.isArray(after) ? activeShares({ shares: after }) : undefined;
  const read_back = targets.map((t) => ({
    target: t,
    ...(active ? { share_active: active.some((s) => sameTarget(s, t)) } : { share_active: "unknown" as const }),
  }));
  const wanted = (r: (typeof read_back)[number]) => (withdraw ? r.share_active === false : r.share_active === true);
  const ok = (d: Delivery) => !["refused", "failed"].includes(d.status) && (d.persisted?.state === "landed" || d.persisted?.state === "skipped");
  const good = deliveries.filter((d, i) => ok(d) && wanted(read_back[i]!)).length;
  const state = !targets.length ? "saved_only" : good === targets.length ? (withdraw ? "withdrawn" : "delivered") : good === 0 && deliveries.every((d) => d.status === "refused" || d.status === "failed") ? "not_delivered" : "partial";
  return {
    state,
    read_back: Array.isArray(after) ? read_back : { error: after.error, targets: read_back },
    participant_access:
      "not verified by this call: each reader verifies it with their own identity (read_research_artifact or list_research_artifacts scope shared, or /research in Miadi). A circle share reaches its members for as long as they sit in the circle.",
  };
}
