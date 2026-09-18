/**
 * Miadi's door to the chronicle medicine wheel — a SEED, not a home.
 *
 * `@medicine-wheel/client` does not exist yet (jgwill/medicine-wheel
 * `rispecs/client.spec.md`, stub, 2026-09-08: no package in the suite can talk
 * to a wheel over HTTP; the one working client is sealed inside the MCP). This
 * file is shaped to that spec's sketch (`ceremonies.list / get / create`,
 * paging honesty fields passed through, fail fast with a status) so it can be
 * lifted into that package whole. Add nothing here that is not a thin call to
 * a route the wheel actually serves: `GET /api/ceremonies`, `GET
 * /api/ceremonies/[id]`, `POST /api/ceremonies` — measured 2026-09-18; there is
 * no update, close or delete door.
 *
 * Decided on episode 349 (`ceremony-store`, 2026-09-18): the wheel at
 * `MIADI_CHRONICLE_MW_URL` is Miadi's ceremony store; the wheel mints the id.
 *
 * Episode binding follows what gmtermux writes and reads
 * (`web/pixel/episodes/service.js` `ceremonyBelongsToEpisode`): a JSON string
 * in `research_context` with `episode_path`, `episode_number`, `source`. A
 * convention, not a field — the typed form is asked of upstream.
 */

import type { CeremonyLog, CeremonyType, DirectionName } from '@medicine-wheel/ontology-core';

export class ChronicleWheelError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly url: string,
  ) {
    super(message);
    this.name = 'ChronicleWheelError';
  }
}

/** `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL` is the tool-contract fallback. */
export function chronicleWheelUrl(): string | null {
  const raw = process.env.MIADI_CHRONICLE_MW_URL ?? process.env.MW_API_URL ?? '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed || null;
}

// ── episode binding (convention shared with gmtermux) ───────────────────────

export interface EpisodeBinding {
  episode_path: string;
  episode_number?: number;
  source: string;
}

export function parseEpisodeBinding(researchContext: unknown): EpisodeBinding | null {
  if (typeof researchContext !== 'string') return null;
  try {
    const parsed = JSON.parse(researchContext);
    const path = parsed?.episode_path ?? parsed?.episodePath;
    if (typeof path !== 'string' || !path) return null;
    return {
      episode_path: path,
      episode_number: typeof parsed.episode_number === 'number' ? parsed.episode_number : undefined,
      source: typeof parsed.source === 'string' ? parsed.source : 'unknown',
    };
  } catch {
    return null;
  }
}

export function episodeBindingContext(binding: EpisodeBinding): string {
  return JSON.stringify({
    episode_path: binding.episode_path,
    ...(binding.episode_number !== undefined ? { episode_number: binding.episode_number } : {}),
    source: binding.source,
  });
}

// ── client ──────────────────────────────────────────────────────────────────

/** The honesty contract the wheel's routes carry (client.spec.md): a caller must be able to tell a page from an answer. */
export interface Paged<T> {
  items: T[];
  count?: number;
  total?: number;
  truncated?: boolean;
  matched?: number;
  provider?: string;
}

export interface ListCeremoniesOptions {
  direction?: DirectionName;
  type?: CeremonyType;
  episode_path?: string;
  limit?: number;
}

export type NewCeremony = Omit<CeremonyLog, 'id' | 'timestamp'> & { timestamp?: string };

export interface ChronicleWheelClient {
  readonly baseUrl: string;
  ceremonies: {
    list(opts?: ListCeremoniesOptions): Promise<Paged<CeremonyLog>>;
    get(id: string): Promise<CeremonyLog | null>;
    /** The wheel mints the id; the returned record carries it. */
    create(input: NewCeremony): Promise<CeremonyLog>;
  };
}

const TIMEOUT_MS = 10_000;

/**
 * Build a client for one wheel. Fails fast: an unset URL is 503, an unreachable
 * or refusing wheel is 502 with the wheel's status in the message. No retry —
 * the caller decides (client.spec.md open question 3, answered from Miadi's
 * side: the route surfaces the status; the page shows it).
 */
export function chronicleWheel(baseUrl: string | null = chronicleWheelUrl()): ChronicleWheelClient {
  if (!baseUrl) {
    throw new ChronicleWheelError('MIADI_CHRONICLE_MW_URL is not set', 503, '');
  }
  const base = baseUrl.replace(/\/+$/, '');

  async function call(path: string, init?: RequestInit): Promise<Response> {
    const url = `${base}${path}`;
    try {
      return await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new ChronicleWheelError(`chronicle wheel unreachable: ${reason}`, 502, url);
    }
  }

  async function refused(res: Response, what: string): Promise<never> {
    let detail = '';
    try {
      detail = (await res.text()).slice(0, 300);
    } catch {
      /* the status is enough */
    }
    throw new ChronicleWheelError(`chronicle wheel ${what} (${res.status}) ${detail}`.trim(), 502, res.url);
  }

  return {
    baseUrl: base,
    ceremonies: {
      async list(opts = {}) {
        const qs = new URLSearchParams();
        if (opts.direction) qs.set('direction', opts.direction);
        if (opts.type) qs.set('type', opts.type);
        if (opts.episode_path) qs.set('episode_path', opts.episode_path);
        if (opts.limit !== undefined) qs.set('limit', String(opts.limit));
        const query = qs.toString();
        const res = await call(`/api/ceremonies${query ? `?${query}` : ''}`);
        if (!res.ok) return refused(res, 'refused the list');
        const body = (await res.json()) as Record<string, unknown> | CeremonyLog[];
        if (Array.isArray(body)) return { items: body };
        const items = Array.isArray(body.ceremonies) ? (body.ceremonies as CeremonyLog[]) : [];
        return {
          items,
          ...(typeof body.count === 'number' ? { count: body.count } : {}),
          ...(typeof body.total === 'number' ? { total: body.total } : {}),
          ...(typeof body.truncated === 'boolean' ? { truncated: body.truncated } : {}),
          ...(typeof body.matched === 'number' ? { matched: body.matched } : {}),
          ...(typeof body.provider === 'string' ? { provider: body.provider } : {}),
        };
      },
      async get(id) {
        const res = await call(`/api/ceremonies/${encodeURIComponent(id)}`);
        if (res.status === 404) return null;
        if (!res.ok) return refused(res, 'refused the read');
        const body = (await res.json()) as { ceremony?: CeremonyLog } | CeremonyLog;
        return 'ceremony' in body && body.ceremony ? body.ceremony : (body as CeremonyLog);
      },
      async create(input) {
        const res = await call('/api/ceremonies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        if (!res.ok) return refused(res, 'refused the ceremony');
        const body = (await res.json()) as { ceremony?: CeremonyLog };
        if (!body?.ceremony?.id) {
          throw new ChronicleWheelError('chronicle wheel returned no ceremony', 502, res.url);
        }
        return body.ceremony;
      },
    },
  };
}
