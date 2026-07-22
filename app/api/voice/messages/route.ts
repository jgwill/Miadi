// GET /api/voice/messages → the full manifest { messages: [] }.
import { NextResponse } from "next/server";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const manifest = await getLedger().read();
  return NextResponse.json(manifest);
}
