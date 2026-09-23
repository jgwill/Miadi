import { requireApiAccess } from "@/lib/api-access"
/**
 * Ceremony List API — GET (list/filter) & POST (create)
 *
 * The store is the chronicle medicine wheel at `MIADI_CHRONICLE_MW_URL`
 * (decided on episode 349, `ceremony-store`, 2026-09-18), reached through
 * `@medicine-wheel/client` (0.14.0). The wheel mints every id. The episode
 * binding is the record's typed `episode_path`. jgwill/Miadi#647 steps 6–7.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { DirectionName, CeremonyType } from '@medicine-wheel/ontology-core';
import { episodeOf, closingOf } from '@medicine-wheel/client';
import { wheel } from '@/lib/wheel';
import { identityOf, requireIdentity, wheelFailure } from '@/lib/identity';
import { canReadCeremony, ceremonyReader } from '@/lib/ceremony-access';
import { writeCeremonyNote } from '@/lib/chronicle-vessel';
import { EPISODE_PATH } from '@/lib/episode-wheel';
import { circleFromNode } from '@medicine-wheel/community-identity';
import { episodeTitle } from '@/lib/episode-title';
import { episodeNumber } from '@/lib/ceremony-view';

export const runtime = 'nodejs';

const VALID_DIRECTIONS: DirectionName[] = ['east', 'south', 'west', 'north'];
const VALID_TYPES: CeremonyType[] = ['smudging', 'talking_circle', 'spirit_feeding', 'opening', 'closing'];

// ── GET /api/ceremony/list ──────────────────────────────────────────────────
//   ?direction=east          — filter by direction
//   ?type=opening            — filter by ceremony type
//   ?episode_path=<dir name> — ceremonies bound to one episode
//   ?circle_id=<node id>     — ceremonies held in one circle
//   ?closes=<ceremony id>    — the closing of one ceremony, if any
//   ?id=<id>                 — one ceremony
//   ?limit=20|all            — default 50

export async function GET(request: NextRequest) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const { searchParams } = new URL(request.url);
    const direction = searchParams.get('direction') as DirectionName | null;
    const type = searchParams.get('type') as CeremonyType | null;
    const episodePath = searchParams.get('episode_path');
    const circleId = searchParams.get('circle_id');
    const closes = searchParams.get('closes');
    const id = searchParams.get('id');
    const rawLimit = searchParams.get('limit');
    const limit: number | 'all' = rawLimit === 'all' ? 'all' : Math.min(Math.max(parseInt(rawLimit ?? '50', 10) || 50, 1), 500);

    if (id) {
      const ceremony = await wheel().ceremonies.get(id);
      if (!ceremony) return NextResponse.json({ error: `Ceremony '${id}' not found` }, { status: 404 });
      if (!(await canReadCeremony(gate.identity, ceremony))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      return NextResponse.json({ ceremony, episode: episodeOf(ceremony), closes: closingOf(ceremony) });
    }
    if (direction && !VALID_DIRECTIONS.includes(direction)) {
      return NextResponse.json({ error: `Invalid direction. Must be one of: ${VALID_DIRECTIONS.join(', ')}` }, { status: 400 });
    }
    if (type && !VALID_TYPES.includes(type)) {
      return NextResponse.json({ error: `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` }, { status: 400 });
    }
    if (episodePath && !EPISODE_PATH.test(episodePath)) {
      return NextResponse.json({ error: 'Invalid episode_path' }, { status: 400 });
    }

    const page = await wheel().ceremonies.list({
      direction: direction ?? undefined,
      type: type ?? undefined,
      episode_path: episodePath ?? undefined,
      circle_id: circleId ?? undefined,
      closes: closes ?? undefined,
      limit,
    });

    const canRead = ceremonyReader(gate.identity);
    const visible = await Promise.all(page.items.map(async ceremony =>
      await canRead(ceremony) ? ceremony : null));
    const ceremonies = visible.filter((ceremony): ceremony is NonNullable<typeof ceremony> => ceremony !== null);
    const privileged = Boolean(gate.identity.system) || gate.identity.person.role === 'admin';
    const { episodes, circles } = await contextOf(ceremonies);
    return NextResponse.json({
      ceremonies,
      count: ceremonies.length,
      episodes,
      circles,
      ...(privileged && page.total !== undefined ? { total: page.total } : {}),
      ...(privileged && page.matched !== undefined ? { matched: page.matched } : {}),
      truncated: page.truncated,
      store: 'chronicle-wheel',
      ...(page.provider ? { provider: page.provider } : {}),
      filters: { ...(direction && { direction }), ...(type && { type }), ...(episodePath && { episode_path: episodePath }), ...(circleId && { circle_id: circleId }), ...(closes && { closes }), limit },
    });
  } catch (err) {
    return wheelFailure(err, 'ceremony list');
  }
}

/**
 * What a ceremony card needs to say what the ceremony is about: the title of
 * each episode the listed ceremonies are bound to, and the name of each circle
 * they were held in. Only ceremonies this reader may read are asked about, so
 * nothing is named that the reader could not already reach. Best-effort: a
 * title or name that cannot be read is left out, never an error.
 */
