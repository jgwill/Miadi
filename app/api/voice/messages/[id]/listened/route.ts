import { requireApiAccess } from "@/lib/api-access"
// POST /api/voice/messages/:id/listened → mark one listened.
// { ok:true, message } | 404 { error:"Message not found" }.
import { NextResponse } from "next/server";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request,
  { params }: { params: Promise<{ id: string }> },) {
  const denied = await requireApiAccess(_req, { write: true });
  if (denied) return denied;
  const { id } = await params;
  const message = await getLedger().markListened(id);
  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, message });
}
