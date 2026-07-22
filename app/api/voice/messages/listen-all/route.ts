// POST /api/voice/messages/listen-all → mark all listened → { ok:true, marked:N }.
import { NextResponse } from "next/server";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const marked = await getLedger().markAll();
  return NextResponse.json({ ok: true, marked });
}
