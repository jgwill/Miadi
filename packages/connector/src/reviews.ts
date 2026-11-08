/**
 * Read access to the Miadi Review service. Published reviews are public
 * (`/review/<id>/json`); search by keyword or video id needs the service
 * token, read the same way the miadi-review skill reads it: the process
 * environment first, then the one literal key in ${MIADI_REVIEW_ENV_FILE:-~/.env}.
 *
 * This client never creates, versions, deletes or marks a review: those are
 * requests a person approves (see the review_* request tools).
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function reviewToken(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.MIADI_REVIEW_TOKEN) return env.MIADI_REVIEW_TOKEN;
  const file = env.MIADI_REVIEW_ENV_FILE || join(homedir(), ".env");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split("\n")) {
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

  /** `/review/<id>/json`, optionally pinned to a version. Null on 404. */
  async get(reviewId: string, version?: number): Promise<any | null> {
    const q = version ? `?v=${version}` : "";
    const res = await this.fetchImpl(`${this.baseUrl}/review/${reviewId}/json${q}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`review service answered ${res.status} for ${reviewId}`);
    return res.json();
  }

  async search(q: string, limit = 10): Promise<any[]> {
    if (!this.token) throw new Error("MIADI_REVIEW_TOKEN is not configured on the connector host");
    const res = await this.fetchImpl(`${this.baseUrl}/api/reviews/search?${new URLSearchParams({ q, limit: String(limit) })}`, {
      headers: { accept: "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`review search answered ${res.status}`);
    const body: any = await res.json();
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
