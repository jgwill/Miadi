/** The real service adapter deliberately refuses the legacy unconditional import endpoint. */
import { ReviewClient, reviewIdOf } from "../reviews.js";
import { block, canonicalVideo, type ReadingScope } from "./contract.js";
import type { ReadingAdapters, ReviewBase } from "./workflow.js";

export function reviewAdapter(baseUrl: string, token: string | undefined, fetchImpl: typeof fetch = fetch) {
  const client = new ReviewClient(baseUrl, token, fetchImpl);
  const request = async (path: string, init: RequestInit = {}) => {
    const res = await fetchImpl(`${baseUrl}${path}`, { ...init, redirect: "error", signal: AbortSignal.timeout(30000), headers: { accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers } });
    if (res.status === 401 || res.status === 403) block("blocked_permission", "Refresh the review service credential in its configured environment; do not paste it into chat.");
    if (res.status === 409 || res.status === 412) block("blocked_permission", "The review changed after staging. Rebase and obtain approval for a new candidate.");
    if (!res.ok) block("failed_retryable", `Review service answered ${res.status}; retry the same operation key after recovery.`);
    return res.json();
  };
  const readExact = async (id: string, version: number): Promise<ReviewBase> => {
    if (reviewIdOf(id) !== id) block("blocked_permission", "Review service returned an invalid review id.");
    const body = await client.get(id, version);
    if (!body || body.version?.version !== version) block("failed_retryable", "Pinned review version is unavailable; fallback-to-latest is refused.");
    const raw = await fetchImpl(`${baseUrl}/review/${id}/raw?v=${version}`, { redirect: "error", signal: AbortSignal.timeout(30000) });
    if (!raw.ok) block("failed_retryable", "Pinned raw Markdown could not be read.");
    const markdown = await raw.text();
    if (markdown !== body.version.markdown) block("failed_retryable", "Raw and JSON Markdown differ; inspect the service before importing.");
    return { id, version, markdown, video_id: canonicalVideo(body.video_id) };
  };
  return {
    async lookup(video: string) {
      if (!token) block("blocked_permission", "Configure the review search token on the host before generating a potentially duplicate V1.");
      const response: any = await request(`/api/reviews/search?${new URLSearchParams({ q: canonicalVideo(video), limit: "100" })}`);
      const rows = response.reviews ?? response.results;
      if (!Array.isArray(rows)) block("failed_retryable", "Review search returned malformed data; do not infer that no review exists.");
      const matches = rows.filter(r => r.video_id === video);
      if (matches.length > 1) block("blocked_permission", "Multiple reviews exist for this video; the author must select the base.");
      if (!matches.length) return null;
      if (!matches[0].latest_version) block("failed_retryable", "Existing review is pending generation; no duplicate V1 will be generated.");
      return readExact(matches[0].id, matches[0].latest_version);
    },
    readExact,
    atomicImport: false,
    /** Future v0 contract; enable only from an authenticated live handshake, never a caller flag. */
    async discoverAtomicImport() {
      const res = await fetchImpl(`${baseUrl}/api/reviews/capabilities`, { redirect: "error", signal: AbortSignal.timeout(15000), headers: token ? { authorization: `Bearer ${token}` } : {} });
      if (!res.ok) return false;
      const c: any = await res.json();
      return c.conditional_import === "sha256-cas-v1" && c.idempotency === "durable-transactional-v1" && c.publication === "explicit";
    },
    async importExact(input: Parameters<ReadingAdapters["importExact"]>[0]) {
      // Kept on the real /import path, with a negotiated extension. Never send a legacy write.
      if (!await this.discoverAtomicImport()) block("blocked_permission", "Atomic import is not implemented by the review service. Apply the v0 prompt first.");
      const result: any = await request("/api/reviews/import", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": input.idempotency_key }, body: JSON.stringify({ url: `https://youtu.be/${input.video_id}`, markdown: input.markdown, review_id: input.review_id, expected_version: input.expected_version, expected_sha256: input.expected_sha256, sha256: input.sha256, public_release: true, contract: "sha256-cas-v1" }) });
      return { id: result.id, version: result.version };
    },
    async storeTranscript(id: string, text: string) {
      // No generation-on-empty, trimming, or overwrite. Connector source-part remains canonical.
      if (!text.trim() || reviewIdOf(id) !== id) block("blocked_transcript", "An existing review id and nonempty exact transcript are required.");
      return request(`/api/reviews/${id}/transcript`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transcript: text, overwrite: false }) });
    },
  };
}

/** Public literature GETs only: allowlisted HTTPS hosts, no credentials, redirects or private IPs. */
export function literatureVerifier(hosts: string[], fetchImpl: typeof fetch = fetch): ReadingAdapters["verifySource"] {
  return async source => {
    const u = new URL(source.url);
    if (u.protocol !== "https:" || u.username || u.password || u.port || !hosts.includes(u.hostname) || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":")) block("blocked_citations", "Literature source is outside the host's public-source allowlist.");
    const res = await fetchImpl(u, { redirect: "error", signal: AbortSignal.timeout(15000), headers: { accept: "text/plain, text/html, application/json" } });
    if (!res.ok) block("blocked_citations", "Public source could not be retrieved; no citation was marked verified.");
    const text = await res.text();
    if (Buffer.byteLength(text) > 2 * 1024 * 1024) block("blocked_citations", "Public source exceeds the bounded verification size.");
    return { url: source.url, text: text.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " "), fetched_at: new Date().toISOString() };
  };
}

/** Human-readable factory task; its scope is data in the approved record, never shell interpolation. */
export function readingTask(scope: ReadingScope): string {
  return `Run the bounded transcript-first reading worker for THIS approved connector record:\nnode packages/connector/scripts/reading.mjs run <this-run-request-id>\nThe typed reading grant in this record is the only processing authority. Read packages/connector/scripts/READING.md.\nReturn stage receipts and staged V1/V2/V3 with hashes, insertion diff and provenance. Stop at editorial approval. No public import, Deep Diver, Chronicle, paid fallback or media upload beyond the grant.\nKind: ${scope.kind}; language: ${scope.language}; total provider ceiling USD ${scope.max_cost_usd}. Missing capabilities are explicit blockers, never permission to generate from memory.`;
}
