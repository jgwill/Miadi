// The voice API client — one way in to `/api/voice/*`.
//
// WHERE THIS SITS. `@miadi/voice` owns the capability: Edge-TTS production, the
// persona map, the KV ledger, the audio store. Those hold credentials and stay
// behind the Miadi server (systemd `miadi-server`, port 3335). Anything OUTSIDE
// that process — an MCP server, a script, a browser page — reaches the same
// capability over HTTP, and until now each of them hand-rolled its own `fetch`.
// This client is that HTTP access, written once:
//
//   @miadi/voice   ── capability (in-process, holds the credentials)
//        ▲
//   app/api/voice  ── routes: validate, call the capability, answer the envelope
//        ▲
//   @miadi/voice-client ── this: the envelope + the tiered credential, over fetch
//        ▲
//   @miadi/voice-mcp, app/voice, scripts ── callers
//
// It is deliberately dependency-free (fetch and nothing else) and browser-safe,
// because `app/voice` is a client component and a Node-only import there is a
// build error, not a runtime surprise.

import {
  VOICE_ROUTES,
  isWriteGated,
  type VoiceAgentsResponse,
  type VoiceListenAllResponse,
  type VoiceListenedResponse,
  type VoiceManifestResponse,
  type VoiceMessage,
  type VoiceMessageResponse,
  type VoicePublishRequest,
  type VoicePublishResponse,
  type VoiceReviewRequest,
  type VoiceUnlistenedResponse,
} from "./envelope.js";
import { VoiceApiError, VoiceApiUnreachableError } from "./errors.js";
import { filterByEpisode } from "./episode.js";
import {
  authHeaders,
  describeToken,
  readEnv,
  resolveVoiceToken,
  type EnvLike,
  type TokenTier,
} from "./tokens.js";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface VoiceClientOptions {
  /**
   * Where the routes are served. Defaults to `MIADI_API_URL`, then
   * `http://127.0.0.1:3335` — the verified live address of the miadi-server
   * unit. In a browser the default is the empty string: same-origin, which is
   * both correct and the only value that keeps the loopback gate satisfied.
   */
  baseUrl?: string;
  /** An explicit credential. Omit to resolve from the environment by tier. */
  token?: string | null;
  /** The tier of an explicitly supplied token. Ignored when `token` is omitted. */
  tier?: TokenTier;
  /** Injectable for tests and for runtimes with a wrapped fetch. */
  fetch?: FetchLike;
  /** Per-request wall-clock budget. TTS production is slow; the default is generous. */
  timeoutMs?: number;
  /** Environment to read tokens and the base URL from. */
  env?: EnvLike;
}

const DEFAULT_TIMEOUT_MS = 130_000;

/**
 * A publish waits for Edge-TTS, which renders at about the speed of speech. The
 * server gives it max(7 min, 150 ms per character) (`ttsBudgetMs` in
 * @miadi/voice, not imported here because that barrel reaches node:fs). Waiting
 * less made the client give up on voices the server was still rendering.
 */
export function publishDeadlineMs(chars: number): number {
  return Math.max(480_000, chars * 150 + 60_000);
}

function defaultBaseUrl(env: EnvLike): string {
  const explicit = env.MIADI_API_URL ?? env.NEXT_PUBLIC_MIADI_API_URL;
  if (typeof explicit === "string" && explicit.trim()) return explicit.trim().replace(/\/$/, "");
  // A browser page is already at the origin that serves the routes.
  if (typeof window !== "undefined") return "";
  return "http://127.0.0.1:3335";
}

/**
 * Bounded requests without depending on `AbortSignal.timeout` being present.
 * Returns the signal plus the clear-up the caller owes.
 */
