/**
 * The Screenwalk Registry, read through Miadi's registry door as the signed-in person
 * (GET /api/screenwalks/registrations and /api/screenwalks/registrations/<id>), and what relates a
 * registration to the Miadi Review of its video.
 *
 * Three owners, kept apart. The registry owns the registration: its names, its question sets and
 * their answers, its purpose lists, its relations. The connector supplies authorized access: every
 * call carries the person's own Miadi token, so the registry's rights decide what is read and what
 * is written. A review consumes a registered video as its source, under a separate decision.
 *
 * A screenwalk is named by its registry id. The episode that keeps its file is not part of its
 * identity and is never used to find it.
 *
 * A registration is not a review, and its answers are not a transcript: nothing here copies one
 * into the other.
 */
import { createHash } from "node:crypto";

import type { MiadiClient } from "./miadi.js";
import { MiadiError } from "./miadi.js";
import type { ConnectorRecord } from "./records.js";
import { reviewIdOf, videoIdOf } from "./reviews.js";

/** The registry's id rule: six to ten digits, then optional "-word" parts, lower case. */
const ID = /^[0-9]{6,10}(?:-[0-9a-z]+)*$/;
const ADDRESS = /^miadi-screenwalk:(?:\/\/)?(.+)$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const REVIEW_ADDRESS = /^(?:miadi-)?review:(?:\/\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/**
 * The name the connector's records already give a link from a source to the review made of it
 * (link_records, from the source to miadi-review:<uuid>). A registered screenwalk is such a source.
 */
export const REVIEW_SOURCE_RELATION = "review_created_from_source";
/** The registry's relation kind for an external record that points at the same work. */
export const REGISTRY_REVIEW_KIND = "correlates";

export const DEFAULT_REGISTRATION_BYTES = 100_000;
export const MAX_REGISTRATION_BYTES = 512 * 1024;
export const MIN_REGISTRATION_BYTES = 4_000;

export class ScreenwalkRefusal extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
  }
}

export interface ScreenwalkRef {
  id: string;
  /** miadi-screenwalk:<id> */
  reference: string;
  form: "id" | "address" | "page_url" | "record_url";
}

/** The origins a screenwalk URL may carry: this factory's public address and the address the connector calls. */
export function registryOrigins(config: { miadiUrl: string; miadiPublicUrl: string }): string[] {
  const out = new Set<string>();
  for (const url of [config.miadiPublicUrl, config.miadiUrl]) {
    try {
      out.add(new URL(url).origin);
    } catch {
      /* an unreadable address names no origin */
    }
  }
  return [...out];
}

const FORMS = "Give the registry id (2612021410), miadi-screenwalk:<id>, or the screenwalk's page URL on this factory's registry.";

function idOf(raw: string): string | null {
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const address = ADDRESS.exec(value.trim());
  const id = (address ? address[1]! : value).trim().toLowerCase();
  return ID.test(id) ? id : null;
}

/**
 * The screenwalk a reference names. A URL is only read for the id it carries, and only when it is on
 * one of the given origins: nothing is fetched from an address a caller supplies.
 */
export function screenwalkRefOf(input: string, origins: readonly string[]): ScreenwalkRef {
  const given = input.trim();
  const made = (id: string, form: ScreenwalkRef["form"]): ScreenwalkRef => ({ id, reference: `miadi-screenwalk:${id}`, form });
  if (/^https?:\/\//i.test(given)) {
    let url: URL;
    try {
      url = new URL(given);
    } catch {
      throw new ScreenwalkRefusal("invalid_ref", `That URL cannot be read. ${FORMS}`);
    }
    if (!origins.includes(url.origin)) {
      throw new ScreenwalkRefusal("invalid_ref", `That URL is not on this factory's screenwalk registry, so it was not opened. ${FORMS}`);
    }
    const page = /^\/screenwalks\/([^/]+)\/?$/.exec(url.pathname);
    const record = /^\/api\/screenwalks\/registrations\/([^/]+)\/?$/.exec(url.pathname);
    const id = idOf((page ?? record)?.[1] ?? "");
    if (!id) throw new ScreenwalkRefusal("invalid_ref", `That URL is on the registry but is not one screenwalk's page. ${FORMS}`);
    return made(id, page ? "page_url" : "record_url");
  }
  const address = ADDRESS.test(given);
  const id = idOf(given);
  if (!id) throw new ScreenwalkRefusal("invalid_ref", `"${given.slice(0, 80)}" names no screenwalk. ${FORMS}`);
  return made(id, address ? "address" : "id");
}

