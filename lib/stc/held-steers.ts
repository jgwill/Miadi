/**
 * Steers held while the fire is banked.
 *
 * A webhook event steers the stcbot seat only while the fire in the forge is
 * lit (Forge:Open = 1, lib/forge-state.ts). Before 2026-10-12 a banked fire
 * refused the steer and the rendered prompt was lost: the dispatch ledger kept
 * that it was refused, not what it said. Now steer() pushes the prompt here.
 * The seat reads it when a person asks it to and marks it done after the work
 * (scripts/stc-held.sh, the `held-steers` skill in the miadi-witness plugin),
 * so a read that fails loses nothing. Lighting the fire does not release the
 * stack: what was held waits for the seat to be asked.
 *
 * One list per host, the way each host keeps its own dispatch ledger: a host
 * only steers its own tmux seat. Read oldest first, the order events arrived.
 * Capped at 500 entries, with no expiry.
 *
 * When a broker is chosen (Episode 548), a held steer is the event the seat
 * would have consumed from its subscription. jgwill/Miadi#747.
 */

import os from 'os';
import { Redis } from '@upstash/redis';

const HOST_NAME = os.hostname().split('.')[0].replace(/[^A-Za-z0-9_-]/g, '_') || 'unknown-host';

export const HELD_KEY = `stc:steer:held:${HOST_NAME}`;
const HELD_MAX = 500;

export interface HeldSteer {
  id: string;
  heldAt: string;
  host: string;
  bot: string;
  repository: string;
  subjectKind?: string;
  subjectId?: string;
  /** `issue #562`, `commit 2b3091e`: what a reader recognises. */
  subject: string;
  title?: string;
  author?: string;
  eventType?: string;
  action?: string;
  mentionId?: string;
  triageKey: string;
  chartId?: string;
  /** Debounce identity: bot|repository|discriminator, as steer() uses it. */
  steerKey: string;
  /** The prompt the seat would have received, exactly as it would have been typed. */
  prompt: string;
}

function client(): Redis {
  // Raw strings in and out, so an entry can be removed by the exact value it
  // was stored as.
  return new Redis({
    url: process.env.KV_REST_API_URL!,
    token: process.env.KV_REST_API_TOKEN!,
    automaticDeserialization: false,
  });
}

function parse(raw: unknown): HeldSteer | null {
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as HeldSteer;
  } catch {
    return null;
  }
}

async function rawEntries(redis: Redis): Promise<Array<{ raw: string; entry: HeldSteer }>> {
  const raws = (await redis.lrange(HELD_KEY, 0, -1)) as unknown[];
  return raws
    .map((raw) => ({ raw: raw as string, entry: parse(raw) }))
    .filter((r): r is { raw: string; entry: HeldSteer } => r.entry !== null);
}

/** Push a steer onto the stack, unless the same subject was held inside
 *  `coalesceMs`: one GitHub act fans out into several events, and the
 *  dispatch path coalesces them the same way. */
export async function holdSteer(
  entry: Omit<HeldSteer, 'host'>,
  coalesceMs: number,
): Promise<{ held: true; id: string } | { held: false; coalescedWith?: string; error?: string }> {
  try {
    const redis = client();
    if (coalesceMs > 0) {
      const now = Date.parse(entry.heldAt);
      const prior = (await rawEntries(redis)).find(
        ({ entry: e }) => e.steerKey === entry.steerKey && now - Date.parse(e.heldAt) < coalesceMs,
      );
      if (prior) return { held: false, coalescedWith: prior.entry.id };
    }
    await redis.lpush(HELD_KEY, JSON.stringify({ ...entry, host: HOST_NAME }));
    await redis.ltrim(HELD_KEY, 0, HELD_MAX - 1);
    return { held: true, id: entry.id };
  } catch (error) {
    return { held: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Every held steer, oldest first. */
export async function listHeld(): Promise<HeldSteer[]> {
  return (await rawEntries(client())).map((r) => r.entry).reverse();
}

/** Mark held steers done, which removes them: the named ids, or every one
 *  when `ids` is "all". Returns what was removed, oldest first. */
export async function markHeldDone(ids: string[] | 'all'): Promise<HeldSteer[]> {
  const redis = client();
  const done: HeldSteer[] = [];
  for (const { raw, entry } of await rawEntries(redis)) {
    if (ids !== 'all' && !ids.includes(entry.id)) continue;
    // LREM answers how many it removed: 0 means another reader marked it first.
    if ((await redis.lrem(HELD_KEY, 1, raw)) > 0) done.push(entry);
  }
  return done.reverse();
}