async function contextOf(ceremonies: readonly { episode_path?: string; circle_id?: string }[]) {
  const paths = [...new Set(ceremonies.map(c => c.episode_path).filter((p): p is string => !!p && EPISODE_PATH.test(p)))];
  const circleIds = new Set(ceremonies.map(c => c.circle_id).filter((id): id is string => !!id));

  const episodes: Record<string, { number?: number; title?: string }> = {};
  await Promise.all(paths.map(async path => {
    const n = episodeNumber(path);
    const title = await episodeTitle(path);
    episodes[path] = { ...(n ? { number: Number(n) } : {}), ...(title ? { title } : {}) };
  }));

  const circles: Record<string, { name: string }> = {};
  if (circleIds.size > 0) {
    try {
      const nodes = await wheel().nodes.list({ type: 'circle', limit: 'all' });
      for (const node of nodes.items) {
        const circle = circleFromNode(node);
        if (circle && circleIds.has(circle.id)) circles[circle.id] = { name: circle.name };
      }
    } catch {
      // Names are a courtesy; the list stands without them.
    }
  }
  return { episodes, circles };
}

// ── POST /api/ceremony/list ─────────────────────────────────────────────────
// Body: { type, direction, participants?, medicines_used?, intentions?,
//         research_context?, relations_honored?, episode_path?, circle_id? }
// The wheel mints the id; a body carrying `id` is accepted and ignored
// (`id_ignored`). When the caller is a signed-in person, they are recorded
// among the participants and as the relation honoured.

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();
    const { type, direction, participants, medicines_used, intentions, timestamp } = body;
    const ignoredId = typeof body.id === 'string' && body.id ? body.id : undefined;

    if (!type || !VALID_TYPES.includes(type)) {
      return NextResponse.json({ error: `Invalid "type". Must be one of: ${VALID_TYPES.join(', ')}` }, { status: 400 });
    }
    if (!direction || !VALID_DIRECTIONS.includes(direction)) {
      return NextResponse.json({ error: `Invalid "direction". Must be one of: ${VALID_DIRECTIONS.join(', ')}` }, { status: 400 });
    }
    const episodePath = typeof body.episode_path === 'string' && body.episode_path ? body.episode_path : undefined;
    if (episodePath !== undefined && !EPISODE_PATH.test(episodePath)) {
      return NextResponse.json({ error: 'Invalid "episode_path"' }, { status: 400 });
    }

    const who = await identityOf(request).catch(() => null);
    const me = who && !who.system ? who.person : null;
    const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);
    const participantList = list(participants);
    if (me && !participantList.includes(me.id) && !participantList.includes(me.name)) participantList.push(me.id);

    const created = await wheel().ceremonies.create({
      type,
      direction,
      participants: participantList,
      medicines_used: list(medicines_used),
      intentions: list(intentions),
      ...(typeof timestamp === 'string' ? { timestamp } : {}),
      ...(typeof body.research_context === 'string' && body.research_context.trim() ? { research_context: body.research_context } : {}),
      relations_honored: Array.from(new Set([...list(body.relations_honored), ...(me ? [me.id] : [])])),
      ...(episodePath ? { episode_path: episodePath } : {}),
      ...(typeof body.circle_id === 'string' && body.circle_id ? { circle_id: body.circle_id } : {}),
      source: 'miadi:/api/ceremony/list',
    });

    const note = episodePath ? await writeCeremonyNote(episodePath, created, { openedBy: me?.name }) : null;

    return NextResponse.json(
      {
        created,
        episode: episodeOf(created),
        store: 'chronicle-wheel',
        ...(note ? { note } : {}),
        ...(ignoredId ? { id_ignored: ignoredId, note_id: 'the chronicle wheel mints the id' } : {}),
      },
      { status: 201 },
    );
  } catch (err) {
    return wheelFailure(err, 'ceremony create');
  }
}