/** True when a reference a caller gave should be read as a screenwalk before anything else: its address, or a registry URL. */
export function looksLikeScreenwalk(input: string, origins: readonly string[]): boolean {
  const given = input.trim();
  if (ADDRESS.test(given)) return true;
  if (!/^https?:\/\//i.test(given)) return false;
  try {
    const url = new URL(given);
    return origins.includes(url.origin) && /^\/(?:api\/screenwalks\/registrations|screenwalks)\/[^/]+\/?$/.test(url.pathname) && !/^\/screenwalks\/(?:new|names)\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export type RegistryFailure = { state: "not_found" | "unauthorized" | "forbidden" | "unavailable" | "registry_error"; status: number; message: string };
export type RegistryRead = { state: "found"; registration: Record<string, any>; summary: Record<string, any> | null } | RegistryFailure;

const doorPath = (id: string) => `/api/screenwalks/registrations/${encodeURIComponent(id)}`;

/** What the registry's refusal means, in words that leak nothing the registry did not say. */
function failureOf(error: unknown, what: string): RegistryFailure {
  if (!(error instanceof MiadiError)) throw error;
  const s = error.status;
  if (s === 0 || s >= 500) return { state: "unavailable", status: s, message: `The screenwalk registry could not be reached${s ? ` (it answered ${s})` : ""}. Nothing is known about ${what} from this call.` };
  if (s === 401) return { state: "unauthorized", status: s, message: "The registry did not recognise your sign-in. Sign in to Miadi again." };
  if (s === 403) return { state: "forbidden", status: s, message: "Screenwalk registrations are read by their stewards and reviewers. Your sign-in holds neither right." };
  if (s === 404) return { state: "not_found", status: s, message: `No screenwalk registration answers to ${what} for your sign-in: none exists, or your rights do not reach it. The registry does not say which.` };
  return { state: "registry_error", status: s, message: `The registry refused the read (${s}).` };
}

/** One registration, read as the person. The registry's own rights decide the answer. */
export async function readRegistration(miadi: MiadiClient, token: string, id: string): Promise<RegistryRead> {
  let body: any;
  try {
    body = await miadi.get(token, doorPath(id));
  } catch (error) {
    return failureOf(error, `miadi-screenwalk:${id}`);
  }
  const registration = body?.registration;
  if (!registration || typeof registration !== "object" || registration.screenwalk !== id || !Number.isInteger(registration.revision)) {
    return { state: "registry_error", status: 200, message: "The registry's answer was not this screenwalk's registration." };
  }
  return { state: "found", registration, summary: body.summary && typeof body.summary === "object" ? body.summary : null };
}

/** The registry's Markdown brief (the door's own projection), whole or for one purpose list. */
export async function readBrief(miadi: MiadiClient, token: string, id: string, purpose?: string): Promise<{ state: "found"; markdown: string } | RegistryFailure> {
  try {
    const text = await miadi.get<unknown>(token, `${doorPath(id)}?format=brief${purpose ? `&purpose=${encodeURIComponent(purpose)}` : ""}`);
    if (typeof text !== "string" || !text.trim()) return { state: "registry_error", status: 200, message: "The registry's answer was not a brief." };
    return { state: "found", markdown: text };
  } catch (error) {
    return failureOf(error, `miadi-screenwalk:${id}`);
  }
}

/** The registry's moment index (the door's own projection): one row per timeframe, with the revision it was read at. */
export async function readMoments(miadi: MiadiClient, token: string, id: string): Promise<{ state: "found"; revision: number | null; moments: unknown[] } | RegistryFailure> {
  try {
    const body: any = await miadi.get(token, `${doorPath(id)}?format=moments`);
    if (!body || !Array.isArray(body.moments)) return { state: "registry_error", status: 200, message: "The registry's answer was not a moment index." };
    return { state: "found", revision: Number.isInteger(body.revision) ? body.revision : null, moments: body.moments };
  } catch (error) {
    return failureOf(error, `miadi-screenwalk:${id}`);
  }
}

/** The registrations the person may see, as the registry's list door returns them (its own filters applied there). */
export async function listRegistrations(
  miadi: MiadiClient,
  token: string,
  filters: { status?: string; name?: string; coverage?: string } = {},
): Promise<{ state: "found"; registrations: Record<string, any>[] } | RegistryFailure> {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) query.set(k, v);
  try {
    const body: any = await miadi.get(token, `/api/screenwalks/registrations${query.size ? `?${query}` : ""}`);
    if (!body || !Array.isArray(body.registrations)) return { state: "registry_error", status: 200, message: "The registry's answer was not a list of registrations." };
    return { state: "found", registrations: body.registrations };
  } catch (error) {
    return failureOf(error, "the registry's list");
  }
}

/** Write one relation on a registration, as the person, naming the revision read. The registry validates and lands it. */
export async function relateRegistration(
  miadi: MiadiClient,
  token: string,
  id: string,
  expectedRevision: number,
  relation: { id: string; kind: string; target: string; label?: string; note?: string },
): Promise<{ state: "recorded"; revision: number | null; landing: unknown } | { state: "held" } | { state: "not_recorded"; reason: "forbidden" | "conflict" | "unavailable" | "refused"; status: number; message: string }> {
  try {
    const out: any = await miadi.post(token, doorPath(id), { action: "relate", expected_revision: expectedRevision, relation });
    return { state: "recorded", revision: Number.isInteger(out?.registration?.revision) ? out.registration.revision : null, landing: out?.landing ?? null };
  } catch (error) {
    if (!(error instanceof MiadiError)) throw error;
    const said = typeof (error.body as { message?: unknown } | null)?.message === "string" ? String((error.body as { message: string }).message) : "";
    const s = error.status;
    if (s === 409 && /already held/i.test(said)) return { state: "held" };
    if (s === 409) return { state: "not_recorded", reason: "conflict", status: s, message: "The registration changed while this ran. Ask again: the step is safe to repeat." };
    if (s === 403) return { state: "not_recorded", reason: "forbidden", status: s, message: "Writing a relation on a registration takes the right to steward screenwalk registrations (screenwalk_steward), which your sign-in does not hold." };
    if (s === 0 || s >= 500) return { state: "not_recorded", reason: "unavailable", status: s, message: "The registry could not be reached to write the relation. Ask again later: the step is safe to repeat." };
    return { state: "not_recorded", reason: "refused", status: s, message: said ? `The registry refused the relation: ${said}` : `The registry refused the relation (${s}).` };
  }
}

export interface ScreenwalkVideo {
  /** The URL as the registration holds it. */
  url: string | null;
  /** The YouTube video id: the key a review is matched by. Null when the URL names none. */
  video_id: string | null;
  canonical_url: string | null;
  uploaded_title: string | null;
  duration: string | null;
  published_at: string | null;
  channel: string | null;
  captions: string | null;
}

/** The registered video with its canonical YouTube identity. A missing field is null, never guessed. */
export function videoOf(registration: Record<string, any>): ScreenwalkVideo {
  const v = (registration.video ?? {}) as Record<string, unknown>;
  const url = typeof v.url === "string" && v.url ? v.url : null;
  const found = url ? videoIdOf(url) : null;
  const id = found && VIDEO_ID.test(found) ? found : null;
  const text = (x: unknown) => (typeof x === "string" && x ? x : null);
  return {
    url,
    video_id: id,
    canonical_url: id ? `https://www.youtube.com/watch?v=${id}` : null,
    uploaded_title: text(v.uploaded_title),
    duration: text(v.duration),
    published_at: text(v.published_at),
    channel: text(v.channel),
    captions: text(v.captions),
  };
}

/**
 * The safe title, title and description as they stand, with the registry's own word for where they stand
 * (proposed, needs_review, approved, approved_with_changes, rejected). The registry's summary gives the
 * approved names once a person approved them, else the last proposal.
 */
export function namesOf(registration: Record<string, any>, summary: Record<string, any> | null) {
  const rounds: any[] = Array.isArray(registration.rounds) ? registration.rounds : [];
  const last = rounds[rounds.length - 1];
  const decisions: any[] = Array.isArray(registration.decisions) ? registration.decisions : [];
  const decided = decisions[decisions.length - 1];
  const current = (summary?.current ?? last?.proposal ?? {}) as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === "string" && x ? x : null);
  const approved = typeof summary?.approved === "boolean" ? summary.approved : registration.status === "approved" || registration.status === "approved_with_changes";
  return {
    state: text(registration.status),
    approved,
    round: typeof last?.round === "number" ? last.round : rounds.length,
    round_state: text(last?.state),
    safe_title: text(current.safe_title),
    title: text(current.title),
    description: text(current.description),
    uploaded_title: text(registration.video?.uploaded_title),
    last_decision: decided ? { decision: text(decided.decision), by: text(decided.by?.name), at: text(decided.at) } : null,
  };
}

const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);

