import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { listConversations, whereOf } from "@/lib/memory-conversation-doors";
import { refusalOf } from "@/lib/memory-conversations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The conversations a person keeps with the circles' memory, for one place
 * (jgwill/Miadi#690, jgwill/medicine-wheel#174).
 *
 *   GET ?ceremony=<id>   the reader's own conversations opened in that ceremony, and those shared in it
 *   GET ?desk=<episode>  the author's conversations opened at that episode's desk
 *   GET                  every conversation the reader holds (home), each with where it was opened
 *
 * Each row says what the reader may do with it from that place (`can`) and
 * where it is continued (`opened.href`). `me` is the reader's wheel id, or null
 * for a legacy shared token, which keeps no conversation. The logic is in
 * lib/memory-conversation-doors.ts, which the desk's own door shares.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const out = await listConversations(gate.identity, whereOf(new URL(request.url), true)!);
    return NextResponse.json(out.body, { status: out.status, headers: { "cache-control": "no-store" } });
  } catch (err) {
    const refused = refusalOf(err);
    if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status });
    return wheelFailure(err, "memory conversations");
  }
}
