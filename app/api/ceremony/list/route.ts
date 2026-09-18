import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * Ceremony List API — GET (list/filter) & POST (create)
 *
 * Reads and writes ceremonies through `@medicine-wheel/storage-provider` over
 * the one shared `.mw/store` (jsonl by default) — the SAME store the Medicine
 * Wheel app (`:3339`) and the MW MCP use. This retired the orphan Upstash-Redis
 * shadow (`lib/medicine-wheel-store.ts`) for this route.
 */

import { NextRequest, NextResponse } from 'next/server';
import type {
  DirectionName,
  CeremonyType,
  CeremonyLog,
} from '@medicine-wheel/ontology-core';
import { getMwStore } from '@/lib/mw-store';

// Ceremony persistence is filesystem-backed; keep this route on the Node runtime.
export const runtime = 'nodejs';

const VALID_DIRECTIONS: DirectionName[] = ['east', 'south', 'west', 'north'];
const VALID_TYPES: CeremonyType[] = [
  'smudging',
  'talking_circle',
  'spirit_feeding',
  'opening',
  'closing',
];

/** The wheel's canonical ceremony id: `ceremony:<ms>:<rand>` (MW MCP ceremony-lifecycle.ts mints the same). */
const CEREMONY_ID = /^ceremony:\d+:[a-z0-9]{4,12}$/;
function mintCeremonyId(): string {
  return `ceremony:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;
}

// ── GET /api/ceremony/list ──────────────────────────────────────────────────
// Query params:
//   ?direction=east        — filter by direction
//   ?type=opening           — filter by ceremony type
//   ?id=ceremony-123        — fetch single ceremony by ID
//   ?limit=20               — max results (default 50)
//   ?timeline=true          — return in timeline order (default)

export async function GET(request: NextRequest) {
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  try {
    const store = await getMwStore();
    const { searchParams } = new URL(request.url);
    const direction = searchParams.get('direction') as DirectionName | null;
    const type = searchParams.get('type') as CeremonyType | null;
    const id = searchParams.get('id');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 200);
    const timeline = searchParams.get('timeline') !== 'false';

    // Single ceremony by ID
    if (id) {
      const ceremony = await store.getCeremony(id);
      if (!ceremony) {
        return NextResponse.json({ error: `Ceremony '${id}' not found` }, { status: 404 });
      }
      return NextResponse.json({ ceremony });
    }

    let ceremonies: CeremonyLog[];

    if (direction) {
      if (!VALID_DIRECTIONS.includes(direction)) {
        return NextResponse.json(
          { error: `Invalid direction. Must be one of: ${VALID_DIRECTIONS.join(', ')}` },
          { status: 400 }
        );
      }
      ceremonies = await store.getCeremoniesByDirection(direction);
    } else if (type) {
      if (!VALID_TYPES.includes(type)) {
        return NextResponse.json(
          { error: `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` },
          { status: 400 }
        );
      }
      ceremonies = await store.getCeremoniesByType(type);
    } else if (timeline) {
      ceremonies = await store.getCeremoniesTimeline(limit);
    } else {
      ceremonies = await store.getAllCeremonies(limit);
    }

    return NextResponse.json({
      ceremonies: ceremonies.slice(0, limit),
      count: ceremonies.length,
      filters: {
        ...(direction && { direction }),
        ...(type && { type }),
        limit,
      },
    });
  } catch (err) {
    console.error('[ceremony/list] GET error:', err);
    return NextResponse.json(
      { error: 'Failed to list ceremonies' },
      { status: 500 }
    );
  }
}

// ── POST /api/ceremony/list ─────────────────────────────────────────────────
// Body: CeremonyLog JSON (type, direction, participants, etc.). The id is the
// store's: minted here in the wheel's canonical shape `ceremony:<ms>:<rand>`,
// the same the MW MCP `mw_ceremony_open` mints. A caller may pass an id only
// in that shape; anything else is refused so no second id shape enters the store.

export async function POST(request: NextRequest) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  try {
    const store = await getMwStore();
    const body = await request.json();

    // Validate required fields
    const { type, direction, participants, medicines_used, intentions, timestamp } = body;

    if (body.id !== undefined && !(typeof body.id === 'string' && CEREMONY_ID.test(body.id))) {
      return NextResponse.json(
        { error: 'Invalid "id". Omit it, or pass one shaped ceremony:<ms>:<rand>' },
        { status: 400 }
      );
    }
    const id: string = body.id ?? mintCeremonyId();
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

    const ceremony: CeremonyLog = {
      id,
      type,
      direction,
      participants: Array.isArray(participants) ? participants : [],
      medicines_used: Array.isArray(medicines_used) ? medicines_used : [],
      intentions: Array.isArray(intentions) ? intentions : [],
      timestamp: timestamp ?? new Date().toISOString(),
      research_context: body.research_context,
      relations_honored: Array.isArray(body.relations_honored)
        ? body.relations_honored
        : undefined,
    };

    await store.logCeremony(ceremony);

    return NextResponse.json({ created: ceremony }, { status: 201 });
  } catch (err) {
    console.error('[ceremony/list] POST error:', err);
    return NextResponse.json(
      { error: 'Failed to create ceremony' },
      { status: 500 }
    );
  }
}