function deadline(ms: number): { signal: AbortSignal | undefined; done: () => void } {
  if (typeof AbortController === "undefined") return { signal: undefined, done: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

export class VoiceApiClient {
  readonly baseUrl: string;
  readonly tier: TokenTier;
  /** The env name the credential came from, for logs. Never the credential. */
  readonly tokenSource: string | null;

  private readonly token: string | null;
  private readonly doFetch: FetchLike;
  private readonly timeoutMs: number;
  private readonly timeoutExplicit: boolean;

  constructor(options: VoiceClientOptions = {}) {
    const env = options.env ?? readEnv();
    this.baseUrl = (options.baseUrl ?? defaultBaseUrl(env)).replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.timeoutExplicit = options.timeoutMs !== undefined;

    if (options.token !== undefined) {
      this.token = options.token;
      this.tier = options.token ? (options.tier ?? "writer") : "none";
      this.tokenSource = options.token ? "explicit" : null;
    } else {
      const resolved = resolveVoiceToken(env);
      this.token = resolved.token;
      this.tier = resolved.tier;
      this.tokenSource = resolved.source;
    }

    const f = options.fetch ?? (typeof fetch !== "undefined" ? (fetch as FetchLike) : undefined);
    if (!f) {
      throw new Error(
        "no fetch available: pass options.fetch (Node 18+ and every browser provide one globally)",
      );
    }
    this.doFetch = f;
  }

  /** One line for a startup log: where it points and what it carries. */
  describe(): string {
    return `voice api ${this.baseUrl || "(same origin)"} — ${describeToken({
      token: this.token,
      tier: this.tier,
      source: this.tokenSource,
    })}`;
  }

  /** True when this client's credential can satisfy the write-gated routes. */
  get canWrite(): boolean {
    return this.tier === "writer";
  }

  // ── Publish ───────────────────────────────────────────────────────────────

  /**
   * Produce spoken audio and append it to the ledger.
   *
   * When `episode` is present the binding is written WITH the record — the point
   * of the field. This is the one call the whole package exists for: an agent
   * publishing its voice from outside the server process.
   */
  async publish(request: VoicePublishRequest): Promise<VoiceMessage> {
    const timeoutMs = this.timeoutExplicit ? this.timeoutMs : publishDeadlineMs((request.text ?? "").length);
    const body = await this.json<VoicePublishResponse>("POST", VOICE_ROUTES.publish, request, timeoutMs);
    return body.message;
  }

  // ── Reads ─────────────────────────────────────────────────────────────────

  async messages(): Promise<VoiceMessage[]> {
    const body = await this.json<VoiceManifestResponse>("GET", VOICE_ROUTES.messages);
    return body.messages ?? [];
  }

  /** One record, or `null` when the id was never published. */
  async message(id: string): Promise<VoiceMessage | null> {
    try {
      const body = await this.json<VoiceMessageResponse>("GET", VOICE_ROUTES.message(id));
      return body.message ?? null;
    } catch (e) {
      if (e instanceof VoiceApiError && e.status === 404) return null;
      throw e;
    }
  }

  async unlistened(): Promise<VoiceUnlistenedResponse> {
    return this.json<VoiceUnlistenedResponse>("GET", VOICE_ROUTES.unlistened);
  }

  async agents(): Promise<VoiceAgentsResponse> {
    return this.json<VoiceAgentsResponse>("GET", VOICE_ROUTES.agents);
  }

  /**
   * Every voice bound to an episode, as raw ledger records.
   *
   * Reads the manifest and filters locally through `filterByEpisode` — the one
   * implementation of the binding read (voice-episode-binding.spec.md ruled the
   * binding 2026-08-04; jgwill/Miadi#604 landed it). The server's
   * `GET /api/voice/messages?episode=` answers the same question as a playback
   * projection (`voices[]` + `unplayable[]`) by calling this same filter
   * in-process; this method stays for callers that want the records themselves.
   * At the 147-record scale verified 2026-08-13 this is one request either way.
   */
  async episodeVoices(episode: string): Promise<VoiceMessage[]> {
    return filterByEpisode(await this.messages(), episode);
  }

  // ── Writes ────────────────────────────────────────────────────────────────

  async markListened(id: string): Promise<VoiceMessage | null> {
    try {
      const body = await this.json<VoiceListenedResponse>("POST", VOICE_ROUTES.listened(id));
      return body.message ?? null;
    } catch (e) {
      if (e instanceof VoiceApiError && e.status === 404) return null;
      throw e;
    }
  }

  async listenAll(): Promise<number> {
    const body = await this.json<VoiceListenAllResponse>("POST", VOICE_ROUTES.listenAll);
    return body.marked ?? 0;
  }

  /** The #457 audio-review channel. Returns the adapter's delivery manifest. */
  async review(request: VoiceReviewRequest): Promise<Record<string, unknown>> {
    const path = request.dry_run ? `${VOICE_ROUTES.review}?dry_run=1` : VOICE_ROUTES.review;
    return this.json<Record<string, unknown>>("POST", path, request);
  }

  // ── Addresses ─────────────────────────────────────────────────────────────

  /**
   * Where this message can be played from.
   *
   * `metadata.audio_url` wins when the Blob store produced one — it is a direct
   * address that does not traverse this server. Otherwise the streaming route.
   * `null` for a record with no audio, which is legal: non-TTS integration
   * messages carry `audio_file: null` by design.
   */
  audioUrl(message: Pick<VoiceMessage, "audio_file" | "metadata">): string | null {
    const direct = message.metadata?.audio_url;
    if (typeof direct === "string" && direct) return direct;
    if (!message.audio_file) return null;
    return `${this.baseUrl}${VOICE_ROUTES.audio(message.audio_file)}`;
  }

  /** The SSE endpoint, for `new EventSource(client.streamUrl())`. */
  streamUrl(): string {
    return `${this.baseUrl}${VOICE_ROUTES.stream}`;
  }

  // ── Transport ─────────────────────────────────────────────────────────────

  private async json<T>(method: string, path: string, body?: unknown, timeoutMs = this.timeoutMs): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const { signal, done } = deadline(timeoutMs);

    let response: Response;
    try {
      response = await this.doFetch(url, {
        method,
        headers: {
          ...authHeaders(this.token),
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        signal,
      });
    } catch (e) {
      throw new VoiceApiUnreachableError(this.baseUrl || "(same origin)", e);
    } finally {
      done();
    }

    if (!response.ok) {
      throw new VoiceApiError({
        status: response.status,
        route: path,
        method,
        body: await readError(response),
        tier: this.tier,
        writeGated: isWriteGated(path),
      });
    }

    return (await response.json()) as T;
  }
}

/** The server's own words, whatever shape it sent them in. Never throws.
 *
 *  `problems` and `help` are read because the publish gate answers with them:
 *  a refusal that says "origin is required" and drops the list of what is
 *  missing and the shape to send makes the caller guess at exactly the thing the
 *  server already knows. `help` is not truncated to 400 — it IS the remedy. */
async function readError(response: Response): Promise<string | undefined> {
  try {
    const text = await response.text();
    if (!text) return undefined;
    try {
      const parsed = JSON.parse(text) as {
        error?: string;
        message?: string;
        problems?: unknown;
        help?: string;
      };
      const problems = Array.isArray(parsed.problems)
        ? parsed.problems.filter((p): p is string => typeof p === "string")
        : [];
      const parts = [
        parsed.error,
        parsed.message,
        problems.length ? problems.join("; ") : undefined,
        typeof parsed.help === "string" ? `\n\n${parsed.help}` : undefined,
      ].filter(Boolean);
      return parts.length ? parts.join(" — ") : text.slice(0, 400);
    } catch {
      return text.slice(0, 400);
    }
  } catch {
    return undefined;
  }
}

/** Convenience constructor: `createVoiceClient()` reads the environment. */
export function createVoiceClient(options: VoiceClientOptions = {}): VoiceApiClient {
  return new VoiceApiClient(options);
}
