import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * Ceremony List API — GET (list/filter) & POST (create)
 *
 * The store is the chronicle medicine wheel at `MIADI_CHRONICLE_MW_URL`
 * (decided on episode 349, `ceremony-store`, 2026-09-18) — the same store the
 * chronicle rooms, the MW MCP and gmtermux read. This route no longer touches
 * this repo's local `.mw/store` jsonl for ceremonies; the wheel mints every id.
 * jgwill/Miadi#647 step 6.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { DirectionName, CeremonyType } from '@medicine-wheel/ontology-core';
import {
  ChronicleWheelError,
  chronicleWheel,
  episodeBindingContext,
  parseEpisodeBinding,
} from '@/lib/chronicle-wheel';

export const runtime = 'nodejs';

const VALID_DIRECTIONS: DirectionName[] = ['east', 'south', 'west', 'north'];
const VALID_TYPES: CeremonyType[] = [
  'smudging',
  'talking_circle',
  'spirit_feeding',
  'opening',
  'closing',
];

/** Episode directory names are `YYYY-MM-DD-episode-NNN-slug`; nothing else may bind. */
const EPISODE_PATH = /^\d{4}-\d{2}-\d{2}-episode-\d{3,}-[a-z0-9-]+$/;

function wheelFailure(where: string, err: unknown): NextResponse {
  if (err instanceof ChronicleWheelError) {
    console.error(`[ceremony/list] ${where}: ${err.message}`);
    return NextResponse.json(
      { error: err.message, store: 'chronicle-wheel' },
      { status: err.status }
    );
  }
  console.error(`[ceremony/list] ${where} error:`, err);
  return NextResponse.json({ error: `Failed to ${where} ceremonies` }, { status: 500 });
}

// ── GET /api/ceremony/list ──────────────────────────────────────────────────
// Query params:
//   ?direction=east          — filter by direction
//   ?type=opening            — filter by ceremony type
//   ?episode_path=<dir name> — ceremonies bound to one episode
//   ?id=<uuid>               — fetch single ceremony by ID
//   ?limit=20                — max results (default 50, max 500)

export async function GET(request: NextRequest) {
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const direction = searchParams.get('direction') as DirectionName | null;
    const type = searchParams.get('type') as CeremonyType | null;
    const episodePath = searchParams.get('episode_path');
    const id = searchParams.get('id');
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') ?? '50', 10) || 50, 1), 500);

    if (id) {
      const ceremony = await chronicleWheel().ceremonies.get(id);
      if (!ceremony) {
        return NextResponse.json({ error: `Ceremony '${id}' not found` }, { status: 404 });
      }
      return NextResponse.json({ ceremony, episode: parseEpisodeBinding(ceremony.research_context) });
    }

    if (direction && !VALID_DIRECTIONS.includes(direction)) {
      return NextResponse.json(
        { error: `Invalid direction. Must be one of: ${VALID_DIRECTIONS.join(', ')}` },
        { status: 400 }
      );
    }
    if (type && !VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` },
        { status: 400 }
      );
    }
    if (episodePath && !EPISODE_PATH.test(episodePath)) {
      return NextResponse.json({ error: 'Invalid episode_path' }, { status: 400 });
    }

    const page = await chronicleWheel().ceremonies.list({
      direction: direction ?? undefined,
      type: type ?? undefined,
      episode_path: episodePath ?? undefined,
      limit,
    });

    return NextResponse.json({
      ceremonies: page.items.slice(0, limit),
      count: page.items.length,
      ...(page.total !== undefined ? { total: page.total } : {}),
      ...(page.truncated !== undefined ? { truncated: page.truncated } : {}),
      ...(page.matched !== undefined ? { matched: page.matched } : {}),
      store: 'chronicle-wheel',
      ...(page.provider ? { provider: page.provider } : {}),
      filters: {
        ...(direction && { direction }),
        ...(type && { type }),
        ...(episodePath && { episode_path: episodePath }),
        limit,
      },
    });
  } catch (err) {
    return wheelFailure('list', err);
  }
}

// ── POST /api/ceremony/list ─────────────────────────────────────────────────
// Body: { type, direction, participants?, medicines_used?, intentions?,
//         research_context?, relations_honored?, episode_path?, episode_number? }
// The wheel mints the id. A body carrying `id` (the MCP `ceremony_create` tool
// still sends one) is accepted and the id is ignored, reported back as
// `id_ignored`, so no second id grammar enters the store. `episode_path` binds
// the ceremony to an episode in the shape gmtermux reads (`research_context`
// JSON); it cannot be combined with a free-text `research_context`.

export async function POST(request: NextRequest) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json();
    const { type, direction, participants, medicines_used, intentions, timestamp } = body;

    const ignoredId = typeof body.id === 'string' && body.id ? body.id : undefined;
    if (!type || !VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: `Invalid "type". Must be one of: ${VALID_TYPES.join(', ')}` },
        { status: 400 }
      );
    }
    if (!direction || !VALID_DIRECTIONS.includes(direction)) {
      return NextResponse.json(
        { error: `Invalid "direction". Must be one of: ${VALID_DIRECTIONS.join(', ')}` },
        { status: 400 }
      );
    }

    let researchContext: string | undefined =
      typeof body.research_context === 'string' && body.research_context.trim()
        ? body.research_context
        : undefined;

    if (body.episode_path !== undefined) {
      if (typeof body.episode_path !== 'string' || !EPISODE_PATH.test(body.episode_path)) {
        return NextResponse.json({ error: 'Invalid "episode_path"' }, { status: 400 });
      }
      if (researchContext !== undefined) {
        return NextResponse.json(
          { error: '"episode_path" and "research_context" cannot both be given; the binding owns research_context' },
          { status: 400 }
        );
      }
      const fromName = Number(body.episode_path.match(/-episode-(\d+)-/)?.[1]);
      const episodeNumber =
        typeof body.episode_number === 'number' ? body.episode_number : Number.isFinite(fromName) ? fromName : undefined;
      researchContext = episodeBindingContext({
        episode_path: body.episode_path,
        episode_number: episodeNumber,
        source: 'miadi:/api/ceremony/list',
      });
    }

    const created = await chronicleWheel().ceremonies.create({
      type,
      direction,
      participants: Array.isArray(participants) ? participants : [],
      medicines_used: Array.isArray(medicines_used) ? medicines_used : [],
      intentions: Array.isArray(intentions) ? intentions : [],
      ...(typeof timestamp === 'string' ? { timestamp } : {}),
      research_context: researchContext,
      relations_honored: Array.isArray(body.relations_honored) ? body.relations_honored : undefined,
    });

    return NextResponse.json(
      {
        created,
        episode: parseEpisodeBinding(created.research_context),
        store: 'chronicle-wheel',
        ...(ignoredId ? { id_ignored: ignoredId, note: 'the chronicle wheel mints the id' } : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    return wheelFailure('create', err);
  }
}
