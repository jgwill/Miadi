// GET /api/voice/messages/unlistened → { count, messages }.
import { NextResponse } from "next/server";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { count, messages } = await getLedger().unlistened();
  return NextResponse.json({ count, messages });
}
