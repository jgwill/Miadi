import { NextResponse } from "next/server";
import { requireIdentity } from "@/lib/identity";
import { CLIENT_PROFILES, PARTICIPATION_PROFILES } from "@/lib/research-participant";

export const runtime = "nodejs";

/** The participation profiles and client profiles a seat and its grants are made from (jgwill/Miadi#976). */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  return NextResponse.json({ profiles: PARTICIPATION_PROFILES, client_profiles: CLIENT_PROFILES }, { headers: { "cache-control": "no-store" } });
}