/** What the registration holds, counted from its own parts. Zero means the part is empty; null means the registry records nothing there. */
export function inventoryOf(registration: Record<string, any>) {
  const k = (registration.knowledge ?? {}) as Record<string, any>;
  const prompts = list(k.prompts);
  const sets: Record<string, number> = {};
  for (const p of prompts) sets[typeof p?.state === "string" ? p.state : "state_not_recorded"] = (sets[typeof p?.state === "string" ? p.state : "state_not_recorded"] ?? 0) + 1;
  const purposes = list(registration.purposes);
  const relations = list(registration.relations);
  const byKind: Record<string, number> = {};
  for (const r of relations) byKind[String(r?.kind)] = (byKind[String(r?.kind)] ?? 0) + 1;
  return {
    question_sets: prompts.length,
    question_set_states: sets,
    transcript: typeof k.transcript?.state === "string" ? k.transcript.state : null,
    transcript_parts: list(k.transcript?.parts).length,
    segments: list(k.segments).length,
    segmentations: list(k.segmentations).length,
    aspects: list(k.aspects).length,
    sources: list(k.sources).length,
    questions: list(k.questions).length,
    observations: list(k.observations).length,
    purpose_lists: purposes.length,
    purpose_items: purposes.reduce((n, l) => n + list(l?.segments).length, 0),
    purposes: purposes.map((l) => ({ id: l?.id ?? null, purpose: l?.purpose ?? null, label: l?.label ?? null, items: list(l?.segments).length, ...(l?.duplicate_of ? { duplicate_of: l.duplicate_of.of ?? null } : {}) })),
    relations: relations.length,
    relations_by_kind: byKind,
    names_heard: list(registration.names).length,
    topics: list(registration.topics).length,
    notices: list(registration.notices).filter((n) => !n?.withdrawn).length,
    resupply_open: list(registration.resupply).filter((q) => !q?.supplied).length,
    testimonies: list(registration.testimonies).length,
    amendments: list(registration.amendments).length,
  };
}

