/**
 * Miadi's door to the chronicle medicine wheel.
 *
 * Since 0.14.0 the door is `@medicine-wheel/client` (extracted from the MCP's
 * sealed http-store and from this repo's former `lib/chronicle-wheel.ts` seed,
 * jgwill/Miadi#647). This file only resolves the URL and holds one client per
 * server process. Nothing wheel-shaped is written here: a consumer that needs
 * more asks the package.
 *
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL` is the
 * tool-contract fallback (chronicle-episode skill, S2).
 */

import { createMedicineWheelClient, MedicineWheelClientError, wheelUrlFromEnv, type MedicineWheelClient } from '@medicine-wheel/client';
import { createHonchoClient, honchoFromEnv, type HonchoClient } from '@medicine-wheel/honcho';

let client: MedicineWheelClient | null = null;
let clientUrl: string | null = null;

/** The one client for this process. Throws a 503-shaped error when no URL is configured. */
export function wheel(): MedicineWheelClient {
  const url = wheelUrlFromEnv();
  if (!url) throw new MedicineWheelClientError('MIADI_CHRONICLE_MW_URL is not set', 503, '');
  if (!client || clientUrl !== url) {
    client = createMedicineWheelClient({ baseUrl: url });
    clientUrl = url;
  }
  return client;
}

let memoryClient: HonchoClient | null = null;
let memoryKey: string | null = null;

/**
 * The wheel's memory: the Honcho workspace the chronicle wheel projects every
 * ceremony, turn and diary entry into (`HONCHO_URL`, `HONCHO_WORKSPACE_ID`,
 * default `medicine-wheel`). Null when no URL is configured. jgwill/Miadi#690
 */
export function memory(): HonchoClient | null {
  const config = honchoFromEnv();
  if (!config) return null;
  const key = `${config.baseUrl}|${config.workspace}|${config.apiKey ?? ''}`;
  if (!memoryClient || memoryKey !== key) {
    // The dialectic reasons for seconds; a question over many circles can take tens.
    memoryClient = createHonchoClient({ ...config, timeoutMs: 90_000 });
    memoryKey = key;
  }
  return memoryClient;
}

export { MedicineWheelClientError };
