/**
 * Read access to the Miadi Review service. Published reviews are public
 * (`/review/<id>/json`); listing, search by keyword or video id and a review's
 * transcript metadata need the service token, read the same way the
 * miadi-review skill reads it: the process environment first, then the one
 * literal key in ${MIADI_REVIEW_ENV_FILE:-~/.env}.
 *
 * This client never creates, versions, deletes or marks a review: those are
 * requests a person approves (see the review_* request tools).
 *
 * Exported as `@miadi/connector/reviews`, so the factory's `/reviews` pages read
 * reviews the way the connector does (jgwill/Miadi#961).
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { ConnectorRecord } from "./records.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function reviewToken(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.MIADI_REVIEW_TOKEN) return env.MIADI_REVIEW_TOKEN;
  const file = env.MIADI_REVIEW_ENV_FILE || join(homedir(), ".env");
  // The file is named by the host, outside any project: a bundler must not trace it (jgwill/Miadi#961).
  if (!existsSync(/* turbopackIgnore: true */ file)) return undefined;
  for (const line of readFileSync(/* turbopackIgnore: true */ file, "utf8").split("\n")) {
    const m = line.match(/^\s*(?:export\s+)?MIADI_REVIEW_TOKEN\s*=\s*(.*)\s*$/);
    if (m) return m[1].replace(/^['"]|['"]$/g, "") || undefined;
  }
  return undefined;
}

export function videoIdOf(input: string): string | null {
  const s = input.trim();
  if (VIDEO_ID.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname === "youtu.be") return u.pathname.slice(1, 12) || null;
    if (u.hostname.endsWith("youtube.com")) return u.searchParams.get("v") ?? u.pathname.split("/").pop() ?? null;
  } catch {
    /* not a URL */
  }
  return null;
}

export function reviewIdOf(input: string): string | null {
  const s = input.trim().replace(/^miadi-review:/, "").replace(/^review:/, "");
  const fromUrl = s.match(/\/review\/([0-9a-f-]{36})/i);
  const id = fromUrl ? fromUrl[1] : s;
  return UUID.test(id) ? id.toLowerCase() : null;
}

/** Where a review's transcript stands (jgwill/Miadi#995). */
export type TranscriptState = "unknown" | "absent" | "acquiring" | "stored" | "failed" | "held";

/**
 * A transcript's state from the review service and the connector's job for the review: what the service holds wins;
 * a job that stored words the service no longer holds reads as absent; an unreachable service leaves what the job
 * says, else unknown.
 */
export function transcriptStateOf(o: { reachable: boolean; has_transcript?: boolean; job?: { state: TranscriptState } }): TranscriptState {
  if (o.reachable && o.has_transcript) return "stored";
  if (o.job && o.job.state !== "stored") return o.job.state;
  if (o.job && o.reachable) return "absent";
  return o.reachable ? "absent" : (o.job?.state ?? "unknown");
}

/** Each review's transcript job as the ledger holds it, from folded records (`current()`): one job per review. */
export function transcriptJobsOf(records: readonly ConnectorRecord[]): Map<string, { id: string; state: TranscriptState; failure?: { message?: string; remedy?: string }; next_attempt_at?: string }> {
  const out = new Map<string, { id: string; state: TranscriptState; failure?: { message?: string; remedy?: string }; next_attempt_at?: string }>();
  for (const r of records) {
    if (r.kind !== "transcript_job") continue;
    const receipt = (r.completion_receipt as { transcript?: { review_id?: string; state?: TranscriptState; failure?: { message?: string; remedy?: string }; next_attempt_at?: string } } | undefined)?.transcript;
    if (!receipt?.review_id || !receipt.state) continue;
    out.set(receipt.review_id, { id: r.id, state: receipt.state, ...(receipt.failure ? { failure: receipt.failure } : {}), ...(receipt.next_attempt_at ? { next_attempt_at: receipt.next_attempt_at } : {}) });
  }
  return out;
}