/**
 * Where a registration stands, each thing by its own name. The registry records where the names stand with a
 * person, how far the questioning reaches and what a person checked. It records no validation verdict: a
 * registration that exists says nothing about another agent's validation pass.
 */
export function readinessOf(registration: Record<string, any>, summary: Record<string, any> | null) {
  return {
    names: typeof registration.status === "string" ? registration.status : null,
    coverage: registration.coverage?.level ?? null,
    coverage_note: registration.coverage?.note ?? null,
    checked_by_a_person: summary?.detail?.checked ?? null,
    unverified_items: typeof summary?.counts?.unverified === "number" ? summary.counts.unverified : null,
    transcript: typeof registration.knowledge?.transcript?.state === "string" ? registration.knowledge.transcript.state : null,
    validation: "not recorded by the registry",
  };
}

const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value) ?? "", "utf8");

/** Each top-level part of a registration with its size, so a caller can ask for the parts it needs. */
export function partIndex(registration: Record<string, any>): { part: string; bytes: number; items: number | null }[] {
  return Object.keys(registration).map((part) => ({ part, bytes: bytesOf(registration[part]), items: Array.isArray(registration[part]) ? registration[part].length : null }));
}

const IDENTITY_PARTS = ["schema", "screenwalk", "reference", "revision", "status"] as const;

