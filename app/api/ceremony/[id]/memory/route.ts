import { NextResponse } from "next/server";
import { mayWrite } from "@/lib/api-access";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { currentMemoryTemplate } from "@/lib/memory-prompt-store";
import { askAndKeep, circlesById, conversationToContinue, reachKindOf, refusalOf, type Ceremony } from "@/lib/memory-conversations";
import { answerLanguage } from "@/lib/memory-language";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

const SCOPES = ["ceremony", "circle", "subject", "mine"] as const;
type Scope = (typeof SCOPES)[number];
const MAX_QUESTION = 2000;

/**
 * Ask the wheel's memory a question from inside a ceremony, in a conversation
 * the wheel keeps: a new one, or a reply to one opened here or shared here
 * (`conversation`), or the latest question asked again (`retry_of`).
 *
 *   POST { question, scope: ceremony|circle|subject|mine, conversation?, retry_of?, language? }
 *
 * The answer reaches this ceremony, its circle, every ceremony held about the
 * same subject (a review, a PDE), or every circle the asker sits in, and
 * nothing else. A conversation keeps the reach it was opened with; each reply
 * reaches what the one who asks it may reach. Miadi decides that by the same
 * read rule as the ceremony page (`lib/ceremony-access.ts`) and hands the wheel
 * the list; the question is placed in the memory's prompt (lib/memory-prompt.ts)
 * and every turn is a trace. jgwill/Miadi#690, jgwill/medicine-wheel#174
 *
 * Starting a conversation is the permission `ask_memory` (jgwill/Miadi#698);
 * who replies in one is lib/memory-reply-rule.ts. A legacy shared token asks
 * once and keeps nothing.
 */
export async function POST(request: Request, context: RouteContext) {
  const body = await request.json().catch(() => null);
  const conversationId = typeof body?.conversation === "string" && body.conversation.trim() ? body.conversation.trim() : null;
  // Starting a conversation is asking the memory. Who replies in one is decided once it is read (lib/memory-reply-rule.ts).
  const gate = await requireIdentity(request, conversationId ? {} : { permission: "ask_memory" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const retryOf = typeof body?.retry_of === "string" && body.retry_of.trim() ? body.retry_of.trim() : null;
  if (!question && !retryOf) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  if (question.length > MAX_QUESTION) return NextResponse.json({ error: `A question holds at most ${MAX_QUESTION} characters` }, { status: 400 });

  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const canRead = ceremonyReader(gate.identity);
    if (!(await canRead(ceremony))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const place = { kind: "ceremony" as const, ceremony };

    const conversation = conversationId ? await conversationToContinue(gate.identity, conversationId, place) : null;
    const asked = reachKindOf(conversation, SCOPES.includes(body?.scope) ? body.scope : "ceremony");
    const scope: Scope = SCOPES.includes(asked as Scope) ? (asked as Scope) : "ceremony";

    // A reply keeps the reach its conversation was opened with, anchored in the
    // ceremony it was opened in, even when it is continued in the one it is shared in.
    let anchor = ceremony;
    if (conversation?.opened_from && conversation.opened_from !== ceremony.id) {
      if (conversation.opened_from.startsWith("chronicle:")) return NextResponse.json({ error: "This conversation reaches its episode; it is continued at the Author's Desk." }, { status: 409 });
      const opened = await wheel().ceremonies.get(conversation.opened_from);
      if (!opened) return NextResponse.json({ error: "The ceremony this conversation was opened in is no longer there." }, { status: 409 });
      anchor = opened;
    }
    if (conversation && reachKindOf(conversation, "") === "episode") return NextResponse.json({ error: "This conversation reaches its episode; it is continued at the Author's Desk." }, { status: 409 });

    let reach: Ceremony[] = (await canRead(anchor)) ? [anchor] : [];
    if (scope === "circle") {
      if (!anchor.circle_id) return NextResponse.json({ error: "This ceremony is held in no circle" }, { status: 400 });
      reach = await keep((await wheel().ceremonies.list({ circle_id: anchor.circle_id, limit: "all" })).items, canRead);
    } else if (scope === "subject") {
      if (!anchor.subject_id) return NextResponse.json({ error: "This ceremony is held about no subject" }, { status: 400 });
      reach = await keep((await wheel().ceremonies.list({ subject_id: anchor.subject_id, limit: "all" })).items, canRead);
    } else if (scope === "mine") {
      // A conversation narrowed to some circles (opened at home) stays narrowed.
      const within = Array.isArray(conversation?.metadata?.circle_ids) ? (conversation!.metadata!.circle_ids as string[]) : null;
      const all = (await wheel().ceremonies.list({ limit: "all" })).items.filter((c) => !within || (c.circle_id && within.includes(c.circle_id)));
      reach = await keep(all, ceremonyReader(gate.identity, { seatOnly: true }));
    }

    const [circles, saved, language] = await Promise.all([circlesById(), currentMemoryTemplate(), answerLanguage(gate.identity, body?.language)]);
    const out = await askAndKeep({
      identity: gate.identity,
      place,
      question,
      conversation,
      retryOf,
      reach,
      reachKind: scope,
      circles,
      template: { text: saved.text, name: saved.name, version: saved.version, source: saved.source },
      language,
      traceName: "ceremony-memory-ask",
      tags: ["miadi", "circle-memory", "ceremony"],
      limit: 8,
      readsTakes: await mayWrite(request),
    });
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const refused = refusalOf(err);
    if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status });
    return wheelFailure(err, "ceremony memory");
  }
}

async function keep<T>(items: readonly T[], allowed: (item: T) => Promise<boolean>): Promise<T[]> {
  const verdicts = await Promise.all(items.map(allowed));
  return items.filter((_, i) => verdicts[i]);
}
