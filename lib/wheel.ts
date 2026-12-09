/**
 * Miadi's door to the chronicle medicine wheel.
 *
 * Since 0.14.0 the door is `@medicine-wheel/client` (extracted from the MCP's
 * sealed http-store and from this repo's former `lib/chronicle-wheel.ts` seed,
 * jgwill/Miadi#647). This file resolves the URL, holds one client per server
 * process, and shares the reading of every relation the wheel holds
 * (jgwill/Miadi#1254). A consumer that needs more asks the package.
 *
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL` is the
 * tool-contract fallback (chronicle-episode skill, S2).
 */

import { createMedicineWheelClient, MedicineWheelClientError, wheelUrlFromEnv, type MedicineWheelClient } from '@medicine-wheel/client';

/**
 * How long one call to the wheel may take, set by `MIADI_CHRONICLE_MW_TIMEOUT_MS`.
 *
 * The client's own default is 10 s. On gaia the wheel is ilex, reached through
 * an ssh tunnel that carries about 70-100 KB/s, and the whole relation list was
 * 674 KB on 2026-12-09: 6 to 18 s to read, so a circle page failed at 10 s
 * (jgwill/Miadi#1254). The wait covers the body as well as the headers.
 */
export const DEFAULT_WHEEL_TIMEOUT_MS = 30_000;

/**
 * How long one reading of every relation answers the callers that ask for it.
 *
 * One circle page asks for the whole list three to five times within a second
 * or two (the circle, who is signed in, who may read each ceremony, what is
 * shared, which agents read it). A relation this process writes ends the
 * reading at once; one written by another process (the connector, an agent's
 * MCP) is seen at most this long after.
 */
export const EDGE_READING_FRESH_MS = 10_000;

let client: MedicineWheelClient | null = null;
let clientKey: string | null = null;

/** The one client for this process. Throws a 503-shaped error when no URL is configured. */
export function wheel(): MedicineWheelClient {
  const url = wheelUrlFromEnv();
  if (!url) throw new MedicineWheelClientError('MIADI_CHRONICLE_MW_URL is not set', 503, '');
  const timeoutMs = wheelTimeoutMs();
  const key = `${url} ${timeoutMs}`;
  if (!client || clientKey !== key) {
    client = sharedEdgeReading(createMedicineWheelClient({ baseUrl: url, timeoutMs }));
    clientKey = key;
  }
  return client;
}

/** `MIADI_CHRONICLE_MW_TIMEOUT_MS` when it is a positive number of milliseconds, else the default. */
export function wheelTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.MIADI_CHRONICLE_MW_TIMEOUT_MS);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_WHEEL_TIMEOUT_MS;
}

type EdgePage = Awaited<ReturnType<MedicineWheelClient['edges']['list']>>;

/**
 * The client, with one reading of every relation shared by the callers that ask
 * at the same time or within EDGE_READING_FRESH_MS. A filtered or limited list
 * still goes to the wheel. Each caller gets its own copy of the list, and a
 * failed reading is not kept.
 */
function sharedEdgeReading(c: MedicineWheelClient): MedicineWheelClient {
  let reading: { page: Promise<EdgePage>; at: number } | null = null;
  const forget = () => { reading = null; };
  const afterWrite = <A extends unknown[], R>(write: (...args: A) => Promise<R>) => async (...args: A): Promise<R> => {
    forget();
    try {
      return await write(...args);
    } finally {
      forget();
    }
  };
  const list: MedicineWheelClient['edges']['list'] = async (o = {}) => {
    if (o.limit !== 'all' || o.from || o.to) return c.edges.list(o);
    if (!reading || Date.now() - reading.at > EDGE_READING_FRESH_MS) {
      const mine = { page: c.edges.list({ limit: 'all' }), at: Date.now() };
      reading = mine;
      mine.page.then(
        () => { if (reading === mine) mine.at = Date.now(); },
        () => { if (reading === mine) forget(); },
      );
    }
    const page = await reading.page;
    return { ...page, items: [...page.items] };
  };
  return {
    ...c,
    edges: { ...c.edges, list, create: afterWrite(c.edges.create), remove: afterWrite(c.edges.remove) },
    kinship: { ...c.kinship, defineAgent: afterWrite(c.kinship.defineAgent), relate: afterWrite(c.kinship.relate) },
  };
}

export { MedicineWheelClientError };
