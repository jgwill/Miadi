import { NextResponse } from "next/server";
import { mayWrite } from "@/lib/api-access";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { templateProblem } from "@/lib/memory-prompt";
import { currentMemoryTemplate } from "@/lib/memory-prompt-store";
import { askAndKeep, circlesById, conversationToContinue, refusalOf } from "@/lib/memory-conversations";
import { answerLanguage } from "@/lib/memory-language";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_QUESTION = 2000;

/**
 * Ask the memory of every circle the asker sits in, from the home page or any
 * page that holds no one ceremony. Miadi decides the reach (each ceremony the
 * asker is seated in, by lib/ceremony-access.ts), optionally narrowed to some
 * of their circles, and hands the wheel that list. The question is placed in
 * the memory's prompt template (lib/memory-prompt.ts); the wheel asks its
 * provider with the prompt and matches its own records on the question
 * (jgwill/medicine-wheel#171). Each ask is recorded as a trace in the
 * Ceremonial tracing project. jgwill/Miadi#884
 *
 *   POST /api/circles/memory  { question, circle_ids?: string[], template?: string, conversation?, retry_of?, language? }
 *
 * `language` is the tag the answer is written in, among those /admin offers;
 * absent, the asker's profile language, else the platform's (jgwill/Miadi#1013).
 *
 * Every question is a turn of a conversation the wheel keeps
 * (jgwill/medicine-wheel#174): a new one, a reply (`conversation`), or the
 * latest question asked again (`retry_of`). The earlier turns go with a reply.
 *
 * `template` replaces the saved template for this one ask, so a person can
 * try a wording before an admin saves it. Asking is `ask_memory` (jgwill/Miadi#698).
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const conversationId = typeof body?.conversation === "string" && body.conversation.trim() ? body.conversation.trim() : null;
  // Starting a conversation is asking the memory; who replies in one is decided once it is read.
  const gate = await requireIdentity(request, conversationId ? {} : { permission: "ask_memory" });
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to ask your circles" }, { status: 403 });
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const retryOf = typeof body?.retry_of === "string" && body.retry_of.trim() ? body.retry_of.trim() : null;
  if (!question && !retryOf) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  if (question.length > MAX_QUESTION) return NextResponse.json({ error: `A question holds at most ${MAX_QUESTION} characters` }, { status: 400 });
  const narrowed: string[] | null = Array.isArray(body?.circle_ids) ? body.circle_ids.filter((c: unknown): c is string => typeof c === "string") : null;
  const override = typeof body?.template === "string" ? body.template : null;
  if (override !== null) {
    const problem = templateProblem(override);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  try {
    const place = { kind: "home" as const };
    const conversation = conversationId ? await conversationToContinue(gate.identity, conversationId, place) : null;
    const [ceremonies, circles, saved, language] = await Promise.all([wheel().ceremonies.list({ limit: "all" }), circlesById(), currentMemoryTemplate(), answerLanguage(gate.identity, body?.language)]);
    const canRead = ceremonyReader(gate.identity, { seatOnly: true });
    // A reply keeps the circles its conversation was opened with.
    const within = conversation && Array.isArray(conversation.metadata?.circle_ids) ? (conversation.metadata!.circle_ids as string[]) : narrowed;
    const openings = ceremonies.items.filter((c) => c.type !== "closing" && (!within || (c.circle_id && within.includes(c.circle_id))));
    const verdicts = await Promise.all(openings.map((c) => canRead(c)));
    const reach = openings.filter((_, i) => verdicts[i]);

    const out = await askAndKeep({
      identity: gate.identity,
      place,
      question,
      conversation,
      retryOf,
      reach,
      reachKind: "mine",
      circles,
      template: override !== null ? { text: override, name: saved.name, version: null, source: "edited" } : { text: saved.text, name: saved.name, version: saved.version, source: saved.source },
      language,
      traceName: "circles-memory-ask",
      tags: ["miadi", "circle-memory", "home"],
      limit: 10,
      readsTakes: await mayWrite(request),
      ...(within && !conversation ? { metadata: { circle_ids: within } } : {}),
    });
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const refused = refusalOf(err);
    if (refused) return NextResponse.json({ error: refused.error }, { status: refused.status });
    return wheelFailure(err, "circles memory");
  }
}
