// GET /api/voice/messages/unlistened → { count, messages }.
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await requireApiAccess(req); // jgwill/Miadi#712
  if (denied) return denied;
  const { count, messages } = await getLedger().unlistened();
  return NextResponse.json({ count, messages });
}
