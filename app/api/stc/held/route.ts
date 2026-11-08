import { requireApiAccess } from "@/lib/api-access"
/**
 * Steers held while the fire is banked — lib/stc/held-steers.ts.
 *
 * GET  /api/stc/held                     every held steer, oldest first, with
 *                                        the fire's state (reader)
 * POST /api/stc/held {"done":["steer_…"]}  mark those done, which removes them (writer)
 * POST /api/stc/held {"done":"all"}       mark every one done
 *
 * The seat reads this through scripts/stc-held.sh when a person asks it to,
 * and marks a steer done after its work, so a read that fails loses nothing.
 * Ref: jgwill/Miadi#747
 */

import { NextResponse } from 'next/server';
import { readForgeOpen } from '@/lib/forge-state';
import { listHeld, markHeldDone } from '@/lib/stc/held-steers';

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const [held, forge] = await Promise.all([listHeld(), readForgeOpen()]);
    return NextResponse.json({ success: true, fireLit: forge.open, count: held.length, held });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  let body: { done?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'body must be JSON' }, { status: 400 });
  }
  const asked = body.done;
  const ids =
    asked === 'all' ? 'all'
    : Array.isArray(asked) && asked.length && asked.every((t) => typeof t === 'string') ? (asked as string[])
    : null;
  if (!ids) {
    return NextResponse.json(
      { success: false, error: 'done must be "all" or a non-empty list of held ids' },
      { status: 400 },
    );
  }
  try {
    const done = await markHeldDone(ids);
    return NextResponse.json({ success: true, count: done.length, done });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