const REVIEW_REF = /^(?:miadi-)?review:(?:\/\/)?([0-9a-f-]{36})(?:[/?#].*)?$|\/review\/([0-9a-f-]{36})(?:[/?#].*)?$/i;
/** The record kinds that name a review by its video: a source, and a request made before the review existed. */
const BY_VIDEO: ReadonlySet<string> = new Set(["source_intent", "review_operation_request", "participant_consent_request"]);
/** Records about the connector's own running, which a review's page shows another way or not at all. */
const NOT_ABOUT_A_REVIEW: ReadonlySet<string> = new Set(["transcript_job", "provider_choice", "provider_policy"]);

/**
 * Whether a folded record names a review: in what it cites, in its body, in the receipt of the operation that made or
 * changed it, or, for a source and for a request made before the review existed, by its video.
 */
export function namesReview(record: ConnectorRecord, review: { id: string; video_id?: string | null }): boolean {
  if (NOT_ABOUT_A_REVIEW.has(record.kind)) return false;
  const id = review.id.toLowerCase();
  const named = (value: unknown): boolean => {
    if (typeof value !== "string") return false;
    const m = REVIEW_REF.exec(value.trim());
    return (m?.[1] ?? m?.[2])?.toLowerCase() === id;
  };
  if (record.refs.some(named) || record.evidence_refs.some(named)) return true;
  const body = record.body as { review_id?: unknown; from?: unknown; to?: unknown; subject_id?: unknown; video_id?: unknown };
  if (typeof body.review_id === "string" && body.review_id.toLowerCase() === id) return true;
  if (named(body.from) || named(body.to) || named(body.subject_id)) return true;
  const answered = (record.completion_receipt as { response?: { id?: unknown } } | undefined)?.response?.id;
  if (record.kind === "review_operation_request" && typeof answered === "string" && answered.toLowerCase() === id) return true;
  return Boolean(review.video_id) && BY_VIDEO.has(record.kind) && body.video_id === review.video_id;
}

export interface ReviewSummary {
  review_id: string;
  ref: string;
  url: string;
  title: string | null;
  video_id: string | null;
  video_url: string | null;
  latest_version: number | null;
  diver_ready: unknown;
  created_at?: string;
  updated_at?: string;
}

export class ReviewClient {
  constructor(
    readonly baseUrl: string,
    private readonly token: string | undefined,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  get canSearch(): boolean {
    return Boolean(this.token);
  }

  /** Every review the service holds, read 100 at a time (`GET /api/reviews`), as the service orders them. */
  async list(max = 5000): Promise<any[]> {
    const out: any[] = [];
    const seen = new Set<string>();
    for (let offset = 0; offset < max; offset += 100) {
      const body: any = await this.authed(`/api/reviews?${new URLSearchParams({ limit: "100", offset: String(offset) })}`, "review list");
      const rows: any[] = body?.reviews ?? [];
      // A review that moved between two pages is listed once.
      for (const row of rows) {
        if (typeof row?.id !== "string" || seen.has(row.id)) continue;
        seen.add(row.id);
        out.push(row);
      }
      if (rows.length < 100) break;
    }
    return out;
  }

  /**
   * `GET /api/reviews/<id>?version=<n>`: one review with its kind, Deep Diver and workflow state and its
   * transcript's metadata (`has_transcript`, digest, length, provenance), and that one version. Without a
   * version, every version comes with it. Null on 404.
   */
  async state(reviewId: string, version?: number): Promise<any | null> {
    const q = version ? `?version=${version}` : "";
    return this.authed(`/api/reviews/${reviewId}${q}`, "review state", true);
  }

  private async authed(path: string, what: string, nullOn404 = false): Promise<any> {
    if (!this.token) throw new Error("MIADI_REVIEW_TOKEN is not configured on this host");
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      headers: { accept: "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (nullOn404 && res.status === 404) return null;
    if (!res.ok) throw new Error(`${what} answered ${res.status}`);
    return res.json();
  }

  /** `/review/<id>/json`, optionally pinned to a version. Null on 404. */
  async get(reviewId: string, version?: number): Promise<any | null> {
    const q = version ? `?v=${version}` : "";
    const res = await this.fetchImpl(`${this.baseUrl}/review/${reviewId}/json${q}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`review service answered ${res.status} for ${reviewId}`);
    return res.json();
  }

  async search(q: string, limit = 10): Promise<any[]> {
    const body: any = await this.authed(`/api/reviews/search?${new URLSearchParams({ q, limit: String(limit) })}`, "review search");
    return body.reviews ?? body.results ?? [];
  }

  summary(r: any): ReviewSummary {
    return {
      review_id: r.id,
      ref: `miadi-review:${r.id}`,
      url: `${this.baseUrl}/review/${r.id}`,
      title: r.title ?? null,
      video_id: r.video_id ?? null,
      video_url: r.video_url ?? null,
      latest_version: r.latest_version ?? null,
      diver_ready: r.diver_ready ?? null,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  }
}