/**
 * The registration, or the parts asked for, in the registry's own schema. With parts, the identity keys come with
 * them. With a purpose, only that purpose list stays among the purposes. Whatever was left out is named.
 */
export function selectRegistration(registration: Record<string, any>, options: { parts?: readonly string[]; purpose?: string } = {}) {
  const keys = Object.keys(registration);
  const wanted = options.parts?.length ? [...new Set(options.parts)] : null;
  const unknown = wanted ? wanted.filter((p) => !keys.includes(p)) : [];
  if (unknown.length) throw new ScreenwalkRefusal("invalid_part", `This registration has no part ${unknown.map((p) => `"${p}"`).join(", ")}.`, { parts: keys });
  const purposes = list(registration.purposes);
  if (options.purpose && !purposes.some((l) => l?.id === options.purpose)) {
    throw new ScreenwalkRefusal("purpose_not_found", `No purpose list "${options.purpose}" in this registration.`, { purposes: purposes.map((l) => l?.id) });
  }
  const returned = wanted ? keys.filter((k) => (IDENTITY_PARTS as readonly string[]).includes(k) || wanted.includes(k)) : keys;
  const value: Record<string, unknown> = {};
  for (const k of returned) value[k] = registration[k];
  let purposesLeftOut: string[] = [];
  if (options.purpose && "purposes" in value) {
    value.purposes = purposes.filter((l) => l?.id === options.purpose);
    purposesLeftOut = purposes.filter((l) => l?.id !== options.purpose).map((l) => String(l?.id));
  }
  return {
    value,
    returned,
    left_out: keys.filter((k) => !returned.includes(k)),
    ...(options.purpose ? { purpose: options.purpose, purposes_left_out: purposesLeftOut } : {}),
  };
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export interface TextPage {
  bytes: number;
  sha256: string;
  complete: boolean;
  page: { offset: number; end: number; bytes: number; next: { offset: number; revision: string } | null };
  text: string;
}

/**
 * One page of a text. A page never starts or ends inside a character. revision, when given, must still be the
 * text's sha256, so pages of two revisions of a registration are never joined.
 */
export function pageText(content: string, options: { offset?: number; maxBytes?: number; revision?: string } = {}): TextPage {
  const bytes = Buffer.from(content, "utf8");
  const total = bytes.byteLength;
  const whole = sha256(bytes);
  if (options.revision && options.revision !== whole) {
    throw new ScreenwalkRefusal("changed", "What you were reading changed since that page was read (the registration has a new revision, or the selection differs). Read it again from offset 0.");
  }
  const offset = options.offset ?? 0;
  const max = Math.min(MAX_REGISTRATION_BYTES, Math.max(MIN_REGISTRATION_BYTES, options.maxBytes ?? DEFAULT_REGISTRATION_BYTES));
  if (!Number.isInteger(offset) || offset < 0 || offset > total || (offset < total && (bytes[offset]! & 0xc0) === 0x80)) {
    throw new ScreenwalkRefusal("invalid_offset", `offset must be 0 or a next.offset this tool returned (there are ${total} bytes).`);
  }
  let end = Math.min(total, offset + max);
  while (end < total && (bytes[end]! & 0xc0) === 0x80) end--;
  const complete = offset === 0 && end === total;
  return {
    bytes: total,
    sha256: whole,
    complete,
    page: { offset, end, bytes: end - offset, next: end === total ? null : { offset: end, revision: whole } },
    text: bytes.subarray(offset, end).toString("utf8"),
  };
}

/** The review a reference names, when it is a review's address. */
function reviewOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = REVIEW_ADDRESS.exec(value.trim());
  return m ? m[1]!.toLowerCase() : null;
}

/** The screenwalk a reference names, when it is a screenwalk's address. */
function walkOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = ADDRESS.exec(value.trim());
  const id = m ? m[1]!.trim().toLowerCase() : null;
  return id && ID.test(id) ? id : null;
}

