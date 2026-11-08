import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { changeConversation, readConversation, removeConversation, whereOf, type DoorAnswer } from "@/lib/memory-conversation-doors";
import { refusalOf } from "@/lib/memory-conversations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * One conversation with the circles' memory (jgwill/Miadi#690, jgwill/medicine-wheel#174).
 *
 *   GET ?ceremony=|?desk=  every turn, as this reader sees it from that place: a quote from a circle
 *                          they do not sit in shows that circle's name only; `can.reply` says whether
 *                          they may continue it there
 *   PATCH { title?, shared_in? }  the holder renames it, shares it in a ceremony they sit in, or stops sharing it (null)
 *   DELETE                 the holder removes it; a shared conversation is unshared first
 *
 * A conversation shared nowhere is read by its holder only; one shared in a
 * ceremony by whoever may read that ceremony.
 */
const send = (out: DoorAnswer) => NextResponse.json(out.body, { status: out.status, headers: { "cache-control": "no-store" } });

function failure(err: unknown, where: string) {
  const refused = refusalOf(err);
  if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status });
  return wheelFailure(err, where);
}

export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    return send(await readConversation(gate.identity, decodeURIComponent((await context.params).id), whereOf(new URL(request.url), true)));
  } catch (err) {
    return failure(err, "memory conversation");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    return send(await changeConversation(gate.identity, decodeURIComponent((await context.params).id), await request.json().catch(() => null), whereOf(new URL(request.url), true)));
  } catch (err) {
    return failure(err, "memory conversation change");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    return send(await removeConversation(gate.identity, decodeURIComponent((await context.params).id)));
  } catch (err) {
    return failure(err, "memory conversation removal");
  }
}
