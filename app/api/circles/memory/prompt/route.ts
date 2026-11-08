import { NextResponse } from "next/server";
import { may, requireIdentity } from "@/lib/identity";
import { MEMORY_PROMPT_VARIABLES, templateProblem } from "@/lib/memory-prompt";
import { currentMemoryTemplate, saveMemoryTemplate, tracingPage } from "@/lib/memory-prompt-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The template the circles' memory is asked with (lib/memory-prompt.ts): read
 * by anyone who may ask the memory, saved as a new version by an admin
 * (`manage_people`). A saved version is labelled production in the
 * Ceremonial tracing project and used from the next ask. jgwill/Miadi#884
 *
 *   GET /api/circles/memory/prompt
 *   PUT /api/circles/memory/prompt  { text, note? }
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "ask_memory" });
  if (gate.response) return gate.response;
  const [t, admin] = await Promise.all([currentMemoryTemplate(), may(gate.identity, "manage_people")]);
  return NextResponse.json(
    {
      ...t,
      variables: MEMORY_PROMPT_VARIABLES,
      can_save: admin,
      ...(admin && t.version !== null ? { url: await tracingPage("prompt", t.name, t.version) } : {}),
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text : "";
  const problem = templateProblem(text);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  try {
    const saved = await saveMemoryTemplate(text, gate.identity.person.name, typeof body?.note === "string" ? body.note.slice(0, 200) : undefined);
    return NextResponse.json({ ...(await currentMemoryTemplate()), saved: saved.version });
  } catch (err) {
    const status = typeof (err as { status?: number })?.status === "number" ? (err as { status: number }).status : 502;
    return NextResponse.json({ error: `The template was not saved: ${err instanceof Error ? err.message : String(err)}` }, { status: status >= 400 && status < 600 ? status : 502 });
  }
}
