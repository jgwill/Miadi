// GET /api/voice/agents → persona map keyed by id (data-api-contracts.md).
// Serves an empty map cleanly when no personas exist.
import { NextResponse } from "next/server";
import { ASSEMBLY_PERSONAS } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(ASSEMBLY_PERSONAS ?? {});
}