/** The relations a registration itself holds toward a review: the registration's side of the relation. */
export function reviewRelationsOf(registration: Record<string, any>): { id: string; kind: string; target: string; review_id: string; by: string | null; at: string | null }[] {
  return list(registration.relations).flatMap((r) => {
    const review = reviewOf(r?.target);
    return review ? [{ id: String(r.id), kind: String(r.kind), target: String(r.target), review_id: review, by: typeof r.by === "string" ? r.by : null, at: typeof r.at === "string" ? r.at : null }] : [];
  });
}

/** True when a connector record names this screenwalk: in what it cites, in a link's ends, or as the source of a request. */
export function namesScreenwalk(record: ConnectorRecord, id: string): boolean {
  const is = (value: unknown) => walkOf(value) === id;
  const body = record.body as { from?: unknown; to?: unknown; source?: { reference?: unknown } };
  return record.refs.some(is) || record.evidence_refs.some(is) || is(body.from) || is(body.to) || is(body.source?.reference);
}

export interface ScreenwalkReviewRecord {
  record: string;
  kind: string;
  created_at: string;
  by: string;
  /** For a link: its relation's name. */
  relation?: string;
  /** The review the record names, when it names one. */
  review_id: string | null;
  approval_state?: string;
  state?: string;
}

/**
 * The connector's records that relate a screenwalk to a review: a link from the registration to a review, and a
 * review operation asked with the registration as its source (its receipt names the review once it is created).
 */
export function reviewRecordsOf(records: readonly ConnectorRecord[], id: string): ScreenwalkReviewRecord[] {
  const out: ScreenwalkReviewRecord[] = [];
  for (const r of records) {
    if (r.kind !== "link" && r.kind !== "review_operation_request") continue;
    if (!namesScreenwalk(r, id)) continue;
    const body = r.body as { from?: unknown; to?: unknown; relation?: unknown; review_id?: unknown };
    const answered = (r.completion_receipt as { response?: { id?: unknown } } | undefined)?.response?.id;
    const review =
      r.kind === "link"
        ? (reviewOf(body.to) ?? reviewOf(body.from))
        : ((typeof answered === "string" ? reviewIdOf(answered) : null) ?? (typeof body.review_id === "string" ? reviewIdOf(body.review_id) : null) ?? r.refs.map(reviewOf).find(Boolean) ?? null);
    if (r.kind === "link" && !review) continue;
    out.push({
      record: r.id,
      kind: r.kind,
      created_at: r.created_at,
      by: r.actor.name,
      ...(r.kind === "link" && typeof body.relation === "string" ? { relation: body.relation } : {}),
      review_id: review,
      ...(r.approval_state ? { approval_state: r.approval_state } : {}),
      ...(r.state ? { state: r.state } : {}),
    });
  }
  return out;
}

/** The screenwalks the connector's records relate to a review: the review's side of the relation. */
export function screenwalksOfReview(records: readonly ConnectorRecord[], reviewId: string): { reference: string; record: string; kind: string; relation?: string }[] {
  const id = reviewId.toLowerCase();
  const out: { reference: string; record: string; kind: string; relation?: string }[] = [];
  for (const r of records) {
    if (r.kind !== "link" && r.kind !== "review_operation_request") continue;
    const body = r.body as { from?: unknown; to?: unknown; relation?: unknown; review_id?: unknown; source?: { reference?: unknown } };
    const answered = (r.completion_receipt as { response?: { id?: unknown } } | undefined)?.response?.id;
    const names =
      r.refs.some((x) => reviewOf(x) === id) ||
      reviewOf(body.from) === id ||
      reviewOf(body.to) === id ||
      (typeof body.review_id === "string" && body.review_id.toLowerCase() === id) ||
      (typeof answered === "string" && answered.toLowerCase() === id);
    if (!names) continue;
    const walks = new Set<string>();
    for (const value of [...r.refs, ...r.evidence_refs, body.from, body.to, body.source?.reference]) {
      const walk = walkOf(value);
      if (walk) walks.add(walk);
    }
    for (const walk of walks) out.push({ reference: `miadi-screenwalk:${walk}`, record: r.id, kind: r.kind, ...(r.kind === "link" && typeof body.relation === "string" ? { relation: body.relation } : {}) });
  }
  return out;
}
