import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyHeadline } from "@/lib/ceremony-view";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

const SCOPES = ["ceremony", "circle", "subject", "mine"] as const;
type Scope = (typeof SCOPES)[number];
const MAX_QUESTION = 2000;

/**
 * Ask the wheel's memory a question from inside a ceremony. The answer reaches
 * this ceremony, its circle, every ceremony held about the same subject (a
 * review, a PDE), or every circle the asker sits in, and nothing else.
 *
 * Miadi decides which ceremonies the asker may reach, by the same read rule as
 * the ceremony page (`lib/ceremony-access.ts`), and hands the wheel that list
 * as the scope. The wheel asks its memory provider within it and answers with
 * wheel records (jgwill/medicine-wheel#149). Miadi holds no provider address.
 * jgwill/Miadi#690
 *
 * Asking is the permission `ask_memory`, given one person at a time from /admin
 * (admins hold it through their role). jgwill/Miadi#698
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "ask_memory" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  if (question.length > MAX_QUESTION) return NextResponse.json({ error: `A question holds at most ${MAX_QUESTION} characters` }, { status: 400 });
  const scope: Scope = SCOPES.includes(body?.scope) ? body.scope : "ceremony";

  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const canRead = ceremonyReader(gate.identity);
    if (!(await canRead(ceremony))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    let reach = [ceremony];
    if (scope === "circle") {
      if (!ceremony.circle_id) return NextResponse.json({ error: "This ceremony is held in no circle" }, { status: 400 });
      reach = await keep((await wheel().ceremonies.list({ circle_id: ceremony.circle_id, limit: "all" })).items, canRead);
    } else if (scope === "subject") {
      if (!ceremony.subject_id) return NextResponse.json({ error: "This ceremony is held about no subject" }, { status: 400 });
      reach = await keep((await wheel().ceremonies.list({ subject_id: ceremony.subject_id, limit: "all" })).items, canRead);
    } else if (scope === "mine") {
      reach = await keep((await wheel().ceremonies.list({ limit: "all" })).items, ceremonyReader(gate.identity, { seatOnly: true }));
    }
    const held = new Map(reach.map((c) => [c.id, c]));

    const out = await wheel().memory.ask({ question, scope: { ceremonies: [...held.keys()] }, reasoning_level: "low", limit: 8 });

    return NextResponse.json(
      {
        mode: out.mode,
        answer: out.answer ?? null,
        note: out.note ?? null,
        scope,
        reached: reach.length,
        sources: out.sources.map((s) => {
          const ceremonyOf = s.ceremony_id ? held.get(s.ceremony_id) : undefined;
          return {
            id: `${s.provider}:${s.wheel_id}`,
            kind: s.wheel_kind,
            speaker: s.speaker_name ?? s.speaker ?? "",
            speaker_kind: s.speaker_kind ?? null,
            content: s.excerpt,
            created_at: s.at ?? null,
            provider: s.provider,
            ceremony: ceremonyOf ? { id: ceremonyOf.id, title: ceremonyHeadline(ceremonyOf).title, timestamp: ceremonyOf.timestamp } : null,
          };
        }),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "ceremony memory");
  }
}

async function keep<T>(items: readonly T[], allowed: (item: T) => Promise<boolean>): Promise<T[]> {
  const verdicts = await Promise.all(items.map(allowed));
  return items.filter((_, i) => verdicts[i]);
}
