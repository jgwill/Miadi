import { NextResponse } from "next/server";
import { circleFromNode } from "@medicine-wheel/community-identity";
import { may, requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyHeadline } from "@/lib/ceremony-view";
import { renderMemoryPrompt, templateProblem } from "@/lib/memory-prompt";
import { currentMemoryTemplate, tracingPage, traceMemoryAsk } from "@/lib/memory-prompt-store";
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
 *   POST /api/circles/memory  { question, circle_ids?: string[], template?: string }
 *
 * `template` replaces the saved template for this one ask, so a person can
 * try a wording before an admin saves it. Asking is `ask_memory` (jgwill/Miadi#698).
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "ask_memory" });
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to ask your circles" }, { status: 403 });
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  if (question.length > MAX_QUESTION) return NextResponse.json({ error: `A question holds at most ${MAX_QUESTION} characters` }, { status: 400 });
  const narrowed: string[] | null = Array.isArray(body?.circle_ids) ? body.circle_ids.filter((c: unknown): c is string => typeof c === "string") : null;
  const override = typeof body?.template === "string" ? body.template : null;
  if (override !== null) {
    const problem = templateProblem(override);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  try {
    const startedAt = new Date();
    const [ceremonies, circleNodes, saved] = await Promise.all([
      wheel().ceremonies.list({ limit: "all" }),
      wheel().nodes.list({ type: "circle", limit: "all" }),
      currentMemoryTemplate(),
    ]);
    const canRead = ceremonyReader(gate.identity, { seatOnly: true });
    const openings = ceremonies.items.filter((c) => c.type !== "closing" && (!narrowed || (c.circle_id && narrowed.includes(c.circle_id))));
    const verdicts = await Promise.all(openings.map((c) => canRead(c)));
    const reach = openings.filter((_, i) => verdicts[i]);
    const held = new Map(reach.map((c) => [c.id, c]));
    const circles = new Map(circleNodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null).map((c) => [c.id, c]));
    const reachedCircles = [...new Set(reach.map((c) => c.circle_id).filter((id): id is string => !!id && circles.has(id)))];

    const template = override ?? saved.text;
    const prompt = renderMemoryPrompt(template, {
      question,
      person: me.name,
      circles: reachedCircles.length,
      ceremonies: reach.length,
      circle_names: reachedCircles.map((id) => circles.get(id)!.name),
    });

    const out = await wheel().memory.ask({ question, prompt, scope: { ceremonies: [...held.keys()] }, reasoning_level: "low", limit: 10 });
    const prompted = out.prompted === true;
    const promptRef = override === null && saved.version !== null ? { name: saved.name, version: saved.version } : undefined;

    const sources = out.sources.map((s) => {
      const c = s.ceremony_id ? held.get(s.ceremony_id) : undefined;
      const circle = c?.circle_id ? circles.get(c.circle_id) : undefined;
      return {
        id: `${s.provider}:${s.wheel_id}`,
        kind: s.wheel_kind,
        speaker: s.speaker_name ?? s.speaker ?? "",
        speaker_kind: s.speaker_kind ?? null,
        content: s.excerpt,
        created_at: s.at ?? null,
        provider: s.provider,
        ceremony: c ? { id: c.id, title: ceremonyHeadline(c).title, timestamp: c.timestamp } : null,
        circle: circle ? { id: circle.id, name: circle.name, direction: circle.direction ?? "east" } : null,
      };
    });

    const trace = out.mode === "empty" ? null : await traceMemoryAsk({
      name: "circles-memory-ask",
      input: { question, prompt, reach: { circles: reachedCircles.length, ceremonies: reach.length, narrowed: !!narrowed } },
      output: { mode: out.mode, answer: out.answer ?? null, note: out.note ?? null, sources: sources.map((s) => s.id) },
      metadata: { template: override !== null ? "edited for this ask" : saved.source === "provider" ? `${saved.name} v${saved.version}` : "built-in", prompted, provider: out.provider },
      userId: me.id,
      tags: ["miadi", "circle-memory", "home"],
      ...(promptRef ? { prompt: promptRef } : {}),
      startedAt,
      endedAt: new Date(),
    });
    const admin = await may(gate.identity, "manage_people");

    return NextResponse.json(
      {
        mode: out.mode,
        answer: out.answer ?? null,
        note: out.note ?? null,
        scope: "mine",
        reached: reach.length,
        circles: reachedCircles.length,
        sources,
        prompt: {
          name: saved.name,
          version: override === null ? saved.version : null,
          source: override !== null ? "edited" : saved.source,
          prompted,
          // The asker sees exactly what the memory was asked; it names only their own circles.
          text: prompt,
        },
        ...(trace ? { trace: { id: trace.traceId, ...(admin ? { url: await tracingPage("trace", trace.traceId) } : {}) } } : {}),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "circles memory");
  }
}
