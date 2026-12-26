import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * GET /api/participations?session_id=<id> — the ceremonies one session takes part in, read from the session's side
 * (jgwill/Miadi#1124). The other side is `GET /api/ceremony/<id>/participations`.
 *
 * It answers only the participations of ceremonies the caller may read, and says nothing of the others, not even
 * that there are some: a session's work can be open to someone while a circle it speaks in is not.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId) return NextResponse.json({ error: "session_id is required: the session whose ceremonies are asked" }, { status: 400, headers: NO_STORE });
  try {
    const { items } = await wheel().participations.list({ session_id: sessionId, limit: "all" });
    const reads = ceremonyReader(gate.identity, { agentView: true });
    const ids = [...new Set(items.map((one) => one.ceremony_id))];
    const open = new Map(
      await Promise.all(
        ids.map(async (id) => {
          const ceremony = await wheel().ceremonies.get(id);
          return [id, ceremony !== null && ceremony !== undefined && (await reads(ceremony))] as const;
        }),
      ),
    );
    const participations = items.filter((one) => open.get(one.ceremony_id));
    return NextResponse.json({ session_id: sessionId, participations, count: participations.length }, { headers: NO_STORE });
  } catch (err) {
    return wheelFailure(err, "session participations");
  }
}
