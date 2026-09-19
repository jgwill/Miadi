import { requireApiAccess } from "@/lib/api-access"
/**
 * STC Triage read path — the return road.
 *
 * `scripts/stc-triage-key.sh` writes what a seat concluded into `stc:triage:*`,
 * and until now nothing read it back. The steering layer was a road that worked
 * in one direction: a mention went out to a tmux pane, the seat recorded its
 * verdict, and the only way to see that verdict was to know the key by heart.
 *
 * Why this is a route of its own rather than a call into `/api/scan`: that
 * reader is bounded by `lib/scan-allowlist.ts`, whose prefix list deliberately
 * does not include `stc:` — asking it for `stc:triage:*` gets the pattern
 * clamped to a namespace the caller never asked about. Triage owns its own
 * namespace on the write side; it reads through its own door too.
 *
 * GET /api/stc/triage
 *   ?repository=jgwill/Miadi   filter by repo slug (the `/`-to-`-` form is
 *                              accepted too, since that is what the key holds)
 *   ?bot=stcissue              filter by seat
 *   ?issue=562                 filter by the discriminator
 *   ?limit=50                  default 50, max 200
 *
 * Ref: jgwill/Miadi#549 · miadisabelle/workspace#62 (the return path)
 */

import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { STEER_BOTS, type SteerBotName } from '@/lib/stc/steering';
import { trace } from '@/lib/tracer';

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

/** The write side slugs `/` to `-` and truncates to 60 chars (steering.ts
 *  `slug()`); accept either form so a caller can pass the repo as they say it. */
function repositorySlug(value: string): string {
  return value
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export interface TriageEntry {
  key: string;
  repository: string;
  bot: SteerBotName | string;
  discriminator: string;
  /** Parsed when the seat wrote JSON as instructed; null when it wrote prose. */
  value: Record<string, unknown> | null;
  /** Always present — the untouched stored string, so nothing is lost to a
   *  parse failure. A seat that answered in prose still answered. */
  raw: string;
  ttlSeconds: number | null;
}

/** `stc:triage:<repo-slug>:<bot>:<discriminator>` — the discriminator may itself
 *  contain colons (a mention id does), so split from the left and rejoin. */
function parseKey(key: string): Omit<TriageEntry, 'value' | 'raw' | 'ttlSeconds'> | null {
  const parts = key.split(':');
  if (parts.length < 5 || parts[0] !== 'stc' || parts[1] !== 'triage') return null;
  return {
    key,
    repository: parts[2],
    bot: parts[3],
    discriminator: parts.slice(4).join(':'),
  };
}

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const repository = searchParams.get('repository');
  const bot = searchParams.get('bot');
  const issue = searchParams.get('issue');

  const limitRaw = Number.parseInt(searchParams.get('limit') || '50', 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 50;

  if (bot && !STEER_BOTS.includes(bot as SteerBotName)) {
    return NextResponse.json(
      { error: `unknown bot "${bot}" — expected one of ${STEER_BOTS.join(', ')}` },
      { status: 400 },
    );
  }

  // Build the narrowest match the filters allow, so a repo-scoped read does not
  // walk the whole namespace.
  const pattern = [
    'stc:triage',
    repository ? repositorySlug(repository) : '*',
    bot || '*',
    issue ? `${issue}*` : '*',
  ].join(':');

  try {
    const keys: string[] = [];
    let cursor = '0';
    // Bound the walk: SCAN can return an empty page with a live cursor, so cap
    // the rounds rather than trusting the cursor alone to terminate.
    for (let round = 0; round < 50; round++) {
      const [next, batch] = (await redis.scan(cursor, { match: pattern, count: 200 })) as [
        string,
        string[],
      ];
      keys.push(...batch);
      cursor = String(next);
      if (cursor === '0' || keys.length >= limit * 4) break;
    }

    const unique = Array.from(new Set(keys)).sort();
    const selected = unique.slice(0, limit);

    const entries: TriageEntry[] = [];
    for (const key of selected) {
      const parsed = parseKey(key);
      if (!parsed) continue;

      const [stored, ttl] = await Promise.all([redis.get(key), redis.ttl(key)]);
      if (stored === null || stored === undefined) continue;

      const raw = typeof stored === 'string' ? stored : JSON.stringify(stored);
      let value: Record<string, unknown> | null = null;
      if (typeof stored === 'object') {
        value = stored as Record<string, unknown>;
      } else {
        try {
          const candidate = JSON.parse(raw);
          if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
            value = candidate as Record<string, unknown>;
          }
        } catch {
          // Prose, not JSON. `raw` carries it; `value` stays null on purpose.
        }
      }

      entries.push({
        ...parsed,
        value,
        raw,
        ttlSeconds: typeof ttl === 'number' && ttl >= 0 ? ttl : null,
      });
    }

    return NextResponse.json({
      success: true,
      pattern,
      count: entries.length,
      truncated: unique.length > selected.length,
      filters: { repository, bot, issue, limit },
      entries,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.triage.read.error', { pattern, error: message });
    return NextResponse.json(
      { error: 'Failed to read triage keys', message, pattern },
      { status: 500 },
    );
  }
}
