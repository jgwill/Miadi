import { NextResponse } from "next/server";
import { HonchoClientError, WHEEL_PEER, askWithin, honchoIdFor, sessionIdForCeremony } from "@medicine-wheel/honcho";
import { personFromNode } from "@medicine-wheel/community-identity";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyHeadline } from "@/lib/ceremony-view";
import { memory, wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

const SCOPES = ["ceremony", "circle", "mine"] as const;
type Scope = (typeof SCOPES)[number];
const MAX_QUESTION = 2000;

/**
 * Ask the wheel's memory a question from inside a ceremony. The answer reaches
 * this ceremony, this circle, or every circle the asker sits in, and nothing
 * else: the ceremonies are chosen here by the same read rule as the ceremony
 * page (`lib/ceremony-access.ts`), and `askWithin` confines Honcho to their
 * sessions. On a Honcho that cannot confine its reasoning, the answer is the
 * closest turns only (`mode: "search"`). jgwill/Miadi#690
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
  const honcho = memory();
  if (!honcho) return NextResponse.json({ error: "The wheel's memory is not configured on this server (HONCHO_URL)" }, { status: 503 });

  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const canRead = ceremonyReader(gate.identity);
    if (!(await canRead(ceremony))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    let reach = [ceremony];
    if (scope === "circle") {
      if (!ceremony.circle_id) return NextResponse.json({ error: "This ceremony is held in no circle" }, { status: 400 });
      const held = await wheel().ceremonies.list({ circle_id: ceremony.circle_id, limit: "all" });
      reach = await keep(held.items, canRead);
    } else if (scope === "mine") {
      const all = await wheel().ceremonies.list({ limit: "all" });
      reach = await keep(all.items, ceremonyReader(gate.identity, { seatOnly: true }));
    }

    const bySession = new Map(reach.map((c) => [sessionIdForCeremony(c), c]));
    const [out, humans] = await Promise.all([
      askWithin(honcho, { query: question, sessions: [...bySession.keys()], limit: 8 }),
      wheel().nodes.list({ type: "human", limit: "all" }),
    ]);
    const speakers = new Map<string, string>([[WHEEL_PEER, "the wheel"]]);
    const people = new Map<string, string>();
    for (const node of humans.items) {
      const person = personFromNode(node);
      if (!person) continue;
      speakers.set(honchoIdFor(person.id), person.name);
      people.set(person.id, person.name);
    }
    // A ceremony record names its participants by wheel id; a reader wants their names.
    const named = (text: string) => text.replace(/node:human:[0-9]+:[a-z0-9]+/g, (id) => people.get(id) ?? id);

    return NextResponse.json(
      {
        mode: out.mode,
        answer: out.answer ? named(out.answer) : null,
        scope,
        reached: reach.length,
        sources: out.messages.map((m) => {
          const held = bySession.get(m.session_id);
          return {
            id: m.id,
            kind: typeof m.metadata?.wheel_kind === "string" ? m.metadata.wheel_kind : "message",
            speaker: speakers.get(m.peer_id) ?? m.peer_id,
            content: named(m.content),
            created_at: typeof m.created_at === "string" ? m.created_at : null,
            ceremony: held ? { id: held.id, title: ceremonyHeadline(held).title, timestamp: held.timestamp } : null,
          };
        }),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof HonchoClientError) {
      console.error(`[ceremony memory] ${err.message}`);
      return NextResponse.json({ error: "The wheel's memory did not answer", store: "honcho" }, { status: 502 });
    }
    return wheelFailure(err, "ceremony memory");
  }
}

async function keep<T>(items: readonly T[], allowed: (item: T) => Promise<boolean>): Promise<T[]> {
  const verdicts = await Promise.all(items.map(allowed));
  return items.filter((_, i) => verdicts[i]);
}
