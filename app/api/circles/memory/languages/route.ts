import { NextResponse } from "next/server";
import { requireIdentity } from "@/lib/identity";
import { languageChoices } from "@/lib/memory-language";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The languages the circles' memory may answer this reader in, and the one a
 * new question starts in: their profile's, else the platform's. The languages
 * are offered in /admin → Config; the rule is lib/memory-language.ts.
 * jgwill/Miadi#1013
 *
 *   GET /api/circles/memory/languages
 *   → { languages: [{ tag, name, native }], default, source: profile|platform, platform_default, profile }
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  return NextResponse.json(await languageChoices(gate.identity), { headers: { "cache-control": "no-store" } });
}
